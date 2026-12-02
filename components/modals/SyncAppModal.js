import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { FontAwesome6 } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import jsQR from 'jsqr';
import { WEB_TOUCH_SCROLL_STYLE } from '../StyleSheet/Styles';
import { useWebBackHandler } from '../../src/utils/webHistoryManager';
import ConfirmModal from './ShoppingModals/ConfirmModal';
import PrivacyPolicyModal from './PrivacyPolicyModal';
import { useAppSettings } from '../../src/context/AppSettingsContext';
import {
  buildSyncQrValue,
  clearPeerDisconnectedNotice,
  forceSyncNow,
  joinSyncRoom,
  parseSyncRoomInput,
  setDeviceNickname,
  startSharingRoom,
  unlinkSyncRoom,
} from '../../src/services/syncService';
import { getSupabaseConfigError } from '../../src/services/supabaseClient';

function formatSyncTimeBR(isoStr) {
  if (!isoStr) return 'Ainda não sincronizado';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return 'Sincronizado';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} às ${hh}:${min}`;
}

function getStatusBadgeMeta(syncState, colors, hasConnectedPeer) {
  if (!syncState?.isLinked) {
    if (syncState?.status === 'error') {
      return {
        label: 'Erro de conexão',
        bg: colors.dangerSoft || colors.surfaceMuted,
        fg: colors.logoutRed,
        border: colors.logoutRed,
      };
    }
    return {
      label: 'Não vinculado',
      bg: colors.surfaceMuted,
      fg: colors.textMuted,
      border: colors.borderColor,
    };
  }
  if (!hasConnectedPeer) {
    if (syncState.status === 'error') {
      return {
        label: 'Erro de conexão',
        bg: colors.dangerSoft || colors.surfaceMuted,
        fg: colors.logoutRed,
        border: colors.logoutRed,
      };
    }
    return {
      label: 'Aguardando aparelho...',
      bg: colors.warningSoft || colors.surfaceMuted,
      fg: colors.warningText || colors.principal,
      border: colors.warning || colors.principal,
    };
  }
  if (syncState.status === 'syncing') {
    return {
      label: 'Sincronizando...',
      bg: colors.warningSoft || colors.surfaceMuted,
      fg: colors.warningText || colors.principal,
      border: colors.warning || colors.principal,
    };
  }
  if (syncState.status === 'reconnecting') {
    return {
      label: 'Reconectando...',
      bg: colors.warningSoft || colors.surfaceMuted,
      fg: colors.warningText || colors.principal,
      border: colors.warning || colors.principal,
    };
  }
  if (syncState.status === 'error') {
    return {
      label: 'Erro de sincronização',
      bg: colors.dangerSoft || colors.surfaceMuted,
      fg: colors.logoutRed,
      border: colors.logoutRed,
    };
  }
  if (syncState.status === 'offline') {
    return {
      label: syncState.pendingPush ? 'Offline • Pendente' : 'Offline',
      bg: colors.warningSoft || colors.surfaceMuted,
      fg: colors.warningText || colors.logoutRed,
      border: colors.warning || colors.logoutRed,
    };
  }
  return {
    label: 'Sincronizado • Ativo',
    bg: colors.verdeSuave,
    fg: colors.success || colors.principal,
    border: colors.success || colors.principal,
  };
}

const ANNOUNCED_PEERS_STORAGE_KEY = '@minha_lista_compras:sync_announced_peers';
const announcedPeersByRoom = new Map();

async function getAnnouncedPeerSet(roomId) {
  if (!roomId) return new Set();
  if (announcedPeersByRoom.has(roomId)) {
    return announcedPeersByRoom.get(roomId);
  }
  try {
    const raw = await AsyncStorage.getItem(ANNOUNCED_PEERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        Object.entries(parsed).forEach(([rid, list]) => {
          if (Array.isArray(list)) {
            announcedPeersByRoom.set(rid, new Set(list));
          }
        });
      }
    }
  } catch {
    // ignore storage errors
  }
  if (!announcedPeersByRoom.has(roomId)) {
    announcedPeersByRoom.set(roomId, new Set());
  }
  return announcedPeersByRoom.get(roomId);
}

async function markPeersAnnounced(roomId, peerIds = []) {
  if (!roomId || !Array.isArray(peerIds) || peerIds.length === 0) return;
  const set = await getAnnouncedPeerSet(roomId);
  peerIds.forEach((id) => {
    if (id) set.add(id);
  });
  announcedPeersByRoom.set(roomId, set);
  try {
    const obj = {};
    announcedPeersByRoom.forEach((s, rid) => {
      obj[rid] = Array.from(s);
    });
    await AsyncStorage.setItem(ANNOUNCED_PEERS_STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // ignore storage errors
  }
}

export default function SyncAppModal({ visible, onClose }) {
  const {
    colors,
    cardShadow,
    typography,
    radiusCard,
    radiusButton,
    radiusInput,
    borderWidth,
    syncState,
    closeSettings,
  } = useAppSettings();
  const insets = useSafeAreaInsets();
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();

  // 'home' shows nickname input + 2 crisp buttons; 'scan' shows camera/gallery/manual input
  const [unlinkedView, setUnlinkedView] = useState('home');
  const [nicknameInput, setNicknameInput] = useState(
    () => syncState?.nickname || ''
  );
  const [nicknameError, setNicknameError] = useState('');
  const [manualCodeInput, setManualCodeInput] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type, text, detail? }
  const [lastFailedAction, setLastFailedAction] = useState(null);
  const [copyFeedback, setCopyFeedback] = useState('');
  const [showScanner, setShowScanner] = useState(false);
  const [showUnlinkConfirm, setShowUnlinkConfirm] = useState(false);
  const [showPrivacyDetails, setShowPrivacyDetails] = useState(false);
  const [connectionSuccessModal, setConnectionSuccessModal] = useState(null);
  const [showDevicesListModal, setShowDevicesListModal] = useState(false);

  useWebBackHandler(visible, () => onClose?.());
  useWebBackHandler(showScanner, () => setShowScanner(false));
  useWebBackHandler(showDevicesListModal, () => setShowDevicesListModal(false));
  useWebBackHandler(Boolean(connectionSuccessModal), () => {
    setConnectionSuccessModal(null);
    onClose?.();
    closeSettings?.();
  });

  const webVideoRef = useRef(null);
  const webCanvasRef = useRef(null);
  const webStreamRef = useRef(null);
  const webScanIntervalRef = useRef(null);
  const webFileInputRef = useRef(null);
  const scanLockRef = useRef(false);
  const prevPeerIdsRef = useRef(new Set());

  const participants = useMemo(
    () => (Array.isArray(syncState?.participants) ? syncState.participants : []),
    [syncState?.participants]
  );
  const otherPeers = useMemo(
    () => participants.filter((p) => p?.deviceId !== syncState?.deviceId),
    [participants, syncState?.deviceId]
  );
  const hasConnectedPeer = participants.length >= 2;
  const connectedPeerNames = useMemo(
    () =>
      otherPeers
        .map((p) => p?.nickname)
        .filter(Boolean)
        .join(', '),
    [otherPeers]
  );

  const stopWebScanner = useCallback(() => {
    if (webScanIntervalRef.current) {
      clearInterval(webScanIntervalRef.current);
      webScanIntervalRef.current = null;
    }
    if (webStreamRef.current) {
      try {
        webStreamRef.current.getTracks().forEach((t) => t.stop());
      } catch {
        // ignore stop error
      }
      webStreamRef.current = null;
    }
    if (webVideoRef.current && webVideoRef.current.srcObject) {
      webVideoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    if (!visible) {
      stopWebScanner();
      setShowScanner(false);
      setUnlinkedView('home');
      setFeedback(null);
      setNicknameError('');
      setLastFailedAction(null);
      setCopyFeedback('');
      scanLockRef.current = false;
    } else {
      setNicknameInput(syncState?.nickname || '');
      setNicknameError('');
      if (!syncState?.isConfigured) {
        setFeedback({
          type: 'error',
          text: getSupabaseConfigError(),
          detail:
            'A sincronização em nuvem não está disponível nesta versão do aplicativo.',
        });
      }
    }
    return () => {
      stopWebScanner();
    };
  }, [visible, stopWebScanner, syncState?.isConfigured, syncState?.nickname]);

  // Ensure scanner/temp banners reset when peer disconnects bilaterally
  useEffect(() => {
    if (visible && !syncState?.isLinked && syncState?.peerDisconnectedNotice) {
      setUnlinkedView('home');
      setFeedback(null);
      setShowUnlinkConfirm(false);
      setConnectionSuccessModal(null);
      setShowDevicesListModal(false);
      prevPeerIdsRef.current = new Set();
    }
  }, [visible, syncState?.isLinked, syncState?.peerDisconnectedNotice]);

  // Detect new guest joining Host's room — fire "Conectado com sucesso!" STRICTLY ONCE per peer
  useEffect(() => {
    if (!visible || !syncState?.isLinked || syncState?.role !== 'host' || !syncState?.roomId) {
      if (!syncState?.isLinked) {
        prevPeerIdsRef.current = new Set();
      }
      return;
    }
    let cancelled = false;
    const roomId = syncState.roomId;
    const selfId = syncState?.deviceId;
    const currentPeers = participants.filter(
      (p) => p?.deviceId && p.deviceId !== selfId
    );

    (async () => {
      const announcedSet = await getAnnouncedPeerSet(roomId);
      if (cancelled) return;
      const unannouncedPeer = currentPeers.find(
        (p) => !announcedSet.has(p.deviceId)
      );
      prevPeerIdsRef.current = new Set(currentPeers.map((p) => p.deviceId));
      if (unannouncedPeer) {
        await markPeersAnnounced(
          roomId,
          currentPeers.map((p) => p.deviceId)
        );
        if (!cancelled) {
          setConnectionSuccessModal({
            role: 'host',
            peerName: unannouncedPeer.nickname || 'Outro aparelho',
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    visible,
    syncState?.isLinked,
    syncState?.role,
    syncState?.roomId,
    syncState?.deviceId,
    participants,
  ]);

  const validateNicknameOrShowError = useCallback(() => {
    if (nicknameInput.trim().length < 2) {
      setNicknameError(
        'Informe seu nome ou apelido antes de gerar ou ler um QR Code.'
      );
      return false;
    }
    setNicknameError('');
    return true;
  }, [nicknameInput]);

  const handleSaveNicknameBlur = async () => {
    const trimmed = nicknameInput.trim();
    if (trimmed.length >= 2) {
      const saved = await setDeviceNickname(trimmed);
      setNicknameInput(saved);
      setNicknameError('');
    }
  };

  const handleJoinWithRawCode = useCallback(
    async (rawCode) => {
      const parsedId = parseSyncRoomInput(rawCode);
      if (!parsedId) {
        setLastFailedAction(null);
        setFeedback({
          type: 'error',
          text: 'Código inválido. Aponte para um QR Code do app ou cole o código mlc-sync:// completo.',
          detail: `Formato recebido inválido: "${String(rawCode || '').slice(0, 48)}"`,
        });
        return;
      }

      stopWebScanner();
      setShowScanner(false);
      setIsBusy(true);
      setFeedback(null);
      setLastFailedAction(null);
      clearPeerDisconnectedNotice();
      try {
        const joinedState = await joinSyncRoom(parsedId, nicknameInput);
        setManualCodeInput('');
        setUnlinkedView('home');
        const allPeerIds = (joinedState?.participants || [])
          .filter((p) => p?.deviceId && p.deviceId !== joinedState.deviceId)
          .map((p) => p.deviceId);
        await markPeersAnnounced(joinedState?.roomId || parsedId, allPeerIds);
        const hostPeer = (joinedState?.participants || []).find(
          (p) => p?.deviceId && p.deviceId !== joinedState.deviceId
        );
        const hostNickname = hostPeer?.nickname || 'Outro aparelho';
        setFeedback({
          type: 'success',
          text: 'Aparelho vinculado e dados mesclados com sucesso!',
        });
        setConnectionSuccessModal({
          role: 'guest',
          peerName: hostNickname,
        });
      } catch (err) {
        console.error('[SyncAppModal] Erro ao vincular sala:', err);
        setLastFailedAction({ type: 'join', rawCode: parsedId });
        setFeedback({
          type: 'error',
          text:
            err?.message ||
            'Não foi possível conectar à sala de sincronização.',
          detail: err?.detail || (err?.code ? `[${err.code}]` : ''),
        });
      } finally {
        setIsBusy(false);
        scanLockRef.current = false;
      }
    },
    [stopWebScanner, nicknameInput]
  );

  // Web live getUserMedia + jsQR scanner loop
  useEffect(() => {
    if (!visible || !showScanner || Platform.OS !== 'web') {
      stopWebScanner();
      return undefined;
    }

    let cancelled = false;

    const startWebCamera = async () => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setFeedback({
          type: 'error',
          text: 'Câmera indisponível neste navegador. Use "Escolher imagem com QR Code" ou cole o código manualmente.',
        });
        setShowScanner(false);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        webStreamRef.current = stream;
        if (webVideoRef.current) {
          webVideoRef.current.srcObject = stream;
          await webVideoRef.current.play().catch(() => {});
        }

        if (!webCanvasRef.current && typeof document !== 'undefined') {
          webCanvasRef.current = document.createElement('canvas');
        }

        webScanIntervalRef.current = setInterval(() => {
          if (scanLockRef.current) return;
          const videoEl = webVideoRef.current;
          const canvasEl = webCanvasRef.current;
          if (
            !videoEl ||
            !canvasEl ||
            videoEl.readyState < 2 ||
            !videoEl.videoWidth ||
            !videoEl.videoHeight
          ) {
            return;
          }

          canvasEl.width = videoEl.videoWidth;
          canvasEl.height = videoEl.videoHeight;
          const ctx = canvasEl.getContext('2d', { willReadFrequently: true });
          if (!ctx) return;
          ctx.drawImage(videoEl, 0, 0, canvasEl.width, canvasEl.height);
          const imageData = ctx.getImageData(
            0,
            0,
            canvasEl.width,
            canvasEl.height
          );
          const decoded = jsQR(
            imageData.data,
            imageData.width,
            imageData.height,
            { inversionAttempts: 'dontInvert' }
          );
          if (decoded?.data) {
            const parsed = parseSyncRoomInput(decoded.data);
            if (parsed) {
              scanLockRef.current = true;
              handleJoinWithRawCode(decoded.data);
            }
          }
        }, 200);
      } catch {
        if (!cancelled) {
          setShowScanner(false);
          setFeedback({
            type: 'error',
            text: 'Permissão de câmera negada ou indisponível. Você pode enviar uma imagem do QR Code ou colar o código.',
          });
        }
      }
    };

    startWebCamera();

    return () => {
      cancelled = true;
      stopWebScanner();
    };
  }, [visible, showScanner, stopWebScanner, handleJoinWithRawCode]);

  const handleStartSharing = async () => {
    if (isBusy) return;
    if (!validateNicknameOrShowError()) return;
    setIsBusy(true);
    setFeedback(null);
    setLastFailedAction(null);
    clearPeerDisconnectedNotice();
    try {
      const saved = await setDeviceNickname(nicknameInput);
      setNicknameInput(saved);
      await startSharingRoom(saved);
    } catch (err) {
      console.error('[SyncAppModal] Erro ao iniciar compartilhamento:', err);
      setLastFailedAction({ type: 'share' });
      setFeedback({
        type: 'error',
        text:
          err?.message ||
          'Não foi possível iniciar o compartilhamento em tempo real.',
        detail: err?.detail || (err?.code ? `[${err.code}]` : ''),
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleGoToScanView = async () => {
    if (!validateNicknameOrShowError()) return;
    clearPeerDisconnectedNotice();
    setFeedback(null);
    setLastFailedAction(null);
    const saved = await setDeviceNickname(nicknameInput);
    setNicknameInput(saved);
    setUnlinkedView('scan');
  };

  const handleOpenScanner = async () => {
    setFeedback(null);
    scanLockRef.current = false;

    if (Platform.OS === 'web') {
      setShowScanner(true);
      return;
    }

    if (!cameraPermission?.granted) {
      const res = await requestCameraPermission().catch(() => ({
        granted: false,
      }));
      if (!res?.granted) {
        setFeedback({
          type: 'error',
          text: 'Autorize o acesso à câmera nas configurações do aparelho ou cole o código manualmente.',
        });
        return;
      }
    }
    setShowScanner(true);
  };

  const handleNativeQrScanned = ({ data }) => {
    if (scanLockRef.current || !data) return;
    const valid = parseSyncRoomInput(data);
    if (!valid) return;
    scanLockRef.current = true;
    handleJoinWithRawCode(data);
  };

  const handleWebGalleryQrFile = (event) => {
    const file = event?.target?.files?.[0];
    if (event?.target) {
      event.target.value = '';
    }
    if (!file || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.drawImage(img, 0, 0);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const decoded = jsQR(
            imageData.data,
            imageData.width,
            imageData.height
          );
          if (decoded?.data && parseSyncRoomInput(decoded.data)) {
            handleJoinWithRawCode(decoded.data);
          } else {
            setFeedback({
              type: 'error',
              text: 'Nenhum QR Code válido do aplicativo foi encontrado nessa imagem.',
            });
          }
        } catch {
          setFeedback({
            type: 'error',
            text: 'Não foi possível ler o QR Code dessa imagem.',
          });
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleCopyOrShareQrCode = async () => {
    const qrValue = buildSyncQrValue(syncState?.roomId);
    if (!qrValue) return;

    try {
      if (
        Platform.OS === 'web' &&
        typeof navigator !== 'undefined' &&
        navigator.clipboard?.writeText
      ) {
        await navigator.clipboard.writeText(qrValue);
        setCopyFeedback('Código copiado!');
        setTimeout(() => setCopyFeedback(''), 2500);
        return;
      }

      await Share.share({
        message: `Código de sincronização (Minha Lista de Compras): ${qrValue}`,
        title: 'Sincronizar App',
      });
      setCopyFeedback('Compartilhado!');
      setTimeout(() => setCopyFeedback(''), 2500);
    } catch {
      setCopyFeedback('');
    }
  };

  const handleForceSync = async () => {
    if (isBusy) return;
    setIsBusy(true);
    setFeedback(null);
    setLastFailedAction(null);
    try {
      const res = await forceSyncNow();
      if (!res.ok) {
        setLastFailedAction({ type: 'force' });
      }
      setFeedback({
        type: res.ok ? 'success' : 'error',
        text: res.message,
        detail: res.detail || '',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleRetryLastAction = async () => {
    if (isBusy) return;
    if (lastFailedAction?.type === 'share') {
      await handleStartSharing();
    } else if (lastFailedAction?.type === 'join' && lastFailedAction.rawCode) {
      await handleJoinWithRawCode(lastFailedAction.rawCode);
    } else if (lastFailedAction?.type === 'force' || syncState?.isLinked) {
      await handleForceSync();
    } else {
      await handleStartSharing();
    }
  };

  const handleCancelWaitingRoom = async () => {
    if (isBusy) return;
    setIsBusy(true);
    setFeedback(null);
    setLastFailedAction(null);
    try {
      await unlinkSyncRoom();
      setUnlinkedView('home');
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmUnlink = async () => {
    setShowUnlinkConfirm(false);
    setIsBusy(true);
    setLastFailedAction(null);
    try {
      await unlinkSyncRoom();
      setUnlinkedView('home');
      setFeedback({
        type: 'info',
        text: 'Aparelho desvinculado. O outro dispositivo conectado também foi encerrado, e suas listas continuam salvas localmente.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const qrValue = buildSyncQrValue(syncState?.roomId);
  const badge = getStatusBadgeMeta(syncState, colors, hasConnectedPeer);

  const effectiveBanner =
    feedback ||
    (!syncState?.isLinked && syncState?.peerDisconnectedNotice
      ? {
          type: 'info',
          text: syncState.peerDisconnectedNotice,
        }
      : null) ||
    (syncState?.isLinked &&
    (syncState.status === 'error' ||
      syncState.status === 'reconnecting' ||
      syncState.status === 'offline') &&
    syncState.lastError
      ? {
          type: syncState.status === 'reconnecting' ? 'info' : 'error',
          text: syncState.lastError,
          detail: syncState.lastErrorDetail || '',
          fromSyncState: true,
        }
      : null);

  return (
    <Modal
      animationType="fade"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.card,
              borderColor: colors.dividerColor || colors.borderColor,
              borderRadius: Math.min(22, radiusCard + 4),
              borderWidth,
            },
            cardShadow,
          ]}
        >
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.titleWrap}>
              <FontAwesome6
                name="arrows-rotate"
                size={18}
                color={colors.principal}
              />
              <Text
                style={[
                  styles.title,
                  {
                    color: colors.textoEscuro,
                    fontWeight: typography?.headingWeight || 'bold',
                    letterSpacing: typography?.letterSpacing || 0,
                  },
                ]}
              >
                Sincronizar App
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[
                styles.closeIconBtn,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderRadius: radiusButton,
                },
              ]}
              accessibilityLabel="Fechar Sincronizar App"
            >
              <FontAwesome6 name="xmark" size={16} color={colors.textoEscuro} />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            style={{ flexShrink: 1, minHeight: 0, ...WEB_TOUCH_SCROLL_STYLE }}
            contentContainerStyle={[styles.scrollContent, { paddingBottom: 28 }]}
            nestedScrollEnabled={true}
            keyboardShouldPersistTaps="handled"
          >
            {/* Status Pill Row */}
            <View
              style={[
                styles.statusCard,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.borderColor,
                  borderRadius: radiusCard,
                  borderWidth,
                },
              ]}
            >
              <View style={styles.statusTopRow}>
                <View
                  style={[
                    styles.statusPill,
                    {
                      backgroundColor: badge.bg,
                      borderColor: badge.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.statusDot,
                      { backgroundColor: badge.fg },
                    ]}
                  />
                  <Text style={[styles.statusPillText, { color: badge.fg }]}>
                    {badge.label}
                  </Text>
                </View>

                {syncState?.isLinked &&
                hasConnectedPeer &&
                syncState?.lastSyncedAt ? (
                  <Text
                    style={[
                      styles.statusTimeText,
                      { color: colors.textMuted },
                    ]}
                  >
                    {formatSyncTimeBR(syncState.lastSyncedAt)}
                  </Text>
                ) : null}
              </View>

              {syncState?.isLinked ? (
                hasConnectedPeer ? (
                  <>
                    <Text
                      style={[
                        styles.connectedPeersText,
                        { color: colors.textoEscuro },
                      ]}
                    >
                      Conectado com:{' '}
                      <Text style={{ color: colors.principal }}>
                        {connectedPeerNames || 'Outro aparelho'}
                      </Text>
                    </Text>
                    <Text style={[styles.statusDesc, { color: colors.textMuted }]}>
                      Listas, itens e lembretes estão espelhados em tempo real
                      entre os dispositivos, sem precisar de login.
                    </Text>
                  </>
                ) : (
                  <Text style={[styles.statusDesc, { color: colors.textMuted }]}>
                    Aguardando outro aparelho ler o QR Code... Assim que o outro
                    dispositivo escanear, a sincronização será ativada na hora.
                  </Text>
                )
              ) : (
                <Text style={[styles.statusDesc, { color: colors.textMuted }]}>
                  Espelhe suas listas e lembretes em tempo real entre celular
                  Android e navegador Web usando apenas um QR Code.
                </Text>
              )}
            </View>

            {syncState?.isLinked && syncState?.versionWarning ? (
              <View
                style={[
                  styles.feedbackBanner,
                  {
                    backgroundColor: colors.warningSoft || colors.surfaceMuted,
                    borderColor: colors.warning || colors.principal,
                    borderWidth: 1,
                    borderRadius: Math.min(12, radiusButton),
                    flexDirection: 'row',
                    alignItems: 'flex-start',
                    gap: 8,
                  },
                ]}
              >
                <FontAwesome6
                  name="triangle-exclamation"
                  size={14}
                  color={colors.warningText || colors.principal}
                  style={{ marginTop: 2 }}
                />
                <Text
                  style={[
                    styles.feedbackText,
                    {
                      flex: 1,
                      color: colors.warningText || colors.textoEscuro,
                    },
                  ]}
                >
                  {syncState.versionWarning}
                </Text>
              </View>
            ) : null}

            {effectiveBanner ? (
              <View
                style={[
                  styles.feedbackBanner,
                  {
                    backgroundColor:
                      effectiveBanner.type === 'error'
                        ? colors.dangerSoft
                        : effectiveBanner.type === 'info'
                          ? colors.surfaceMuted
                          : colors.verdeSuave,
                    borderColor:
                      effectiveBanner.type === 'error'
                        ? colors.logoutRed
                        : colors.borderColor,
                    borderWidth:
                      effectiveBanner.type === 'error' ||
                      effectiveBanner.type === 'info'
                        ? 1
                        : 0,
                    borderRadius: Math.min(12, radiusButton),
                  },
                ]}
              >
                <Text
                  style={[
                    styles.feedbackText,
                    {
                      color:
                        effectiveBanner.type === 'error'
                          ? colors.logoutRed
                          : effectiveBanner.type === 'info'
                            ? colors.textoEscuro
                            : colors.principal,
                    },
                  ]}
                >
                  {effectiveBanner.text}
                </Text>

                {effectiveBanner.detail ? (
                  <Text
                    style={[
                      styles.feedbackDetailText,
                      {
                        color:
                          effectiveBanner.type === 'error'
                            ? colors.logoutRed
                            : colors.textMuted,
                      },
                    ]}
                    selectable={true}
                  >
                    Detalhes: {effectiveBanner.detail}
                  </Text>
                ) : null}

                {effectiveBanner.type === 'error' &&
                (lastFailedAction || effectiveBanner.fromSyncState) ? (
                  <TouchableOpacity
                    activeOpacity={0.85}
                    disabled={isBusy}
                    onPress={handleRetryLastAction}
                    style={[
                      styles.retryBannerBtn,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.logoutRed,
                        borderRadius: Math.min(10, radiusButton),
                      },
                    ]}
                  >
                    <FontAwesome6
                      name="rotate-right"
                      size={12}
                      color={colors.logoutRed}
                    />
                    <Text
                      style={[
                        styles.retryBannerBtnText,
                        { color: colors.logoutRed },
                      ]}
                    >
                      Tentar Novamente
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}

            {/* VIEW 1: QR CODE / LINKED ROOM */}
            {syncState?.isLinked ? (
              <>
                <View
                  style={[
                    styles.sectionBox,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.borderColor,
                      borderRadius: radiusCard,
                      borderWidth,
                    },
                  ]}
                >
                  <Text
                    style={[styles.sectionTitle, { color: colors.textoEscuro }]}
                  >
                    {hasConnectedPeer
                      ? 'QR Code deste Vínculo'
                      : 'Escaneie no Outro Aparelho'}
                  </Text>

                  <View style={styles.qrFrame}>
                    <QRCode
                      value={qrValue}
                      size={185}
                      backgroundColor="#FFFFFF"
                      color="#0F172A"
                    />
                  </View>

                  <Text
                    style={[styles.codePreviewText, { color: colors.textMuted }]}
                    selectable={true}
                    numberOfLines={1}
                  >
                    {qrValue}
                  </Text>

                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={handleCopyOrShareQrCode}
                    style={[
                      styles.secondaryActionBtn,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.principal,
                        borderRadius: radiusButton,
                        borderWidth: 1.5,
                      },
                    ]}
                  >
                    <FontAwesome6
                      name={copyFeedback ? 'check' : 'copy'}
                      size={14}
                      color={colors.principal}
                    />
                    <Text
                      style={[
                        styles.secondaryActionText,
                        { color: colors.principal },
                      ]}
                    >
                      {copyFeedback || 'Copiar Código / Link'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {!hasConnectedPeer ? (
                  <TouchableOpacity
                    activeOpacity={0.85}
                    disabled={isBusy}
                    onPress={handleCancelWaitingRoom}
                    style={[
                      styles.secondaryActionBtn,
                      {
                        backgroundColor: colors.surfaceMuted,
                        borderColor: colors.borderColor,
                        borderRadius: radiusButton,
                        borderWidth,
                      },
                    ]}
                  >
                    <FontAwesome6
                      name="arrow-left"
                      size={13}
                      color={colors.textoEscuro}
                    />
                    <Text
                      style={[
                        styles.secondaryActionText,
                        { color: colors.textoEscuro },
                      ]}
                    >
                      Cancelar / Voltar
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <>
                    {participants.length >= 2 ? (
                      <TouchableOpacity
                        activeOpacity={0.85}
                        disabled={isBusy}
                        onPress={() => setShowDevicesListModal(true)}
                        style={[
                          styles.secondaryOutlineBtn,
                          {
                            backgroundColor: colors.card,
                            borderColor: colors.borderColor,
                            borderRadius: radiusButton,
                            borderWidth: 1,
                          },
                        ]}
                      >
                        <FontAwesome6
                          name="mobile-screen"
                          size={14}
                          color={colors.principal}
                        />
                        <Text
                          style={[
                            styles.secondaryOutlineText,
                            { color: colors.textoEscuro },
                          ]}
                        >
                          Exibir dispositivos conectados
                        </Text>
                      </TouchableOpacity>
                    ) : null}

                    <TouchableOpacity
                      activeOpacity={0.85}
                      disabled={isBusy}
                      onPress={handleForceSync}
                      style={[
                        styles.primaryActionBtn,
                        {
                          backgroundColor: colors.principal,
                          borderRadius: radiusButton,
                          opacity: isBusy ? 0.7 : 1,
                        },
                      ]}
                    >
                      {isBusy ? (
                        <ActivityIndicator
                          size="small"
                          color={colors.textoPrincipal}
                        />
                      ) : (
                        <>
                          <FontAwesome6
                            name="arrows-rotate"
                            size={14}
                            color={colors.textoPrincipal}
                          />
                          <Text
                            style={[
                              styles.primaryActionText,
                              { color: colors.textoPrincipal },
                            ]}
                          >
                            Forçar Sincronização Agora
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity
                      activeOpacity={0.85}
                      disabled={isBusy}
                      onPress={() => setShowUnlinkConfirm(true)}
                      style={[
                        styles.dangerOutlineBtn,
                        {
                          backgroundColor: colors.dangerSoft,
                          borderColor: colors.logoutRed,
                          borderRadius: radiusButton,
                          borderWidth: 1,
                        },
                      ]}
                    >
                      <FontAwesome6
                        name="link-slash"
                        size={14}
                        color={colors.logoutRed}
                      />
                      <Text
                        style={[
                          styles.dangerOutlineText,
                          { color: colors.logoutRed },
                        ]}
                      >
                        Desvincular Aparelho
                      </Text>
                    </TouchableOpacity>
                  </>
                )}
              </>
            ) : unlinkedView === 'home' ? (
              /* VIEW 2A: UNLINKED HOME (CLEAN, ZERO REDUNDANCY) */
              <View style={styles.unlinkedContainer}>
                <View
                  style={[
                    styles.sectionBox,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.borderColor,
                      borderRadius: radiusCard,
                      borderWidth,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.inputLabel,
                      { color: colors.textoEscuro },
                    ]}
                  >
                    Seu Nome ou Apelido (obrigatório)
                  </Text>
                  <TextInput
                    value={nicknameInput}
                    onChangeText={(txt) => {
                      setNicknameInput(txt);
                      if (txt.trim().length >= 2 && nicknameError) {
                        setNicknameError('');
                      }
                    }}
                    onBlur={handleSaveNicknameBlur}
                    placeholder="Digite seu nome ou apelido..."
                    placeholderTextColor={colors.textMuted}
                    maxLength={40}
                    autoCapitalize="words"
                    style={[
                      styles.nicknameInput,
                      {
                        backgroundColor: colors.inputBackground,
                        borderColor: nicknameError
                          ? colors.logoutRed
                          : colors.borderColor,
                        borderRadius: radiusInput,
                        borderWidth: nicknameError ? 1.5 : borderWidth,
                        color: colors.textoEscuro,
                      },
                    ]}
                  />
                  {nicknameError ? (
                    <Text
                      style={[
                        styles.nicknameErrorText,
                        { color: colors.logoutRed },
                      ]}
                    >
                      {nicknameError}
                    </Text>
                  ) : null}
                  <Text
                    style={[styles.privacyNote, { color: colors.textMuted }]}
                  >
                    Salvo apenas neste aparelho para identificar seu dispositivo
                    enquanto estiver sincronizado.
                  </Text>
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => setShowPrivacyDetails(true)}
                    style={styles.learnMoreLink}
                  >
                    <FontAwesome6
                      name="circle-info"
                      size={12}
                      color={colors.principal}
                    />
                    <Text
                      style={[
                        styles.learnMoreLinkText,
                        { color: colors.principal },
                      ]}
                    >
                      Saiba mais sobre privacidade
                    </Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  activeOpacity={0.85}
                  disabled={isBusy}
                  onPress={handleStartSharing}
                  style={[
                    styles.primaryActionBtn,
                    {
                      backgroundColor: colors.principal,
                      borderRadius: radiusButton,
                      opacity:
                        isBusy || nicknameInput.trim().length < 2 ? 0.6 : 1,
                    },
                  ]}
                >
                  {isBusy ? (
                    <ActivityIndicator
                      size="small"
                      color={colors.textoPrincipal}
                    />
                  ) : (
                    <>
                      <FontAwesome6
                        name="qrcode"
                        size={15}
                        color={colors.textoPrincipal}
                      />
                      <Text
                        style={[
                          styles.primaryActionText,
                          { color: colors.textoPrincipal },
                        ]}
                      >
                        Compartilhar QR Code
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  disabled={isBusy}
                  onPress={handleGoToScanView}
                  style={[
                    styles.secondaryActionBtn,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.principal,
                      borderRadius: radiusButton,
                      borderWidth: 1.5,
                      opacity:
                        isBusy || nicknameInput.trim().length < 2 ? 0.6 : 1,
                    },
                  ]}
                >
                  <FontAwesome6
                    name="camera"
                    size={15}
                    color={colors.principal}
                  />
                  <Text
                    style={[
                      styles.secondaryActionText,
                      { color: colors.principal },
                    ]}
                  >
                    Ler QR Code
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              /* VIEW 2B: SCAN / CONNECT TO ANOTHER DEVICE */
              <View
                style={[
                  styles.sectionBox,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.borderColor,
                    borderRadius: radiusCard,
                    borderWidth,
                  },
                ]}
              >
                <Text
                  style={[styles.sectionTitle, { color: colors.textoEscuro }]}
                >
                  Conectar a Outro Aparelho
                </Text>
                <Text style={[styles.helperText, { color: colors.textMuted }]}>
                  Escaneie o QR Code exibido no outro aparelho ou cole o código
                  de sincronização abaixo.
                </Text>

                <TouchableOpacity
                  activeOpacity={0.85}
                  disabled={isBusy}
                  onPress={handleOpenScanner}
                  style={[
                    styles.primaryActionBtn,
                    {
                      backgroundColor: colors.principal,
                      borderRadius: radiusButton,
                      opacity: isBusy ? 0.7 : 1,
                    },
                  ]}
                >
                  {isBusy ? (
                    <ActivityIndicator
                      size="small"
                      color={colors.textoPrincipal}
                    />
                  ) : (
                    <>
                      <FontAwesome6
                        name="camera"
                        size={15}
                        color={colors.textoPrincipal}
                      />
                      <Text
                        style={[
                          styles.primaryActionText,
                          { color: colors.textoPrincipal },
                        ]}
                      >
                        Abrir Câmera para Ler QR Code
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                {Platform.OS === 'web' ? (
                  <>
                    <TouchableOpacity
                      activeOpacity={0.85}
                      disabled={isBusy}
                      onPress={() => webFileInputRef.current?.click()}
                      style={[
                        styles.secondaryActionBtn,
                        {
                          backgroundColor: colors.card,
                          borderColor: colors.principal,
                          borderRadius: radiusButton,
                          borderWidth: 1.5,
                          marginTop: 10,
                        },
                      ]}
                    >
                      <FontAwesome6
                        name="image"
                        size={14}
                        color={colors.principal}
                      />
                      <Text
                        style={[
                          styles.secondaryActionText,
                          { color: colors.principal },
                        ]}
                      >
                        Escolher imagem com QR Code
                      </Text>
                    </TouchableOpacity>
                    <input
                      ref={webFileInputRef}
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={handleWebGalleryQrFile}
                    />
                  </>
                ) : null}

                <View style={styles.manualRow}>
                  <TextInput
                    value={manualCodeInput}
                    onChangeText={setManualCodeInput}
                    placeholder="Cole o código mlc-sync://..."
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={[
                      styles.manualInput,
                      {
                        backgroundColor: colors.inputBackground,
                        borderColor: colors.borderColor,
                        borderRadius: radiusInput,
                        borderWidth,
                        color: colors.textoEscuro,
                      },
                    ]}
                  />
                  <TouchableOpacity
                    activeOpacity={0.85}
                    disabled={isBusy || !manualCodeInput.trim()}
                    onPress={() => handleJoinWithRawCode(manualCodeInput)}
                    style={[
                      styles.connectBtn,
                      {
                        backgroundColor: manualCodeInput.trim()
                          ? colors.principal
                          : colors.disabledBackground,
                        borderRadius: radiusButton,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.connectBtnText,
                        { color: colors.textoPrincipal },
                      ]}
                    >
                      Conectar
                    </Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  activeOpacity={0.85}
                  disabled={isBusy}
                  onPress={() => {
                    setUnlinkedView('home');
                    setFeedback(null);
                  }}
                  style={[
                    styles.secondaryActionBtn,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.borderColor,
                      borderRadius: radiusButton,
                      borderWidth,
                      marginTop: 12,
                    },
                  ]}
                >
                  <FontAwesome6
                    name="arrow-left"
                    size={13}
                    color={colors.textoEscuro}
                  />
                  <Text
                    style={[
                      styles.secondaryActionText,
                      { color: colors.textoEscuro },
                    ]}
                  >
                    Voltar
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </View>

      {/* Fullscreen QR Scanner Overlay (Android CameraView / Web getUserMedia + jsQR) */}
      <Modal
        animationType="slide"
        transparent={false}
        visible={showScanner}
        onRequestClose={() => {
          stopWebScanner();
          setShowScanner(false);
        }}
      >
        <View style={{ flex: 1, backgroundColor: '#000000' }}>
          <View style={{ flex: 1, position: 'relative' }}>
            {Platform.OS !== 'web' ? (
              <CameraView
                style={StyleSheet.absoluteFill}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={handleNativeQrScanned}
              />
            ) : (
              <video
                ref={webVideoRef}
                playsInline
                muted
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                }}
              />
            )}

            {/* Overlay UI — sibling of CameraView (Expo SDK 58 rule) */}
            <View
              style={[
                StyleSheet.absoluteFill,
                styles.scannerOverlay,
                {
                  paddingTop: Math.max(insets.top, 20) + 12,
                  paddingBottom: Math.max(insets.bottom, 20) + 16,
                },
              ]}
              pointerEvents="box-none"
            >
              <View style={styles.scannerTopBar}>
                <TouchableOpacity
                  onPress={() => {
                    stopWebScanner();
                    setShowScanner(false);
                  }}
                  style={styles.scannerCloseBtn}
                  accessibilityLabel="Fechar leitor de QR Code"
                >
                  <FontAwesome6 name="xmark" size={18} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              <View style={styles.scannerTargetFrame} pointerEvents="none" />

              <View style={styles.scannerHintPill} pointerEvents="none">
                <Text style={styles.scannerHintText}>
                  Aponte a câmera para o QR Code de Sincronização
                </Text>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      <ConfirmModal
        visible={showUnlinkConfirm}
        title="Desvincular Aparelho"
        message="Deseja encerrar o espelhamento em tempo real? O outro aparelho conectado também será desvinculado automaticamente, e todas as suas listas, itens e lembretes continuarão salvos localmente."
        confirmLabel="Desvincular"
        onCancel={() => setShowUnlinkConfirm(false)}
        onConfirm={handleConfirmUnlink}
      />

      <PrivacyPolicyModal
        visible={showPrivacyDetails}
        onClose={() => setShowPrivacyDetails(false)}
      />

      {/* Connected Devices Modal */}
      <Modal
        visible={showDevicesListModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDevicesListModal(false)}
      >
        <View style={styles.overlay}>
          <View
            style={[
              styles.devicesListCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.borderColor,
                borderRadius: radiusCard,
              },
            ]}
          >
            <View style={styles.headerRow}>
              <View style={styles.titleWrap}>
                <FontAwesome6
                  name="users"
                  size={17}
                  color={colors.principal}
                />
                <Text style={[styles.title, { color: colors.textoEscuro }]}>
                  Dispositivos conectados
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowDevicesListModal(false)}
                style={styles.closeIconBtn}
                accessibilityLabel="Fechar lista de dispositivos conectados"
              >
                <FontAwesome6
                  name="xmark"
                  size={17}
                  color={colors.textoEscuro}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.devicesListBody}>
              {participants.map((p) => {
                const isSelf = p?.deviceId === syncState?.deviceId;
                const resolvedHostId =
                  syncState?.hostDeviceId || participants[0]?.deviceId;
                const isHost = Boolean(
                  p?.deviceId && resolvedHostId && p.deviceId === resolvedHostId
                );
                return (
                  <View
                    key={p.deviceId}
                    style={[
                      styles.deviceRowCard,
                      {
                        backgroundColor: colors.surfaceMuted,
                        borderColor: colors.borderColor,
                        borderRadius: radiusButton,
                      },
                    ]}
                  >
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Text
                        style={[
                          styles.deviceRowName,
                          { color: colors.textoEscuro },
                        ]}
                      >
                        {p.nickname || 'Aparelho'}
                        {isSelf ? ' (Este aparelho)' : ''}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.deviceRoleBadge,
                        {
                          backgroundColor: isHost
                            ? colors.verdeSuave
                            : colors.card,
                          borderColor: isHost
                            ? colors.principal
                            : colors.borderColor,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.deviceRoleBadgeText,
                          {
                            color: isHost
                              ? colors.principal
                              : colors.textoEscuro,
                          },
                        ]}
                      >
                        {isHost ? 'Anfitrião (Host)' : 'Convidado'}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setShowDevicesListModal(false)}
              style={[
                styles.successPrimaryBtn,
                {
                  backgroundColor: colors.principal,
                  borderRadius: radiusButton,
                  marginTop: 14,
                },
              ]}
            >
              <Text
                style={[
                  styles.successPrimaryBtnText,
                  { color: colors.onPrimary || '#FFFFFF' },
                ]}
              >
                Fechar
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Post-Connection Success Dialog (Guest & Host) */}
      <Modal
        visible={Boolean(connectionSuccessModal)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setConnectionSuccessModal(null);
          onClose?.();
          closeSettings?.();
        }}
      >
        <View style={styles.overlay}>
          <View
            style={[
              styles.successDialogCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.borderColor,
                borderRadius: radiusCard,
              },
            ]}
          >
            <View
              style={[
                styles.successIconCircle,
                { backgroundColor: colors.verdeSuave },
              ]}
            >
              <FontAwesome6
                name="circle-check"
                size={28}
                color={colors.principal}
              />
            </View>

            <Text
              style={[
                styles.successDialogTitle,
                { color: colors.textoEscuro },
              ]}
            >
              Conectado com sucesso!
            </Text>

            <Text
              style={[
                styles.successDialogMessage,
                { color: colors.textMuted },
              ]}
            >
              Conectado com sucesso à:{' '}
              <Text style={{ fontWeight: '800', color: colors.textoEscuro }}>
                {connectionSuccessModal?.peerName || 'Outro aparelho'}
              </Text>
            </Text>

            <View style={styles.successDialogActions}>
              {connectionSuccessModal?.role === 'host' ? (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => setConnectionSuccessModal(null)}
                  style={[
                    styles.successSecondaryBtn,
                    {
                      borderColor: colors.borderColor,
                      borderRadius: radiusButton,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.successSecondaryBtnText,
                      { color: colors.textoEscuro },
                    ]}
                  >
                    Conectar mais dispositivos
                  </Text>
                </TouchableOpacity>
              ) : null}

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  setConnectionSuccessModal(null);
                  onClose?.();
                  closeSettings?.();
                }}
                style={[
                  styles.successPrimaryBtn,
                  {
                    backgroundColor: colors.principal,
                    borderRadius: radiusButton,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.successPrimaryBtnText,
                    { color: colors.onPrimary || '#FFFFFF' },
                  ]}
                >
                  OK
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    padding: 18,
  },
  card: {
    width: '92%',
    maxWidth: 480,
    maxHeight: Platform.OS === 'web' ? '88dvh' : '88%',
    padding: 18,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontSize: 19,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  closeIconBtn: {
    width: 34,
    height: 34,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    gap: 12,
    paddingBottom: 4,
  },
  statusCard: {
    padding: 12,
  },
  successDialogCard: {
    width: '100%',
    maxWidth: 380,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
  },
  successIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  successDialogTitle: {
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
  },
  successDialogMessage: {
    fontSize: 14.5,
    lineHeight: 21,
    textAlign: 'center',
    marginBottom: 20,
  },
  successDialogActions: {
    width: '100%',
    gap: 10,
  },
  successPrimaryBtn: {
    width: '100%',
    minHeight: 46,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  successPrimaryBtnText: {
    fontSize: 15,
    fontWeight: '800',
  },
  successSecondaryBtn: {
    width: '100%',
    minHeight: 44,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  successSecondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 14,
  },
  secondaryOutlineText: {
    fontSize: 14,
    fontWeight: '700',
  },
  devicesListCard: {
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
    padding: 18,
  },
  devicesListBody: {
    gap: 8,
  },
  deviceRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
  },
  deviceRowName: {
    fontSize: 14,
    fontWeight: '700',
  },
  deviceRoleBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  deviceRoleBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 6,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginRight: 6,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  statusTimeText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  connectedPeersText: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 4,
  },
  statusDesc: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  feedbackBanner: {
    padding: 11,
  },
  feedbackText: {
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
  },
  feedbackDetailText: {
    fontSize: 11,
    lineHeight: 15.5,
    marginTop: 5,
    opacity: 0.9,
  },
  retryBannerBtn: {
    marginTop: 9,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderWidth: 1,
  },
  retryBannerBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  unlinkedContainer: {
    gap: 10,
  },
  inputLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    marginBottom: 6,
  },
  nicknameInput: {
    height: 44,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  nicknameErrorText: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 6,
    lineHeight: 16,
  },
  privacyNote: {
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 7,
  },
  learnMoreLink: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    marginTop: 6,
    paddingVertical: 2,
  },
  learnMoreLinkText: {
    fontSize: 12,
    fontWeight: '700',
  },
  sectionBox: {
    padding: 14,
  },
  sectionTitle: {
    fontSize: 14.5,
    fontWeight: 'bold',
    marginBottom: 6,
    textAlign: 'center',
  },
  helperText: {
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 14,
  },
  qrFrame: {
    alignSelf: 'center',
    padding: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginVertical: 10,
  },
  codePreviewText: {
    fontSize: 11,
    textAlign: 'center',
    marginBottom: 12,
  },
  primaryActionBtn: {
    width: '100%',
    minHeight: 45,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  primaryActionText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  secondaryActionBtn: {
    width: '100%',
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  secondaryActionText: {
    fontSize: 13.5,
    fontWeight: 'bold',
  },
  dangerOutlineBtn: {
    width: '100%',
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  dangerOutlineText: {
    fontSize: 13.5,
    fontWeight: 'bold',
  },
  manualRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  manualInput: {
    flex: 1,
    height: 44,
    paddingHorizontal: 11,
    fontSize: 13,
  },
  connectBtn: {
    height: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  connectBtnText: {
    fontSize: 13.5,
    fontWeight: 'bold',
  },
  scannerOverlay: {
    justifyContent: 'space-between',
    paddingHorizontal: 18,
  },
  scannerTopBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  scannerCloseBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scannerTargetFrame: {
    alignSelf: 'center',
    width: 240,
    height: 240,
    borderWidth: 2.5,
    borderColor: '#22C55E',
    borderRadius: 20,
    backgroundColor: 'transparent',
  },
  scannerHintPill: {
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.72)',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
  },
  scannerHintText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
});
