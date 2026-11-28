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
import { useAppSettings } from '../../src/context/AppSettingsContext';

const MIN_CROP_W = 56;
const MIN_CROP_H = 44;
const CROP_ACCENT = '#22C55E';

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function normalizeTargetWidth(sourceWidth) {
  if (!sourceWidth || sourceWidth <= 0) return 1100;
  if (sourceWidth < 1000) return 1000;
  if (sourceWidth > 1200) return 1200;
  return Math.round(sourceWidth);
}

export default function WebImageCropperModal({
  visible,
  imageUri,
  detectedBarcode = '',
  onCancel,
  onConfirm,
}) {
  const { colors, typography } = useAppSettings();

  const stageRef = useRef(null);
  const imgElementRef = useRef(null);
  const dragStateRef = useRef(null);

  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const [displayBox, setDisplayBox] = useState({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
  });
  const [cropRect, setCropRect] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const [isProcessing, setIsProcessing] = useState(false);

  // Mede a área útil disponível para encaixar a imagem com aspect ratio fiel
  useEffect(() => {
    if (!visible || typeof window === 'undefined') return undefined;

    const measureStage = () => {
      const el = stageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };

    measureStage();

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined' && stageRef.current) {
      resizeObserver = new ResizeObserver(measureStage);
      resizeObserver.observe(stageRef.current);
    } else {
      window.addEventListener('resize', measureStage);
    }

    return () => {
      if (resizeObserver) {
        resizeObserver.disconnect();
      } else {
        window.removeEventListener('resize', measureStage);
      }
    };
  }, [visible, imageUri]);

  // Reinicia dimensões naturais ao trocar de imagem
  useEffect(() => {
    if (!visible) {
      setNaturalSize({ width: 0, height: 0 });
      setCropRect({ x: 0, y: 0, width: 0, height: 0 });
      setIsProcessing(false);
    }
  }, [visible, imageUri]);

  // Recalcula caixa exibida e posição inicial do recorte (foco na etiqueta central)
  useEffect(() => {
    if (
      naturalSize.width <= 0 ||
      naturalSize.height <= 0 ||
      stageSize.width <= 0 ||
      stageSize.height <= 0
    ) {
      return;
    }

    const padding = 12;
    const availW = Math.max(120, stageSize.width - padding * 2);
    const availH = Math.max(120, stageSize.height - padding * 2);
    const scale = Math.min(
      availW / naturalSize.width,
      availH / naturalSize.height
    );

    const width = Math.round(naturalSize.width * scale);
    const height = Math.round(naturalSize.height * scale);
    const left = Math.round((stageSize.width - width) / 2);
    const top = Math.round((stageSize.height - height) / 2);

    setDisplayBox({ left, top, width, height });

    // Caixa inicial proporcional à guia verde de captura (~84% largura x ~42% altura)
    const initW = Math.max(Math.min(width, MIN_CROP_W), Math.round(width * 0.84));
    const initH = Math.max(Math.min(height, MIN_CROP_H), Math.round(height * 0.42));
    const initX = Math.round((width - initW) / 2);
    const initY = Math.round((height - initH) / 2);
    setCropRect({ x: initX, y: initY, width: initW, height: initH });
  }, [naturalSize, stageSize]);

  const handleImageLoaded = (event) => {
    const target = event?.currentTarget;
    if (target && target.naturalWidth > 0 && target.naturalHeight > 0) {
      setNaturalSize({
        width: target.naturalWidth,
        height: target.naturalHeight,
      });
    }
  };

  const beginDrag = useCallback(
    (mode, event) => {
      event.preventDefault();
      event.stopPropagation();
      if (displayBox.width <= 0 || displayBox.height <= 0) return;

      if (typeof event.currentTarget?.setPointerCapture === 'function') {
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch (_err) {
          // Alguns navegadores ignoram pointerCapture sintético
        }
      }

      dragStateRef.current = {
        mode,
        startX: event.clientX,
        startY: event.clientY,
        origin: { ...cropRect },
      };
    },
    [cropRect, displayBox.height, displayBox.width]
  );

  const updateDrag = useCallback(
    (event) => {
      const drag = dragStateRef.current;
      if (!drag) return;
      event.preventDefault();

      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      const maxW = displayBox.width;
      const maxH = displayBox.height;
      const { x, y, width, height } = drag.origin;
      const minW = Math.min(MIN_CROP_W, maxW);
      const minH = Math.min(MIN_CROP_H, maxH);

      if (drag.mode === 'move') {
        const nextX = clamp(x + dx, 0, Math.max(0, maxW - width));
        const nextY = clamp(y + dy, 0, Math.max(0, maxH - height));
        setCropRect({ x: nextX, y: nextY, width, height });
        return;
      }

      let left = x;
      let top = y;
      let right = x + width;
      let bottom = y + height;

      if (drag.mode.includes('w')) {
        left = clamp(x + dx, 0, right - minW);
      }
      if (drag.mode.includes('e')) {
        right = clamp(x + width + dx, left + minW, maxW);
      }
      if (drag.mode.includes('n')) {
        top = clamp(y + dy, 0, bottom - minH);
      }
      if (drag.mode.includes('s')) {
        bottom = clamp(y + height + dy, top + minH, maxH);
      }

      setCropRect({
        x: Math.round(left),
        y: Math.round(top),
        width: Math.round(right - left),
        height: Math.round(bottom - top),
      });
    },
    [displayBox.height, displayBox.width]
  );

  const endDrag = useCallback((event) => {
    if (!dragStateRef.current) return;
    if (typeof event?.currentTarget?.releasePointerCapture === 'function') {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch (_err) {
        // Ignora se já liberado
      }
    }
    dragStateRef.current = null;
  }, []);

  const exportRegionAsJpeg = useCallback(
    (useFullImage) => {
      const imgEl = imgElementRef.current;
      if (
        !imgEl ||
        !naturalSize.width ||
        !naturalSize.height ||
        typeof document === 'undefined'
      ) {
        return;
      }

      setIsProcessing(true);

      try {
        let sx = 0;
        let sy = 0;
        let sw = naturalSize.width;
        let sh = naturalSize.height;

        if (
          !useFullImage &&
          displayBox.width > 0 &&
          displayBox.height > 0 &&
          cropRect.width > 0 &&
          cropRect.height > 0
        ) {
          const scaleX = naturalSize.width / displayBox.width;
          const scaleY = naturalSize.height / displayBox.height;

          const rawX = Math.round(cropRect.x * scaleX);
          const rawY = Math.round(cropRect.y * scaleY);
          const rawW = Math.max(1, Math.round(cropRect.width * scaleX));
          const rawH = Math.max(1, Math.round(cropRect.height * scaleY));

          // Margem superior automática de +12% para evitar cortar o nome acima do preço (paridade nativa)
          const extraTop = Math.round(rawH * 0.12);
          const expandedY = Math.max(0, rawY - extraTop);
          const addedTop = rawY - expandedY;

          sx = clamp(rawX, 0, naturalSize.width - 1);
          sy = clamp(expandedY, 0, naturalSize.height - 1);
          sw = Math.max(1, Math.min(naturalSize.width - sx, rawW));
          sh = Math.max(1, Math.min(naturalSize.height - sy, rawH + addedTop));
        }

        const outWidth = normalizeTargetWidth(sw);
        const outHeight = Math.max(1, Math.round((sh / sw) * outWidth));

        const canvas = document.createElement('canvas');
        canvas.width = outWidth;
        canvas.height = outHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setIsProcessing(false);
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(imgEl, sx, sy, sw, sh, 0, 0, outWidth, outHeight);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
        const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';

        setIsProcessing(false);
        onConfirm({
          uri: dataUrl,
          base64,
          barcode: detectedBarcode || '',
        });
      } catch (_err) {
        setIsProcessing(false);
      }
    },
    [
      cropRect,
      detectedBarcode,
      displayBox.height,
      displayBox.width,
      naturalSize.height,
      naturalSize.width,
      onConfirm,
    ]
  );

  if (Platform.OS !== 'web') {
    return null;
  }

  const primaryColor = colors?.principal || '#2563EB';
  const titleFont = typography?.button || {};
  const isReady =
    naturalSize.width > 0 && displayBox.width > 0 && cropRect.width > 0;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={false}
      onRequestClose={onCancel}
    >
      <View style={styles.root}>
        {/* Cabeçalho do recorte */}
        <View style={styles.header}>
          <View style={styles.headerTextWrap}>
            <Text style={[styles.headerTitle, titleFont]}>
              Ajustar Recorte da Etiqueta
            </Text>
            <Text style={styles.headerSubtitle}>
              Arraste os cantos ou o centro para isolar o produto e o preço
            </Text>
          </View>

          {Boolean(detectedBarcode) && (
            <View style={styles.eanBadge}>
              <Ionicons name="barcode-outline" size={15} color="#22C55E" />
              <Text style={styles.eanBadgeText}>{detectedBarcode}</Text>
            </View>
          )}
        </View>

        {/* Área interativa com imagem + máscara + alças arrastáveis */}
        <div
          ref={stageRef}
          style={{
            flex: 1,
            position: 'relative',
            backgroundColor: '#050816',
            overflow: 'hidden',
            userSelect: 'none',
            touchAction: 'none',
          }}
        >
          {Boolean(imageUri) && (
            <img
              ref={imgElementRef}
              src={imageUri}
              alt="Pré-visualização da etiqueta"
              onLoad={handleImageLoaded}
              draggable={false}
              style={{
                position: 'absolute',
                left: displayBox.left,
                top: displayBox.top,
                width: displayBox.width || '100%',
                height: displayBox.height || '100%',
                objectFit: displayBox.width ? 'fill' : 'contain',
                display: 'block',
                pointerEvents: 'none',
                userSelect: 'none',
                opacity: isReady ? 1 : 0,
              }}
            />
          )}

          {!isReady && (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="large" color="#FFFFFF" />
              <Text style={styles.loadingText}>Preparando imagem...</Text>
            </View>
          )}

          {isReady && (
            <div
              style={{
                position: 'absolute',
                left: displayBox.left,
                top: displayBox.top,
                width: displayBox.width,
                height: displayBox.height,
                touchAction: 'none',
                userSelect: 'none',
              }}
            >
              {/* Máscaras escuras externas ao recorte */}
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: cropRect.y,
                  backgroundColor: 'rgba(0, 0, 0, 0.62)',
                  pointerEvents: 'none',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  top: cropRect.y + cropRect.height,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  backgroundColor: 'rgba(0, 0, 0, 0.62)',
                  pointerEvents: 'none',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  top: cropRect.y,
                  left: 0,
                  width: cropRect.x,
                  height: cropRect.height,
                  backgroundColor: 'rgba(0, 0, 0, 0.62)',
                  pointerEvents: 'none',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  top: cropRect.y,
                  left: cropRect.x + cropRect.width,
                  right: 0,
                  height: cropRect.height,
                  backgroundColor: 'rgba(0, 0, 0, 0.62)',
                  pointerEvents: 'none',
                }}
              />

              {/* Retângulo arrastável de recorte */}
              <div
                onPointerDown={(e) => beginDrag('move', e)}
                onPointerMove={updateDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                style={{
                  position: 'absolute',
                  left: cropRect.x,
                  top: cropRect.y,
                  width: cropRect.width,
                  height: cropRect.height,
                  border: `2px solid ${CROP_ACCENT}`,
                  boxSizing: 'border-box',
                  cursor: 'move',
                  touchAction: 'none',
                  userSelect: 'none',
                }}
              >
                {/* Grade guia interna */}
                <div
                  style={{
                    position: 'absolute',
                    left: '33.33%',
                    top: 0,
                    bottom: 0,
                    width: 1,
                    backgroundColor: 'rgba(255,255,255,0.22)',
                    pointerEvents: 'none',
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    left: '66.66%',
                    top: 0,
                    bottom: 0,
                    width: 1,
                    backgroundColor: 'rgba(255,255,255,0.22)',
                    pointerEvents: 'none',
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    top: '50%',
                    left: 0,
                    right: 0,
                    height: 1,
                    backgroundColor: 'rgba(255,255,255,0.22)',
                    pointerEvents: 'none',
                  }}
                />

                {/* 4 alças de canto */}
                {[
                  { id: 'nw', cursor: 'nwse-resize', style: { top: -12, left: -12 } },
                  { id: 'ne', cursor: 'nesw-resize', style: { top: -12, right: -12 } },
                  { id: 'sw', cursor: 'nesw-resize', style: { bottom: -12, left: -12 } },
                  { id: 'se', cursor: 'nwse-resize', style: { bottom: -12, right: -12 } },
                ].map((corner) => (
                  <div
                    key={corner.id}
                    onPointerDown={(e) => beginDrag(corner.id, e)}
                    onPointerMove={updateDrag}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    style={{
                      position: 'absolute',
                      width: 24,
                      height: 24,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: corner.cursor,
                      touchAction: 'none',
                      ...corner.style,
                    }}
                  >
                    <div
                      style={{
                        width: 14,
                        height: 14,
                        borderRadius: 7,
                        backgroundColor: CROP_ACCENT,
                        border: '2px solid #FFFFFF',
                        boxShadow: '0 1px 4px rgba(0,0,0,0.5)',
                      }}
                    />
                  </div>
                ))}

                {/* 4 alças centrais nas bordas */}
                {[
                  {
                    id: 'n',
                    cursor: 'ns-resize',
                    hit: { top: -12, left: '50%', transform: 'translateX(-50%)', width: 36, height: 24 },
                    bar: { width: 22, height: 5 },
                  },
                  {
                    id: 's',
                    cursor: 'ns-resize',
                    hit: { bottom: -12, left: '50%', transform: 'translateX(-50%)', width: 36, height: 24 },
                    bar: { width: 22, height: 5 },
                  },
                  {
                    id: 'w',
                    cursor: 'ew-resize',
                    hit: { left: -12, top: '50%', transform: 'translateY(-50%)', width: 24, height: 36 },
                    bar: { width: 5, height: 22 },
                  },
                  {
                    id: 'e',
                    cursor: 'ew-resize',
                    hit: { right: -12, top: '50%', transform: 'translateY(-50%)', width: 24, height: 36 },
                    bar: { width: 5, height: 22 },
                  },
                ].map((edge) => (
                  <div
                    key={edge.id}
                    onPointerDown={(e) => beginDrag(edge.id, e)}
                    onPointerMove={updateDrag}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    style={{
                      position: 'absolute',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: edge.cursor,
                      touchAction: 'none',
                      ...edge.hit,
                    }}
                  >
                    <div
                      style={{
                        borderRadius: 999,
                        backgroundColor: '#FFFFFF',
                        border: `1.5px solid ${CROP_ACCENT}`,
                        ...edge.bar,
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Rodapé com ações em Português do Brasil */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={onCancel}
            disabled={isProcessing}
            activeOpacity={0.8}
          >
            <Text style={styles.cancelButtonText}>Cancelar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.fullButton}
            onPress={() => exportRegionAsJpeg(true)}
            disabled={!isReady || isProcessing}
            activeOpacity={0.82}
          >
            <Text style={styles.fullButtonText}>Usar Inteira</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.confirmButton,
              { backgroundColor: primaryColor },
              (!isReady || isProcessing) && styles.buttonDisabled,
            ]}
            onPress={() => exportRegionAsJpeg(false)}
            disabled={!isReady || isProcessing}
            activeOpacity={0.85}
          >
            {isProcessing ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="crop-outline" size={18} color="#FFFFFF" />
                <Text style={styles.confirmButtonText}>Recortar e Continuar</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#050816',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: 'rgba(15, 23, 42, 0.96)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  headerTextWrap: {
    flex: 1,
    gap: 2,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  headerSubtitle: {
    color: '#94A3B8',
    fontSize: 12,
    lineHeight: 16,
  },
  eanBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(34, 197, 94, 0.14)',
    borderWidth: 1,
    borderColor: '#22C55E',
  },
  eanBadgeText: {
    color: '#DCFCE7',
    fontSize: 12,
    fontWeight: '700',
  },
  loadingWrap: {
    position: 'absolute',
    inset: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: 'rgba(15, 23, 42, 0.96)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  cancelButton: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  cancelButtonText: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '700',
  },
  fullButton: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  fullButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  confirmButton: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
    minWidth: 160,
  },
  confirmButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  buttonDisabled: {
    opacity: 0.55,
  },
});
