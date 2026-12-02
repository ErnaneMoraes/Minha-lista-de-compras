import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppSettings } from '../../../src/context/AppSettingsContext';
import { useWebBackHandler } from '../../../src/utils/webHistoryManager';
import WebImageCropperModal from '../WebImageCropperModal';

const FRAME_GUIDE_COLOR = '#22C55E';

/**
 * Valida dígitos EAN-13 / EAN-8 brasileiros com dígito verificador GS1 Mod-10.
 * Mantém paridade exata com o fluxo nativo do app Android.
 */
function isValidGs1BarcodeChecksum(rawDigits, barcodeType = '') {
  const digits = String(rawDigits || '').replace(/\D/g, '');
  if (!digits) return false;
  if (digits.startsWith('2')) return false;

  const normalizedType = String(barcodeType || '').toLowerCase();
  if (normalizedType === 'ean_13' || normalizedType === 'ean13') {
    if (digits.length !== 13) return false;
    if (!digits.startsWith('789') && !digits.startsWith('790')) return false;
  } else if (normalizedType === 'ean_8' || normalizedType === 'ean8') {
    if (digits.length !== 8) return false;
  } else if (digits.length !== 13 && digits.length !== 8) {
    return false;
  }

  if (/^(\d)\1+$/.test(digits)) return false;

  const body = digits.slice(0, -1);
  const checkDigit = Number(digits.slice(-1));
  let sum = 0;

  for (let i = body.length - 1, pos = 0; i >= 0; i -= 1, pos += 1) {
    const val = Number(body[i]);
    sum += pos % 2 === 0 ? val * 3 : val;
  }

  const computedCheck = (10 - (sum % 10)) % 10;
  return computedCheck === checkDigit;
}

