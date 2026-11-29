import React, { useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import { useAppSettings } from '../../src/context/AppSettingsContext';
import PrivacyPolicyModal from './PrivacyPolicyModal';

export default function TagPhotoConsentModal({
  visible,
  onAccept,
  onDecline,
  onClose,
}) {
  const {
    colors,
    cardShadow,
    typography,
    radiusCard,
    radiusButton,
    borderWidth,
  } = useAppSettings();
  const [showPrivacyDetails, setShowPrivacyDetails] = useState(false);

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
              borderRadius: Math.min(22, radiusCard + 4),
              borderWidth,
            },
            cardShadow,
          ]}
        >
          {/* Header */}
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
                  name="shield-halved"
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
                Salvar Fotos de Etiquetas na Nuvem?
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
              accessibilityLabel="Fechar aviso de privacidade"
            >
              <FontAwesome6 name="xmark" size={15} color={colors.textoEscuro} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.summaryText, { color: colors.textMuted }]}>
            Ao concordar, as fotos das etiquetas são salvas na nuvem para
            sincronizar sua galeria e permanecem retidas no servidor mesmo após
            exclusão no app (soft delete). Evite fotografar dados pessoais.
          </Text>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setShowPrivacyDetails(true)}
            style={styles.learnMoreBtn}
          >
            <FontAwesome6
              name="circle-info"
              size={13}
              color={colors.principal}
            />
            <Text style={[styles.learnMoreText, { color: colors.principal }]}>
              Saiba mais sobre privacidade
            </Text>
          </TouchableOpacity>

          <View style={styles.actionsCol}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={onAccept}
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
                Concordar e Salvar
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={onDecline}
              style={[
                styles.secondaryBtn,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.borderColor,
                  borderRadius: radiusButton,
                  borderWidth,
                },
              ]}
            >
              <FontAwesome6
                name="mobile-screen"
                size={14}
                color={colors.textoEscuro}
              />
              <Text
                style={[styles.secondaryBtnText, { color: colors.textoEscuro }]}
              >
                Usar Apenas Localmente
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <PrivacyPolicyModal
        visible={showPrivacyDetails}
        onClose={() => setShowPrivacyDetails(false)}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    padding: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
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
    fontSize: 16,
    fontWeight: 'bold',
    lineHeight: 21,
  },
  closeBtn: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  summaryText: {
    fontSize: 13.5,
    lineHeight: 19.5,
  },
  learnMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingVertical: 8,
    marginTop: 4,
  },
  learnMoreText: {
    fontSize: 13,
    fontWeight: '700',
  },
  actionsCol: {
    marginTop: 8,
    gap: 9,
  },
  primaryBtn: {
    minHeight: 45,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  secondaryBtn: {
    minHeight: 43,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
});
