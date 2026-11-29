import React, { useRef, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppSettings } from '../../context/AppSettingsContext';
import { RETENTION_DAY_OPTIONS } from '../../services/tagPhotoService';

const GUIDANCE_STEPS = [
  {
    key: 'lists',
    icon: 'list-check',
    title: 'Listas Inteligentes e Orçamento',
    desc: 'Crie listas de compras, defina um limite de gastos e acompanhe o total do carrinho em tempo real.',
  },
  {
    key: 'scanner',
    icon: 'barcode',
    title: 'Scanner Híbrido de Etiquetas',
    desc: 'Aponte a câmera para travar o código de barras, fotografe o preço da gôndola e deixe o app preencher nome, valor e categoria.',
  },
  {
    key: 'gallery',
    icon: 'file-zipper',
    title: 'Galeria e Backup Completo (.zip)',
    desc: 'Visualize as etiquetas capturadas na Galeria e exporte ou restaure todas as suas listas, histórico e fotos em arquivo .zip.',
  },
  {
    key: 'privacy',
    icon: 'shield-halved',
    title: 'Sincronização e Privacidade',
    desc: 'Suas listas ficam salvas no aparelho e funcionam sem internet. Quando quiser, conecte outro dispositivo por QR Code sem criar conta.',
  },
];

const TOTAL_STEPS = GUIDANCE_STEPS.length + 1;