export default function WebCameraCaptureModal({
  visible,
  onClose,
  onConfirmImage,
}) {
  const { colors, typography, saveTagPhotos, tagCloudConsent } = useAppSettings();
  useWebBackHandler(visible, () => onClose?.());

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);
  const barcodeIntervalRef = useRef(null);
  const toastTimerRef = useRef(null);

  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [torchOn, setTorchOn] = useState(false);
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [detectedBarcode, setDetectedBarcode] = useState('');

  const [pendingCropUri, setPendingCropUri] = useState(null);
  const [pendingCropBarcode, setPendingCropBarcode] = useState('');
  const [isCropperOpen, setIsCropperOpen] = useState(false);

  const showToast = useCallback((message) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage('');
    }, 2600);
  }, []);

  const stopCameraStream = useCallback(() => {
    if (barcodeIntervalRef.current) {
      clearInterval(barcodeIntervalRef.current);
      barcodeIntervalRef.current = null;
    }
    if (streamRef.current) {
      try {
        streamRef.current.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch (_err) {
            // Ignora falha ao parar track já encerrada
          }
        });
      } catch (_err) {
        // Ignora falha ao iterar tracks
      }
      streamRef.current = null;
    }
    if (videoRef.current && videoRef.current.srcObject) {
      videoRef.current.srcObject = null;
    }
    setTorchOn(false);
    setTorchAvailable(false);
  }, []);

  const startBarcodeScanner = useCallback(() => {
    if (barcodeIntervalRef.current) {
      clearInterval(barcodeIntervalRef.current);
      barcodeIntervalRef.current = null;
    }
    if (typeof window === 'undefined' || !('BarcodeDetector' in window)) {
      return;
    }

    let detector;
    try {
      detector = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8'] });
    } catch (_err) {
      return;
    }

    barcodeIntervalRef.current = setInterval(async () => {
      const videoEl = videoRef.current;
      if (!videoEl || videoEl.readyState < 2 || videoEl.videoWidth === 0) {
        return;
      }
      try {
        const results = await detector.detect(videoEl);
        if (!Array.isArray(results) || results.length === 0) return;
        for (const item of results) {
          const digits = String(item?.rawValue || '').replace(/\D/g, '');
          if (isValidGs1BarcodeChecksum(digits, item?.format)) {
            setDetectedBarcode((prev) => (prev === digits ? prev : digits));
            break;
          }
        }
      } catch (_err) {
        // Alguns navegadores lançam erro transitório durante mudança de frame
      }
    }, 450);
  }, []);

  const startCameraStream = useCallback(async () => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setCameraError(
        'Câmera não suportada neste navegador. Use a galeria abaixo para escolher uma foto da etiqueta.'
      );
      return;
    }

    stopCameraStream();
    setCameraError('');
    setIsStartingCamera(true);

    const constraintAttempts = [
      {
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      },
      {
        video: { facingMode: 'environment' },
        audio: false,
      },
      {
        video: true,
        audio: false,
      },
    ];

    let activeStream = null;
    let lastError = null;

    for (const constraints of constraintAttempts) {
      try {
        activeStream = await navigator.mediaDevices.getUserMedia(constraints);
        break;
      } catch (err) {
        lastError = err;
        if (
          err?.name === 'NotAllowedError' ||
          err?.name === 'PermissionDeniedError'
        ) {
          break;
        }
      }
    }

    setIsStartingCamera(false);

    if (!activeStream) {
      const errName = lastError?.name || '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setCameraError(
          'Permissão de câmera negada. Libere o acesso no navegador ou toque em Galeria para enviar uma foto.'
        );
      } else if (
        errName === 'NotFoundError' ||
        errName === 'DevicesNotFoundError'
      ) {
        setCameraError(
          'Nenhuma câmera detectada neste dispositivo. Toque em Galeria para selecionar uma imagem.'
        );
      } else {
        setCameraError(
          'Não foi possível acessar a câmera agora. Use a Galeria para selecionar a foto da etiqueta.'
        );
      }
      return;
    }

    streamRef.current = activeStream;

    if (videoRef.current) {
      videoRef.current.srcObject = activeStream;
      try {
        await videoRef.current.play();
      } catch (_err) {
        // Alguns navegadores exigem clique ou ignoram play redundante quando autoPlay está ativo
      }
    }

    const [videoTrack] = activeStream.getVideoTracks();
    if (videoTrack && typeof videoTrack.getCapabilities === 'function') {
      try {
        const capabilities = videoTrack.getCapabilities();
        setTorchAvailable(Boolean(capabilities && capabilities.torch));
      } catch (_err) {
        setTorchAvailable(false);
      }
    } else {
      setTorchAvailable(false);
    }

    startBarcodeScanner();
  }, [startBarcodeScanner, stopCameraStream]);

  useEffect(() => {
    if (visible && !isCropperOpen) {
      startCameraStream();
    } else {
      stopCameraStream();
    }

    return () => {
      stopCameraStream();
    };
  }, [visible, isCropperOpen, startCameraStream, stopCameraStream]);

  useEffect(() => {
    if (!visible) {
      setDetectedBarcode('');
      setPendingCropUri(null);
      setPendingCropBarcode('');
      setIsCropperOpen(false);
      setCameraError('');
      setToastMessage('');
    }
  }, [visible]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      stopCameraStream();
    };
  }, [stopCameraStream]);

  const handleCloseModal = () => {
    stopCameraStream();
    setIsCropperOpen(false);
    setPendingCropUri(null);
    onClose();
  };

  const handleToggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks?.()?.[0];
    if (!track || !torchAvailable) {
      showToast('Lanterna indisponível neste navegador');
      return;
    }

    const nextTorch = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: nextTorch }],
      });
      setTorchOn(nextTorch);
    } catch (_err) {
      showToast('Lanterna indisponível neste navegador');
    }
  };

  const handleCaptureFrame = () => {
    const videoEl = videoRef.current;
    if (
      !videoEl ||
      !videoEl.videoWidth ||
      !videoEl.videoHeight ||
      typeof document === 'undefined'
    ) {
      showToast('Aguarde a imagem da câmera estabilizar');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = videoEl.videoWidth;
    canvas.height = videoEl.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      showToast('Erro ao processar captura da câmera');
      return;
    }

    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);

    stopCameraStream();
    setPendingCropUri(dataUrl);
    setPendingCropBarcode(detectedBarcode);
    setIsCropperOpen(true);
  };

  const handleOpenGallery = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleGalleryFileChange = (event) => {
    const file = event?.target?.files?.[0];
    if (event?.target) {
      event.target.value = '';
    }
    if (!file || typeof FileReader === 'undefined') return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        stopCameraStream();
        setPendingCropUri(reader.result);
        setPendingCropBarcode(detectedBarcode);
        setIsCropperOpen(true);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCropCancel = () => {
    setIsCropperOpen(false);
    setPendingCropUri(null);
    setPendingCropBarcode('');
  };

  const handleCropConfirm = ({ uri, base64, barcode }) => {
    stopCameraStream();
    setIsCropperOpen(false);
    setPendingCropUri(null);
    setPendingCropBarcode('');
    onConfirmImage({ uri, base64, barcode: barcode || detectedBarcode || '' });
  };

  if (Platform.OS !== 'web') {
    return null;
  }

  const shutterColor = colors?.principal || '#2563EB';
  const titleFont = typography?.button || {};

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={handleCloseModal}
    >
      <View style={styles.rootContainer}>
        {/* Input oculto SEM atributo capture para abrir o seletor de galeria/arquivos nativo do sistema */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleGalleryFileChange}
          style={{ display: 'none' }}
        />

        {/* Barra superior de paridade nativa */}
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.topIconButton}
            onPress={handleCloseModal}
            accessibilityLabel="Fechar câmera"
            activeOpacity={0.75}
          >
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>

          <Text style={[styles.topTitle, titleFont]} numberOfLines={1}>
            Capturar Etiqueta
          </Text>

          <TouchableOpacity
            style={styles.topIconButton}
            onPress={handleOpenGallery}
            accessibilityLabel="Abrir galeria"
            activeOpacity={0.75}
          >
            <Ionicons name="images-outline" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Área central do visor da câmera ao vivo */}
        <View style={styles.previewStage}>
          {!cameraError ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: 'block',
                backgroundColor: '#000000',
              }}
            />
          ) : (
            <View style={styles.errorCard}>
              <Ionicons
                name="videocam-off-outline"
                size={44}
                color="#F59E0B"
              />
              <Text style={styles.errorTitle}>Câmera indisponível</Text>
              <Text style={styles.errorDescription}>{cameraError}</Text>
              <View style={styles.errorActions}>
                <TouchableOpacity
                  style={styles.errorSecondaryBtn}
                  onPress={startCameraStream}
                  activeOpacity={0.8}
                >
                  <Ionicons name="refresh-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.errorBtnText}>Tentar novamente</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.errorPrimaryBtn,
                    { backgroundColor: shutterColor },
                  ]}
                  onPress={handleOpenGallery}
                  activeOpacity={0.85}
                >
                  <Ionicons name="images-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.errorBtnText}>Abrir Galeria</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {isStartingCamera && !cameraError && (
            <View style={styles.loadingOverlay} pointerEvents="none">
              <ActivityIndicator size="large" color="#FFFFFF" />
              <Text style={styles.loadingText}>Iniciando câmera...</Text>
            </View>
          )}

          {/* Overlay de cantoneiras verdes + dica (idêntico ao app nativo) */}
          {!cameraError && (
            <View style={styles.guideOverlay} pointerEvents="none">
              <View style={styles.guideBox}>
                <View style={[styles.corner, styles.cornerTopLeft]} />
                <View style={[styles.corner, styles.cornerTopRight]} />
                <View style={[styles.corner, styles.cornerBottomLeft]} />
                <View style={[styles.corner, styles.cornerBottomRight]} />
              </View>
              <View style={styles.guidePill}>
                <Text style={styles.guidePillText}>
                  Aponte para o código de barras ou fotografe a etiqueta
                </Text>
              </View>
            </View>
          )}

          {/* Pílula opcional de EAN travado em tempo real via BarcodeDetector */}
          {Boolean(detectedBarcode) && (
            <View style={styles.barcodeBannerWrap}>
              <View style={styles.barcodeBanner}>
                <Ionicons
                  name="barcode-outline"
                  size={18}
                  color="#22C55E"
                />
                <Text style={styles.barcodeBannerText}>
                  Código travado: {detectedBarcode}
                </Text>
                <TouchableOpacity
                  onPress={() => setDetectedBarcode('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close-circle" size={18} color="#CBD5E1" />
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Toast discreto não-bloqueante para avisos como lanterna indisponível */}
          {Boolean(toastMessage) && (
            <View style={styles.toastWrap} pointerEvents="none">
              <View style={styles.toastPill}>
                <Ionicons
                  name="information-circle-outline"
                  size={16}
                  color="#FFFFFF"
                />
                <Text style={styles.toastText}>{toastMessage}</Text>
              </View>
            </View>
          )}
        </View>

        {/* Aviso transparente de armazenamento em nuvem */}
        <View style={styles.privacyStrip}>
          <Ionicons name="shield-checkmark-outline" size={13} color="#94A3B8" />
          <Text style={styles.privacyStripText} numberOfLines={2}>
            {saveTagPhotos && tagCloudConsent === 'accepted'
              ? 'Fotos salvas na nuvem (retidas após exclusão no app). Evite dados pessoais.'
              : 'Leitura apenas local — foto não enviada à nuvem.'}
          </Text>
        </View>

        {/* Barra inferior: Galeria | Obturador Circular | Flash */}
        <View style={styles.bottomBar}>
          <TouchableOpacity
            style={styles.sideActionButton}
            onPress={handleOpenGallery}
            activeOpacity={0.78}
            accessibilityLabel="Escolher foto da galeria"
          >
            <View style={styles.sideIconCircle}>
              <Ionicons name="images-outline" size={22} color="#FFFFFF" />
            </View>
            <Text style={styles.sideActionLabel}>Galeria</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.shutterOuter,
              Boolean(cameraError) && styles.shutterDisabled,
            ]}
            onPress={handleCaptureFrame}
            disabled={Boolean(cameraError)}
            activeOpacity={0.82}
            accessibilityLabel="Fotografar etiqueta"
          >
            <View
              style={[
                styles.shutterInner,
                { backgroundColor: shutterColor },
              ]}
            >
              <Ionicons name="camera" size={28} color="#FFFFFF" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.sideActionButton}
            onPress={handleToggleTorch}
            activeOpacity={0.78}
            accessibilityLabel="Alternar lanterna"
          >
            <View
              style={[
                styles.sideIconCircle,
                torchOn && styles.sideIconCircleActive,
                !torchAvailable && styles.sideIconCircleMuted,
              ]}
            >
              <Ionicons
                name={torchOn ? 'flash' : 'flash-outline'}
                size={22}
                color={torchOn ? '#FACC15' : '#FFFFFF'}
              />
            </View>
            <Text style={styles.sideActionLabel}>Flash</Text>
          </TouchableOpacity>
        </View>

        {/* Recorte interativo pós-captura / pós-galeria */}
        <WebImageCropperModal
          visible={isCropperOpen && Boolean(pendingCropUri)}
          imageUri={pendingCropUri}
          detectedBarcode={pendingCropBarcode}
          onCancel={handleCropCancel}
          onConfirm={handleCropConfirm}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  topIconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  topTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  previewStage: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#000000',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingOverlay: {
    position: 'absolute',
    inset: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    gap: 10,
  },
  loadingText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  guideOverlay: {
    position: 'absolute',
    inset: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  guideBox: {
    width: '90%',
    maxWidth: 520,
    height: '38%',
    minHeight: 150,
    maxHeight: 280,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderColor: FRAME_GUIDE_COLOR,
  },
  cornerTopLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 10,
  },
  cornerTopRight: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 10,
  },
  cornerBottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 10,
  },
  cornerBottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 10,
  },
  guidePill: {
    marginTop: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  guidePillText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  barcodeBannerWrap: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  barcodeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    borderWidth: 1,
    borderColor: '#22C55E',
  },
  barcodeBannerText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  toastWrap: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  toastPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  errorCard: {
    width: '88%',
    maxWidth: 420,
    padding: 24,
    borderRadius: 20,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    gap: 12,
  },
  errorTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  errorDescription: {
    color: '#CBD5E1',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  errorActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginTop: 6,
  },
  errorSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  errorPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  errorBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  privacyStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.96)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  privacyStripText: {
    color: '#CBD5E1',
    fontSize: 11,
    lineHeight: 15,
    textAlign: 'center',
    flexShrink: 1,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 20,
    backgroundColor: 'rgba(15, 23, 42, 0.94)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  sideActionButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 68,
    gap: 5,
  },
  sideIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  sideIconCircleActive: {
    backgroundColor: 'rgba(250, 204, 21, 0.2)',
    borderWidth: 1,
    borderColor: '#FACC15',
  },
  sideIconCircleMuted: {
    opacity: 0.72,
  },
  sideActionLabel: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '600',
  },
  shutterOuter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  shutterDisabled: {
    opacity: 0.45,
  },
  shutterInner: {
    width: '100%',
    height: '100%',
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
