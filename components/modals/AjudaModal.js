import React from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import { useAppSettings } from '../../src/context/AppSettingsContext';
import { HELP_SECTIONS } from '../../src/pages/Settings/AjudaScreen';

export default function AjudaModal({
  visible,
  onClose,
  onReplayOnboarding,
}) {
  const {
    colors,
    cardShadow,
    typography,
    radiusCard,
    radiusButton,
    borderWidth,
  } = useAppSettings();

  if (!visible) return null;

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
              borderWidth,
            },
            cardShadow,
          ]}
        >
          {/* Fixed Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerLeft}>
              <View
                style={[
                  styles.iconBadge,
                  {
                    backgroundColor: colors.verdeSuave,
                    borderRadius: Math.min(12, radiusButton),
                  },
                ]}
              >
                <FontAwesome6
                  name="circle-question"
                  size={17}
                  color={colors.principal}
                />
              </View>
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
                Ajuda e Guia Rápido
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[
                styles.closeBtn,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderRadius: radiusButton,
                },
              ]}
              accessibilityLabel="Fechar Ajuda e Guia Rápido"
            >
              <FontAwesome6 name="xmark" size={15} color={colors.textoEscuro} />
            </TouchableOpacity>
          </View>

          {/* Scrollable Body */}
          <ScrollView
            style={styles.bodyScroll}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.bodyContent}
          >
            <View
              style={[
                styles.introCard,
                {
                  backgroundColor: colors.verdeSuave,
                  borderColor: colors.principal,
                  borderRadius: radiusCard,
                },
              ]}
            >
              <FontAwesome6
                name="book-open"
                size={16}
                color={colors.principal}
                style={{ marginTop: 2 }}
              />
              <Text style={[styles.introDesc, { color: colors.textoEscuro }]}>
                Tudo o que você precisa para aproveitar ao máximo o Minha Lista
                de Compras, explicado passo a passo.
              </Text>
            </View>

            {onReplayOnboarding ? (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  onClose?.();
                  onReplayOnboarding();
                }}
                style={[
                  styles.replayBtn,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.principal,
                    borderRadius: radiusButton,
                  },
                ]}
                accessibilityLabel="Rever Tela de Boas-Vindas"
              >
                <FontAwesome6
                  name="wand-magic-sparkles"
                  size={14}
                  color={colors.principal}
                />
                <Text
                  style={[styles.replayBtnText, { color: colors.principal }]}
                >
                  Rever Apresentação (Onboarding)
                </Text>
                <FontAwesome6
                  name="chevron-right"
                  size={12}
                  color={colors.principal}
                />
              </TouchableOpacity>
            ) : null}

            {HELP_SECTIONS.map((section) => (
              <View
                key={section.id}
                style={[
                  styles.sectionCard,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.borderColor,
                    borderRadius: radiusCard,
                    borderWidth,
                  },
                ]}
              >
                <View style={styles.sectionHeader}>
                  <View
                    style={[
                      styles.sectionIconBox,
                      { backgroundColor: colors.verdeSuave },
                    ]}
                  >
                    <FontAwesome6
                      name={section.icon}
                      size={14}
                      color={colors.principal}
                    />
                  </View>
                  <Text
                    style={[styles.sectionTitle, { color: colors.textoEscuro }]}
                  >
                    {section.title}
                  </Text>
                </View>

                {section.steps.map((step, idx) => (
                  <View
                    key={step.label}
                    style={[
                      styles.stepRow,
                      idx === section.steps.length - 1 && { marginBottom: 0 },
                    ]}
                  >
                    <View
                      style={[
                        styles.bulletDot,
                        { backgroundColor: colors.principal },
                      ]}
                    />
                    <Text style={[styles.stepText, { color: colors.textMuted }]}>
                      <Text
                        style={[styles.stepLabel, { color: colors.textoEscuro }]}
                      >
                        {step.label}{' '}
                      </Text>
                      {step.text}
                    </Text>
                  </View>
                ))}
              </View>
            ))}
          </ScrollView>

          {/* Fixed Footer */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={onClose}
            style={[
              styles.primaryBtn,
              {
                backgroundColor: colors.principal,
                borderRadius: radiusButton,
              },
            ]}
          >
            <FontAwesome6
              name="check"
              size={14}
              color={colors.textoPrincipal}
            />
            <Text
              style={[styles.primaryBtnText, { color: colors.textoPrincipal }]}
            >
              Entendi
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  card: {
    width: '92%',
    maxWidth: 480,
    height: Platform.OS === 'web' ? undefined : '82%',
    maxHeight: Platform.OS === 'web' ? '85dvh' : '86%',
    borderRadius: 20,
    overflow: 'hidden',
    padding: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 10,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBadge: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    flex: 1,
    fontSize: 16.5,
    fontWeight: 'bold',
    lineHeight: 21,
  },
  closeBtn: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bodyScroll: {
    flex: 1,
    minHeight: 0,
  },
  bodyContent: {
    flexGrow: 1,
    gap: 10,
    paddingBottom: 16,
  },
  introCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  introDesc: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
  },
  replayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 8,
  },
  replayBtnText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: 'bold',
  },
  sectionCard: {
    padding: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionIconBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 9,
  },
  sectionTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: 'bold',
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 6,
    marginRight: 8,
  },
  stepText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
  },
  stepLabel: {
    fontWeight: 'bold',
  },
  primaryBtn: {
    marginTop: 12,
    minHeight: 45,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
});
