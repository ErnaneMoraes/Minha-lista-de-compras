import React from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import { useAppSettings } from '../../src/context/AppSettingsContext';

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
                  size={18}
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
                Armazenamento e Privacidade das Etiquetas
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
              accessibilityLabel="Fechar aviso de privacidade das etiquetas"
            >
              <FontAwesome6 name="xmark" size={15} color={colors.textoEscuro} />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.bodyContent}
          >
            <Text style={[styles.introText, { color: colors.textoEscuro }]}>
              Antes de fotografar sua primeira etiqueta de prateleira, escolha
              como deseja armazenar as imagens:
            </Text>

            <View
              style={[
                styles.infoBox,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.borderColor,
                  borderRadius: radiusCard,
                  borderWidth,
                },
              ]}
            >
              <View style={styles.pointRow}>
                <FontAwesome6
                  name="cloud-arrow-up"
                  size={14}
                  color={colors.principal}
                  style={styles.pointIcon}
                />
                <Text style={[styles.pointText, { color: colors.textoEscuro }]}>
                  <Text style={styles.bold}>Galeria sincronizada e OCR:</Text>{' '}
                  ao concordar, as fotos das etiquetas são salvas na nuvem
                  (Supabase) para aparecerem na sua{' '}
                  <Text style={styles.bold}>Galeria de Etiquetas</Text> em
                  outros aparelhos e ajudar a aprimorar o reconhecimento de
                  produtos e preços.
                </Text>
              </View>

              <View style={styles.pointRow}>
                <FontAwesome6
                  name="database"
                  size={14}
                  color={colors.warningText || colors.principal}
                  style={styles.pointIcon}
                />
                <Text style={[styles.pointText, { color: colors.textoEscuro }]}>
                  <Text style={styles.bold}>
                    Retenção no servidor (Soft Delete):
                  </Text>{' '}
                  mesmo após você remover uma foto da sua lista pessoal ou da
                  Galeria de Etiquetas,{' '}
                  <Text style={styles.bold}>
                    a imagem permanece retida no servidor
                  </Text>{' '}
                  (apenas ocultada e desvinculada do seu aplicativo).
                </Text>
              </View>

              <View style={styles.pointRow}>
                <FontAwesome6
                  name="triangle-exclamation"
                  size={14}
                  color={colors.logoutRed}
                  style={styles.pointIcon}
                />
                <Text style={[styles.pointText, { color: colors.textoEscuro }]}>
                  <Text style={styles.bold}>Não fotografe dados pessoais:</Text>{' '}
                  enquadre somente a etiqueta de preço da gôndola. Evite
                  documentos, rostos, notas fiscais com CPF ou cartões.
                </Text>
              </View>
            </View>

            <Text style={[styles.footnoteText, { color: colors.textMuted }]}>
              Você pode alterar essa preferência a qualquer momento em{' '}
              <Text style={styles.bold}>
                Configurações &gt; Câmera e Fotos das Etiquetas
              </Text>
              .
            </Text>
          </ScrollView>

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
                Concordar e Salvar Etiquetas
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
                Usar Apenas Leitura Local (Sem Nuvem)
              </Text>
            </TouchableOpacity>
          </View>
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
    backgroundColor: 'rgba(0,0,0,0.6)',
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
    alignItems: 'flex-start',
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
    width: 38,
    height: 38,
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
  bodyContent: {
    gap: 12,
    paddingBottom: 8,
  },
  introText: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  infoBox: {
    padding: 13,
    gap: 11,
  },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  pointIcon: {
    marginTop: 3,
    width: 22,
  },
  pointText: {
    flex: 1,
    fontSize: 12.8,
    lineHeight: 18.5,
  },
  bold: {
    fontWeight: 'bold',
  },
  footnoteText: {
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
  },
  actionsCol: {
    marginTop: 12,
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
    fontSize: 13.2,
    fontWeight: '700',
  },
});
