import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import jsQR from 'jsqr';
import ConfirmModal from './ShoppingModals/ConfirmModal';
import { useAppSettings } from '../../src/context/AppSettingsContext';
import {
  buildSyncQrValue,
  forceSyncNow,
  joinSyncRoom,
  parseSyncRoomInput,
  startSharingRoom,
  unlinkSyncRoom,
} from '../../src/services/syncService';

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

function getStatusBadgeMeta(syncState, colors) {
  if (!syncState?.isLinked) {
    return {
      label: 'Não vinculado',
      bg: colors.surfaceMuted,
      fg: colors.textMuted,
      border: colors.borderColor,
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
  if (syncState.status === 'offline' || syncState.status === 'error') {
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
  } = useAppSettings();
  const insets = useSafeAreaInsets();
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();

  const [unlinkedTab, setUnlinkedTab] = useState('share'); // 'share' | 'scan'
  const [manualCodeInput, setManualCodeInput] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error' | 'info', text }
  const [copyFeedback, setCopyFeedback] = useState('');
  const [showScanner, setShowScanner] = useState(false);
  const [showUnlinkConfirm, setShowUnlinkConfirm] = useState(false);

  // Web live QR scanner refs
  const webVideoRef = useRef(null);
  const webCanvasRef = useRef(null);
  const webStreamRef = useRef(null);
  const webScanIntervalRef = useRef(null);
  const webFileInputRef = useRef(null);
  const scanLockRef = useRef(false);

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
      setFeedback(null);
      setCopyFeedback('');
      scanLockRef.current = false;
    }
    return () => {
      stopWebScanner();
    };
  }, [visible, stopWebScanner]);

  const handleJoinWithRawCode = useCallback(
    async (rawCode) => {
      const parsedId = parseSyncRoomInput(rawCode);
      if (!parsedId) {
        setFeedback({
          type: 'error',
          text: 'Código inválido. Aponte para um QR Code do app ou cole o código mlc-sync:// completo.',
        });
        return;
      }

      stopWebScanner();
      setShowScanner(false);
      setIsBusy(true);
      setFeedback(null);
      try {
        await joinSyncRoom(parsedId);
        setManualCodeInput('');
        setFeedback({
          type: 'success',
          text: 'Aparelho vinculado e dados mesclados com sucesso!',
        });
      } catch (err) {
        setFeedback({
          type: 'error',
          text:
            err?.message ||
            'Não foi possível conectar à sala de sincronização.',
        });
      } finally {
        setIsBusy(false);
        scanLockRef.current = false;
      }
    },
    [stopWebScanner]
  );

  // Start Web live getUserMedia + jsQR loop when showScanner opens on Web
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
    setUnlinkedTab('share');
    setIsBusy(true);
    setFeedback(null);
    try {
      await startSharingRoom();
      setFeedback({
        type: 'success',
        text: 'Sala criada! Escaneie o QR Code no outro aparelho ou navegador.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err?.message ||
          'Não foi possível iniciar o compartilhamento em tempo real.',
      });
    } finally {
      setIsBusy(false);
    }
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
    try {
      const res = await forceSyncNow();
      setFeedback({
        type: res.ok ? 'success' : 'error',
        text: res.message,
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmUnlink = async () => {
    setShowUnlinkConfirm(false);
    setIsBusy(true);
    try {
      await unlinkSyncRoom();
      setUnlinkedTab('share');
      setFeedback({
        type: 'info',
        text: 'Aparelho desvinculado. Todas as suas listas e lembretes continuam salvos localmente.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const qrValue = buildSyncQrValue(syncState?.roomId);
  const badge = getStatusBadgeMeta(syncState, colors);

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
            contentContainerStyle={styles.scrollContent}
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
                  <Text
                    style={[styles.statusPillText, { color: badge.fg }]}
                  >
                    {badge.label}
                  </Text>
                </View>

                {syncState?.isLinked && syncState?.lastSyncedAt ? (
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

              <Text style={[styles.statusDesc, { color: colors.textMuted }]}>
                {syncState?.isLinked
                  ? 'Listas, itens e lembretes estão espelhados em tempo real entre os aparelhos vinculados, sem precisar de login.'
                  : 'Espelhe suas listas e lembretes em tempo real entre celular Android e navegador Web usando apenas um QR Code.'}
              </Text>
            </View>

            {feedback ? (
              <View
                style={[
                  styles.feedbackBanner,
                  {
                    backgroundColor:
                      feedback.type === 'error'
                        ? colors.dangerSoft
                        : feedback.type === 'info'
                          ? colors.surfaceMuted
                          : colors.verdeSuave,
                    borderRadius: Math.min(12, radiusButton),
                  },
                ]}
              >
                <Text
                  style={[
                    styles.feedbackText,
                    {
                      color:
                        feedback.type === 'error'
                          ? colors.logoutRed
                          : feedback.type === 'info'
                            ? colors.textoEscuro
                            : colors.principal,
                    },
                  ]}
                >
                  {feedback.text}
                </Text>
              </View>
            ) : null}

            {/* VIEW 1: ALREADY LINKED */}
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
                    QR Code deste Vínculo (adicionar outro aparelho)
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
            ) : (
              /* VIEW 2: NOT LINKED YET */
              <>
                <View style={styles.modeTabsRow}>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => {
                      setUnlinkedTab('share');
                      setFeedback(null);
                    }}
                    style={[
                      styles.modeTabBtn,
                      {
                        backgroundColor:
                          unlinkedTab === 'share'
                            ? colors.principal
                            : colors.surfaceMuted,
                        borderColor:
                          unlinkedTab === 'share'
                            ? colors.principal
                            : colors.borderColor,
                        borderRadius: radiusButton,
                        borderWidth,
                      },
                    ]}
                  >
                    <FontAwesome6
                      name="qrcode"
                      size={14}
                      color={
                        unlinkedTab === 'share'
                          ? colors.textoPrincipal
                          : colors.textoEscuro
                      }
                    />
                    <Text
                      style={[
                        styles.modeTabText,
                        {
                          color:
                            unlinkedTab === 'share'
                              ? colors.textoPrincipal
                              : colors.textoEscuro,
                        },
                      ]}
                    >
                      Compartilhar QR
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => {
                      setUnlinkedTab('scan');
                      setFeedback(null);
                    }}
                    style={[
                      styles.modeTabBtn,
                      {
                        backgroundColor:
                          unlinkedTab === 'scan'
                            ? colors.principal
                            : colors.surfaceMuted,
                        borderColor:
                          unlinkedTab === 'scan'
                            ? colors.principal
                            : colors.borderColor,
                        borderRadius: radiusButton,
                        borderWidth,
                      },
                    ]}
                  >
                    <FontAwesome6
                      name="camera"
                      size={14}
                      color={
                        unlinkedTab === 'scan'
                          ? colors.textoPrincipal
                          : colors.textoEscuro
                      }
                    />
                    <Text
                      style={[
                        styles.modeTabText,
                        {
                          color:
                            unlinkedTab === 'scan'
                              ? colors.textoPrincipal
                              : colors.textoEscuro,
                        },
                      ]}
                    >
                      Ler QR Code
                    </Text>
                  </TouchableOpacity>
                </View>

                {unlinkedTab === 'share' ? (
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
                        styles.sectionTitle,
                        { color: colors.textoEscuro },
                      ]}
                    >
                      Compartilhar QR Code deste Aparelho
                    </Text>
                    <Text
                      style={[styles.helperText, { color: colors.textMuted }]}
                    >
                      Abra{' '}
                      <Text style={{ fontWeight: 'bold' }}>
                        Sincronizar App &gt; Ler QR Code
                      </Text>{' '}
                      no outro celular ou navegador para espelhar seus dados
                      automaticamente.
                    </Text>

                    <TouchableOpacity
                      activeOpacity={0.85}
                      disabled={isBusy}
                      onPress={handleStartSharing}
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
                            Gerar QR Code de Sincronização
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                ) : (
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
                        styles.sectionTitle,
                        { color: colors.textoEscuro },
                      ]}
                    >
                      Conectar a Outro Aparelho
                    </Text>
                    <Text
                      style={[styles.helperText, { color: colors.textMuted }]}
                    >
                      Escaneie o QR Code exibido no outro aparelho ou cole o
                      código de sincronização abaixo.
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
                  </View>
                )}
              </>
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
        message="Deseja encerrar o espelhamento em tempo real neste aparelho? Suas listas, itens e lembretes continuarão salvos localmente normalmente."
        confirmLabel="Desvincular"
        onCancel={() => setShowUnlinkConfirm(false)}
        onConfirm={handleConfirmUnlink}
      />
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
    width: '100%',
    maxWidth: 460,
    maxHeight: '90%',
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
  modeTabsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modeTabBtn: {
    flex: 1,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 10,
  },
  modeTabText: {
    fontSize: 13,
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
    minHeight: 44,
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
    minHeight: 42,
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
