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
import { useWebBackHandler } from '../../src/utils/webHistoryManager';

export default function PrivacyPolicyModal({ visible, onClose }) {
  const {
    colors,
    cardShadow,
    typography,
    radiusCard,
    radiusButton,
    borderWidth,
  } = useAppSettings();

  useWebBackHandler(visible, () => onClose?.());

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
                Privacidade e Armazenamento de Dados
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
              accessibilityLabel="Fechar Privacidade e Armazenamento de Dados"
            >
              <FontAwesome6 name="xmark" size={15} color={colors.textoEscuro} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.bodyScroll}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.bodyContent}
          >
            {/* Card 1: Dados das Listas */}
            <View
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
                <FontAwesome6
                  name="mobile-screen"
                  size={14}
                  color={colors.principal}
                  style={styles.sectionIcon}
                />
                <Text
                  style={[styles.sectionTitle, { color: colors.textoEscuro }]}
                >
                  Dados das Listas (100% Locais)
                </Text>
              </View>
              <Text style={[styles.sectionText, { color: colors.textMuted }]}>
                Suas listas de compras, itens, histórico de gastos e lembretes
                ficam salvos localmente no seu aparelho ou navegador. O app não
                exige cadastro, conta, e-mail, senha nem coleta dados pessoais.
              </Text>
            </View>

            {/* Card 2: Fotos de Etiquetas na Nuvem */}
            <View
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
                <FontAwesome6
                  name="cloud"
                  size={14}
                  color={colors.principal}
                  style={styles.sectionIcon}
                />
                <Text
                  style={[styles.sectionTitle, { color: colors.textoEscuro }]}
                >
                  Fotos de Etiquetas na Nuvem
                </Text>
              </View>
              <Text style={[styles.sectionText, { color: colors.textMuted }]}>
                Quando autorizadas por você, as fotos das etiquetas são salvas
                na nuvem para manter sua Galeria sincronizada e ajudar a melhorar
                o reconhecimento de produtos e preços.
              </Text>
              <Text
                style={[
                  styles.sectionText,
                  { color: colors.textoEscuro, marginTop: 6 },
                ]}
              >
                <Text style={styles.bold}>Cópia mantida na nuvem:</Text>{' '}
                mesmo após você apagar uma foto, item ou lista no app (que somem
                da sua tela na hora), a imagem continua guardada com segurança
                na nuvem. Evite fotografar documentos, rostos ou dados pessoais.
              </Text>
              <Text
                style={[
                  styles.sectionFootnote,
                  { color: colors.textMuted, marginTop: 6 },
                ]}
              >
                Você pode revogar o envio para a nuvem a qualquer momento em{' '}
                <Text style={styles.bold}>
                  Configurações &gt; Câmera e Fotos das Etiquetas
                </Text>
                .
              </Text>
            </View>

            {/* Card 3: Sincronização entre Aparelhos */}
            <View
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
                <FontAwesome6
                  name="arrows-rotate"
                  size={14}
                  color={colors.principal}
                  style={styles.sectionIcon}
                />
                <Text
                  style={[styles.sectionTitle, { color: colors.textoEscuro }]}
                >
                  Sincronização entre Aparelhos
                </Text>
              </View>
              <Text style={[styles.sectionText, { color: colors.textMuted }]}>
                O espelhamento via QR Code funciona sem login, utilizando uma
                sala temporária para sincronizar listas em tempo real e apenas o
                apelido salvo localmente para identificar os aparelhos enquanto
                estiverem vinculados. Ao desvincular um aparelho, ambos os
                dispositivos encerram o vínculo na hora.
              </Text>
            </View>
          </ScrollView>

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
    backgroundColor: 'rgba(0,0,0,0.6)',
    padding: 18,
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
  bodyScroll: {
    flexShrink: 1,
  },
  bodyContent: {
    gap: 10,
    paddingBottom: 16,
  },
  sectionCard: {
    padding: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 5,
  },
  sectionIcon: {
    width: 20,
  },
  sectionTitle: {
    fontSize: 13.5,
    fontWeight: 'bold',
  },
  sectionText: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  sectionFootnote: {
    fontSize: 11.8,
    lineHeight: 16.5,
  },
  bold: {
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
