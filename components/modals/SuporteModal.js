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

export default function SuporteModal({
  visible,
  onClose,
  onOpenHelp,
  onOpenAbout,
  onOpenPrivacy,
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

  const items = [
    {
      key: 'help',
      icon: 'circle-question',
      title: 'Ajuda e Guia Rápido',
      desc: 'Passo a passo completo de listas, câmera, lembretes, backup e galeria.',
      onPress: () => {
        onClose?.();
        onOpenHelp?.();
      },
    },
    {
      key: 'about',
      icon: 'circle-info',
      title: 'Sobre o Aplicativo',
      desc: 'Versão atual, histórico completo de atualizações e repositório oficial.',
      onPress: () => {
        onClose?.();
        onOpenAbout?.();
      },
    },
    {
      key: 'privacy',
      icon: 'shield-halved',
      title: 'Privacidade e Armazenamento de Dados',
      desc: 'Como seus dados locais, fotos na nuvem e sincronização funcionam.',
      onPress: () => {
        onClose?.();
        onOpenPrivacy?.();
      },
    },
    ...(onReplayOnboarding
      ? [
          {
            key: 'onboarding',
            icon: 'wand-magic-sparkles',
            title: 'Rever Apresentação (Onboarding)',
            desc: 'Abra novamente a apresentação guiada de boas-vindas em etapas.',
            onPress: () => {
              onClose?.();
              onReplayOnboarding?.();
            },
          },
        ]
      : []),
  ];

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
                  name="life-ring"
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
                Suporte e Informações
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
              accessibilityLabel="Fechar Suporte e Informações"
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
            {items.map((item) => (
              <TouchableOpacity
                key={item.key}
                activeOpacity={0.85}
                onPress={item.onPress}
                style={[
                  styles.optionCard,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.borderColor,
                    borderRadius: radiusCard,
                    borderWidth,
                  },
                ]}
              >
                <View
                  style={[
                    styles.optionIconWrap,
                    {
                      backgroundColor: colors.verdeSuave,
                      borderRadius: Math.min(11, radiusButton),
                    },
                  ]}
                >
                  <FontAwesome6
                    name={item.icon}
                    size={16}
                    color={colors.principal}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[styles.optionTitle, { color: colors.textoEscuro }]}
                  >
                    {item.title}
                  </Text>
                  <Text
                    style={[styles.optionDesc, { color: colors.textMuted }]}
                  >
                    {item.desc}
                  </Text>
                </View>
                <FontAwesome6
                  name="chevron-right"
                  size={13}
                  color={colors.textMuted}
                />
              </TouchableOpacity>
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
            <Text
              style={[styles.primaryBtnText, { color: colors.textoPrincipal }]}
            >
              Fechar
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
    maxHeight: Platform.OS === 'web' ? '85dvh' : '85%',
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
    flexShrink: 1,
  },
  bodyContent: {
    gap: 10,
    paddingBottom: 16,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 11,
  },
  optionIconWrap: {
    width: 38,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  optionDesc: {
    fontSize: 12.2,
    lineHeight: 17,
  },
  primaryBtn: {
    marginTop: 12,
    minHeight: 45,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
});