export default function OnboardingScreen({ onComplete, isReplay = false }) {
  const {
    colors,
    darkMode,
    cardShadow,
    radiusCard,
    radiusButton,
    borderWidth,
    cameraSoundEnabled,
    saveTagPhotos,
    tagCloudConsent,
    autoDeleteTagPhotos,
    tagPhotoRetentionDays,
    updatePhotoSettings,
    setTagCloudConsent,
  } = useAppSettings();
  const insets = useSafeAreaInsets();

  const [activeStep, setActiveStep] = useState(0);
  const scrollViewRef = useRef(null);
  const stepOffsetsRef = useRef({});

  const finishOnboarding = () => {
    onComplete?.();
  };

  const goToStep = (nextIndex) => {
    const clamped = Math.max(0, Math.min(TOTAL_STEPS - 1, nextIndex));
    setActiveStep(clamped);
    const targetY = stepOffsetsRef.current[clamped];
    if (typeof targetY === 'number' && scrollViewRef.current) {
      scrollViewRef.current.scrollTo({
        y: Math.max(0, targetY - 12),
        animated: true,
      });
    }
  };

  const progressRatio = (activeStep + 1) / TOTAL_STEPS;
  const isFinalStep = activeStep === TOTAL_STEPS - 1;
  const photoStepIndex = GUIDANCE_STEPS.length;
  const isPhotoStepActive = activeStep === photoStepIndex;
  const isCloudSaveActive = Boolean(
    saveTagPhotos && tagCloudConsent !== 'declined'
  );

  const rootViewportStyle =
    Platform.OS === 'web'
      ? { height: '100dvh', maxHeight: '100dvh', overflow: 'hidden' }
      : { flex: 1 };

  return (
    <View
      style={[
        styles.container,
        rootViewportStyle,
        { backgroundColor: colors.background },
      ]}
    >
      {/* Compact Header with Progress Indicator and "Pular apresentação" */}
      <View
        style={[
          styles.topHeader,
          {
            backgroundColor: colors.primary,
            paddingTop: Math.max(insets.top, 16) + 8,
          },
        ]}
      >
        <View style={styles.headerTopRow}>
          <View style={styles.headerInlineRow}>
            <View style={styles.compactIconBadge}>
              <FontAwesome6
                name="cart-shopping"
                size={19}
                color={colors.primary}
              />
            </View>
            <View style={styles.headerTextCol}>
              <Text
                style={[styles.headerTitle, { color: colors.textoPrincipal }]}
                numberOfLines={1}
              >
                Minha Lista de Compras
              </Text>
              <Text
                style={[styles.headerSubtitle, { color: colors.textoPrincipal }]}
                numberOfLines={1}
              >
                Apresentação rápida em etapas
              </Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={finishOnboarding}
            activeOpacity={0.8}
            style={styles.skipBtn}
            accessibilityLabel="Pular apresentação"
          >
            <Text style={[styles.skipBtnText, { color: colors.textoPrincipal }]}>
              {isReplay ? 'Fechar' : 'Pular apresentação'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.progressHeaderRow}>
          <Text
            style={[styles.progressStepLabel, { color: colors.textoPrincipal }]}
          >
            Etapa {activeStep + 1} de {TOTAL_STEPS}
          </Text>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.round(progressRatio * 100)}%`,
                  backgroundColor: colors.textoPrincipal,
                },
              ]}
            />
          </View>
        </View>
      </View>

      {/* Scrollable Spotlight Steps */}
      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionHeading, { color: colors.textMuted }]}>
          Leia cada etapa em destaque e toque em "Próximo" para avançar:
        </Text>

        {GUIDANCE_STEPS.map((item, idx) => {
          const isCurrent = idx === activeStep;
          const isRead = idx < activeStep;

          return (
            <View
              key={item.key}
              pointerEvents={isCurrent ? 'auto' : 'none'}
              onLayout={(e) => {
                stepOffsetsRef.current[idx] = e.nativeEvent.layout.y;
              }}
              style={[
                styles.stepCardWrapper,
                { borderRadius: radiusCard },
                isCurrent ? cardShadow : null,
              ]}
            >
              <View
                style={[
                  styles.guidanceCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: isCurrent
                      ? colors.principal
                      : colors.borderColor,
                    borderRadius: radiusCard,
                    borderWidth: isCurrent ? 2 : borderWidth,
                  },
                ]}
              >
                <View
                  style={[
                    styles.guidanceInnerRow,
                    { opacity: isCurrent ? 1 : 0.12 },
                  ]}
                >
                  <View
                    style={[
                      styles.stepNumBadge,
                      {
                        backgroundColor: isCurrent
                          ? colors.principal
                          : isRead
                            ? colors.verdeSuave
                            : colors.surfaceMuted,
                      },
                    ]}
                  >
                    {isRead ? (
                      <FontAwesome6
                        name="check"
                        size={12}
                        color={colors.principal}
                      />
                    ) : (
                      <Text
                        style={[
                          styles.stepNumText,
                          {
                            color: isCurrent
                              ? colors.textoPrincipal
                              : colors.textMuted,
                          },
                        ]}
                      >
                        {idx + 1}
                      </Text>
                    )}
                  </View>

                  <View
                    style={[
                      styles.guidanceIconBox,
                      { backgroundColor: colors.verdeSuave },
                    ]}
                  >
                    <FontAwesome6
                      name={item.icon}
                      size={16}
                      color={colors.badgeText || colors.principal}
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.guidanceTitle,
                        { color: colors.textoEscuro },
                      ]}
                    >
                      {item.title}
                    </Text>
                    <Text
                      style={[styles.guidanceDesc, { color: colors.textMuted }]}
                    >
                      {item.desc}
                    </Text>
                  </View>
                </View>
              </View>

              {!isCurrent ? (
                <View
                  pointerEvents="none"
                  style={[
                    StyleSheet.absoluteFill,
                    {
                      backgroundColor: 'rgba(8, 12, 20, 0.88)',
                      borderRadius: radiusCard,
                    },
                  ]}
                />
              ) : null}
            </View>
          );
        })}

        {/* Final Step (Step 5 of 5): Camera & Tag Photo Preferences */}
        <View
          pointerEvents={isPhotoStepActive ? 'auto' : 'none'}
          onLayout={(e) => {
            stepOffsetsRef.current[photoStepIndex] = e.nativeEvent.layout.y;
          }}
          style={[
            styles.stepCardWrapper,
            {
              borderRadius: radiusCard,
              marginBottom: 14,
            },
            isPhotoStepActive ? cardShadow : null,
          ]}
        >
          <View
            style={[
              styles.photoPrefCard,
              {
                backgroundColor: colors.card,
                borderColor: isPhotoStepActive
                  ? colors.principal
                  : colors.borderColor,
                borderRadius: radiusCard,
                borderWidth: isPhotoStepActive ? 2 : borderWidth,
              },
            ]}
          >
            <View style={{ opacity: isPhotoStepActive ? 1 : 0.12 }}>
              <View style={styles.photoPrefHeader}>
              <View
                style={[
                  styles.stepNumBadge,
                  {
                    backgroundColor: isPhotoStepActive
                      ? colors.principal
                      : colors.surfaceMuted,
                    marginRight: 10,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.stepNumText,
                    {
                      color: isPhotoStepActive
                        ? colors.textoPrincipal
                        : colors.textMuted,
                    },
                  ]}
                >
                  {TOTAL_STEPS}
                </Text>
              </View>

              <View
                style={[
                  styles.photoPrefIconWrap,
                  {
                    backgroundColor: colors.verdeSuave,
                    borderRadius: Math.min(12, radiusButton),
                  },
                ]}
              >
                <FontAwesome6
                  name="images"
                  size={15}
                  color={colors.badgeText || colors.principal}
                />
              </View>

              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.photoPrefTitle, { color: colors.textoEscuro }]}
                >
                  Câmera e Fotos das Etiquetas
                </Text>
                <Text
                  style={[styles.photoPrefSubtitle, { color: colors.textMuted }]}
                  numberOfLines={1}
                >
                  {isCloudSaveActive ? 'Nuvem ativa' : 'Somente local'}
                  {Platform.OS !== 'web'
                    ? ` • ${cameraSoundEnabled ? 'Com som' : 'Silenciosa'}`
                    : ''}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.photoPrefBody,
                { borderTopColor: colors.borderColor },
              ]}
            >
              {/* 1. Salvar fotos das etiquetas na nuvem */}
              <Text style={[styles.photoQuestion, { color: colors.textoEscuro }]}>
                Salvar fotos das etiquetas na nuvem
              </Text>
              <Text style={[styles.photoSubHint, { color: colors.textMuted }]}>
                Fotos autorizadas sincronizam na Galeria e ficam retidas no
                servidor após exclusão no app (soft delete).
              </Text>

              <View style={[styles.choiceRow, { marginBottom: 12 }]}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setTagCloudConsent('accepted')}
                  style={[
                    styles.choicePill,
                    {
                      backgroundColor: isCloudSaveActive
                        ? colors.principal
                        : colors.surfaceMuted,
                      borderColor: isCloudSaveActive
                        ? colors.principal
                        : colors.borderColor,
                      borderRadius: Math.min(10, radiusButton),
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.choicePillText,
                      {
                        color: isCloudSaveActive
                          ? colors.textoPrincipal
                          : colors.textoEscuro,
                      },
                    ]}
                  >
                    Sim
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setTagCloudConsent('declined')}
                  style={[
                    styles.choicePill,
                    {
                      backgroundColor: !isCloudSaveActive
                        ? colors.principal
                        : colors.surfaceMuted,
                      borderColor: !isCloudSaveActive
                        ? colors.principal
                        : colors.borderColor,
                      borderRadius: Math.min(10, radiusButton),
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.choicePillText,
                      {
                        color: !isCloudSaveActive
                          ? colors.textoPrincipal
                          : colors.textoEscuro,
                      },
                    ]}
                  >
                    Não (Apenas local)
                  </Text>
                </TouchableOpacity>
              </View>

              {Platform.OS !== 'web' ? (
                <>
                  {/* 2. Som da câmera ao fotografar */}
                  <Text
                    style={[styles.photoQuestion, { color: colors.textoEscuro }]}
                  >
                    Som da câmera ao fotografar
                  </Text>
                  <View style={styles.choiceRow}>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() =>
                        updatePhotoSettings({ cameraSoundEnabled: true })
                      }
                      style={[
                        styles.choicePill,
                        {
                          backgroundColor: cameraSoundEnabled
                            ? colors.principal
                            : colors.surfaceMuted,
                          borderColor: cameraSoundEnabled
                            ? colors.principal
                            : colors.borderColor,
                          borderRadius: Math.min(10, radiusButton),
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.choicePillText,
                          {
                            color: cameraSoundEnabled
                              ? colors.textoPrincipal
                              : colors.textoEscuro,
                          },
                        ]}
                      >
                        Sim
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() =>
                        updatePhotoSettings({ cameraSoundEnabled: false })
                      }
                      style={[
                        styles.choicePill,
                        {
                          backgroundColor: !cameraSoundEnabled
                            ? colors.principal
                            : colors.surfaceMuted,
                          borderColor: !cameraSoundEnabled
                            ? colors.principal
                            : colors.borderColor,
                          borderRadius: Math.min(10, radiusButton),
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.choicePillText,
                          {
                            color: !cameraSoundEnabled
                              ? colors.textoPrincipal
                              : colors.textoEscuro,
                          },
                        ]}
                      >
                        Não
                      </Text>
                    </TouchableOpacity>
                  </View>
                </>
              ) : null}

              {/* 3. Ocultar fotos automaticamente após */}
              {isCloudSaveActive ? (
                <View
                  style={[
                    styles.followUpBlock,
                    { borderTopColor: colors.borderColor },
                  ]}
                >
                  <Text
                    style={[styles.photoQuestion, { color: colors.textoEscuro }]}
                  >
                    Ocultar fotos das listas automaticamente após
                  </Text>
                  <View style={styles.choiceRow}>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() =>
                        updatePhotoSettings({ autoDeleteTagPhotos: true })
                      }
                      style={[
                        styles.choicePill,
                        {
                          backgroundColor: autoDeleteTagPhotos
                            ? colors.principal
                            : colors.surfaceMuted,
                          borderColor: autoDeleteTagPhotos
                            ? colors.principal
                            : colors.borderColor,
                          borderRadius: Math.min(10, radiusButton),
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.choicePillText,
                          {
                            color: autoDeleteTagPhotos
                              ? colors.textoPrincipal
                              : colors.textoEscuro,
                          },
                        ]}
                      >
                        Sim
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() =>
                        updatePhotoSettings({ autoDeleteTagPhotos: false })
                      }
                      style={[
                        styles.choicePill,
                        {
                          backgroundColor: !autoDeleteTagPhotos
                            ? colors.principal
                            : colors.surfaceMuted,
                          borderColor: !autoDeleteTagPhotos
                            ? colors.principal
                            : colors.borderColor,
                          borderRadius: Math.min(10, radiusButton),
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.choicePillText,
                          {
                            color: !autoDeleteTagPhotos
                              ? colors.textoPrincipal
                              : colors.textoEscuro,
                          },
                        ]}
                      >
                        Não
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {autoDeleteTagPhotos ? (
                    <View style={styles.daysRow}>
                      {RETENTION_DAY_OPTIONS.map((days) => {
                        const active = tagPhotoRetentionDays === days;
                        return (
                          <TouchableOpacity
                            key={days}
                            activeOpacity={0.8}
                            onPress={() =>
                              updatePhotoSettings({
                                tagPhotoRetentionDays: days,
                              })
                            }
                            style={[
                              styles.dayPill,
                              {
                                backgroundColor: active
                                  ? colors.principal
                                  : colors.surfaceMuted,
                                borderColor: active
                                  ? colors.principal
                                  : colors.borderColor,
                                borderRadius: Math.min(10, radiusButton),
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.dayPillText,
                                {
                                  color: active
                                    ? colors.textoPrincipal
                                    : colors.textoEscuro,
                                },
                              ]}
                            >
                              {days} dias
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
            </View>
          </View>

          {!isPhotoStepActive ? (
            <View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                {
                  backgroundColor: 'rgba(8, 12, 20, 0.88)',
                  borderRadius: radiusCard,
                },
              ]}
            />
          ) : null}
        </View>

        <View
          style={[
            styles.helpNoticeBox,
            {
              backgroundColor: colors.verdeSuave,
              borderColor: colors.principal,
            },
          ]}
        >
          <FontAwesome6
            name="circle-info"
            size={15}
            color={colors.principal}
            style={{ marginRight: 9, marginTop: 2 }}
          />
          <Text style={[styles.helpNoticeText, { color: colors.textoEscuro }]}>
            Você pode rever esta apresentação a qualquer momento em{' '}
            <Text style={{ fontWeight: 'bold' }}>Configurações &gt; Ajuda</Text>.
          </Text>
        </View>
      </ScrollView>

      {/* Bottom Sequential CTA Bar */}
      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.card,
            borderTopColor: colors.borderColor,
            paddingBottom: Math.max(insets.bottom, 14) + 6,
          },
        ]}
      >
        <View style={styles.footerRow}>
          {activeStep > 0 ? (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => goToStep(activeStep - 1)}
              style={[
                styles.backBtn,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.borderColor,
                  borderRadius: radiusButton,
                  borderWidth,
                },
              ]}
              accessibilityLabel="Etapa anterior"
            >
              <FontAwesome6
                name="arrow-left"
                size={13}
                color={colors.textoEscuro}
              />
              <Text style={[styles.backBtnText, { color: colors.textoEscuro }]}>
                Voltar
              </Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            activeOpacity={0.88}
            onPress={() => {
              if (isFinalStep) {
                finishOnboarding();
              } else {
                goToStep(activeStep + 1);
              }
            }}
            style={[
              styles.primaryBtn,
              {
                backgroundColor: colors.principal,
                borderRadius: radiusButton,
              },
            ]}
          >
            <Text
              style={[styles.primaryBtnText, { color: colors.textoPrincipal }]}
            >
              {isFinalStep
                ? isReplay
                  ? 'Salvar e Voltar'
                  : 'Começar a Usar'
                : 'Próximo'}
            </Text>
            <FontAwesome6
              name={isFinalStep ? 'check' : 'arrow-right'}
              size={14}
              color={colors.textoPrincipal}
              style={{ marginLeft: 8 }}
            />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topHeader: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerInlineRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  compactIconBadge: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 11,
    flexShrink: 0,
  },
  headerTextCol: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 17.5,
    fontWeight: 'bold',
    marginBottom: 1,
  },
  headerSubtitle: {
    fontSize: 12,
    lineHeight: 16,
    opacity: 0.9,
  },
  skipBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  skipBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  progressHeaderRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  progressStepLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 24,
    maxWidth: 680,
    width: '100%',
    alignSelf: 'center',
  },
  sectionHeading: {
    fontSize: 12.5,
    fontWeight: '600',
    marginBottom: 10,
  },
  stepCardWrapper: {
    position: 'relative',
    marginBottom: 10,
  },
  guidanceCard: {
    padding: 13,
  },
  guidanceInnerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  stepNumBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 9,
    marginTop: 5,
    flexShrink: 0,
  },
  stepNumText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  guidanceIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 11,
    marginTop: 1,
    flexShrink: 0,
  },
  guidanceTitle: {
    fontSize: 14.5,
    fontWeight: 'bold',
    marginBottom: 3,
  },
  guidanceDesc: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  photoPrefCard: {
    overflow: 'hidden',
  },
  photoPrefHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingVertical: 13,
  },
  photoPrefIconWrap: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 11,
  },
  photoPrefTitle: {
    fontSize: 14.5,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  photoPrefSubtitle: {
    fontSize: 12,
  },
  photoPrefBody: {
    borderTopWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 14,
  },
  photoQuestion: {
    fontSize: 12.5,
    fontWeight: '700',
    marginBottom: 5,
  },
  photoSubHint: {
    fontSize: 12,
    lineHeight: 16.5,
    marginBottom: 9,
  },
  choiceRow: {
    flexDirection: 'row',
    gap: 10,
  },
  choicePill: {
    flex: 1,
    height: 36,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  choicePillText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  followUpBlock: {
    borderTopWidth: 1,
    marginTop: 11,
    paddingTop: 11,
  },
  daysRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 9,
  },
  dayPill: {
    flexGrow: 1,
    minWidth: '21%',
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayPillText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  helpNoticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: 12,
    borderWidth: 1,
    padding: 11,
  },
  helpNoticeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  footer: {
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: 680,
    width: '100%',
    alignSelf: 'center',
  },
  backBtn: {
    height: 48,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  backBtnText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  primaryBtn: {
    flex: 1,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: 'bold',
  },
});
