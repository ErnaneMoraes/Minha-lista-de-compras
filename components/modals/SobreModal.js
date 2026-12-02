import React from 'react';
import {
  Linking,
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
import appConfig from '../../app.json';
import {
  APP_BUILD_TAG,
  APP_CHANGELOG,
  APP_VERSION,
} from '../../src/constants/appVersion';
import { GITHUB_REPO_URL } from '../../src/pages/Settings/SobreScreen';

export default function SobreModal({ visible, onClose }) {
  const {
    colors,
    cardShadow,
    typography,
    radiusCard,
    radiusButton,
    borderWidth,
  } = useAppSettings();

  if (!visible) return null;

  const appName = appConfig?.expo?.name || 'Minha Lista de Compras';
  const appVersion = APP_VERSION || appConfig?.expo?.version || '1.1.5';

  const handleOpenRepo = async () => {
    try {
      await Linking.openURL(GITHUB_REPO_URL);
    } catch (err) {
      console.warn('Não foi possível abrir o link do repositório:', err);
    }
  };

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
                  name="circle-info"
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
                Sobre o Aplicativo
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
              accessibilityLabel="Fechar Sobre o Aplicativo"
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
            {/* Hero Identity Card */}
            <View
              style={[
                styles.heroCard,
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
                  styles.logoBadge,
                  { backgroundColor: colors.headerBg || colors.primary },
                ]}
              >
                <FontAwesome6
                  name="cart-shopping"
                  size={26}
                  color={colors.headerText || colors.textoPrincipal}
                />
              </View>
              <Text style={[styles.appName, { color: colors.textoEscuro }]}>
                {appName}
              </Text>
              <View
                style={[
                  styles.versionPill,
                  { backgroundColor: colors.verdeSuave },
                ]}
              >
                <Text style={[styles.versionText, { color: colors.principal }]}>
                  Versão {appVersion}
                </Text>
              </View>
              <Text style={[styles.appTagline, { color: colors.textMuted }]}>
                Gerenciamento prático de listas de compras, lembretes
                reutilizáveis, leitura de etiquetas por câmera e controle
                financeiro em tempo real.
              </Text>
            </View>

            {/* Changelog Card */}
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
                  name="clock-rotate-left"
                  size={14}
                  color={colors.principal}
                  style={styles.sectionIcon}
                />
                <Text
                  style={[styles.sectionTitle, { color: colors.textoEscuro }]}
                >
                  Histórico de Atualizações
                </Text>
              </View>

              {APP_CHANGELOG.map((release, idx) => (
                <View
                  key={release.version}
                  style={[
                    styles.changelogItem,
                    idx < APP_CHANGELOG.length - 1 && {
                      borderBottomWidth: 1,
                      borderBottomColor: colors.borderColor,
                      paddingBottom: 11,
                      marginBottom: 11,
                    },
                  ]}
                >
                  <View style={styles.changelogHeaderRow}>
                    <View
                      style={[
                        styles.changelogVerBadge,
                        { backgroundColor: colors.verdeSuave },
                      ]}
                    >
                      <Text
                        style={[
                          styles.changelogVerText,
                          { color: colors.principal },
                        ]}
                      >
                        v{release.version}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.changelogDate,
                        { color: colors.textMuted },
                      ]}
                    >
                      {release.date}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.changelogTitle,
                      { color: colors.textoEscuro },
                    ]}
                  >
                    {release.title}
                  </Text>
                  {(release.highlights || release.notes || []).map((bullet) => (
                    <View key={bullet} style={styles.changelogBulletRow}>
                      <View
                        style={[
                          styles.changelogDot,
                          { backgroundColor: colors.principal },
                        ]}
                      />
                      <Text
                        style={[
                          styles.changelogBulletText,
                          { color: colors.textMuted },
                        ]}
                      >
                        {bullet}
                      </Text>
                    </View>
                  ))}
                </View>
              ))}

              <Text style={[styles.buildTagText, { color: colors.textMuted }]}>
                Build: {APP_BUILD_TAG}
              </Text>
            </View>

            {/* Official Repository Card */}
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
                  name="code-branch"
                  size={14}
                  color={colors.principal}
                  style={styles.sectionIcon}
                />
                <Text
                  style={[styles.sectionTitle, { color: colors.textoEscuro }]}
                >
                  Repositório Oficial
                </Text>
              </View>
              <Text style={[styles.repoDesc, { color: colors.textMuted }]}>
                Código-fonte aberto e documentação técnica disponíveis no GitHub.
              </Text>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleOpenRepo}
                style={[
                  styles.repoBtn,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.principal,
                    borderRadius: radiusButton,
                  },
                ]}
              >
                <FontAwesome6
                  name="github"
                  size={15}
                  color={colors.principal}
                />
                <Text style={[styles.repoBtnText, { color: colors.principal }]}>
                  Abrir no GitHub
                </Text>
                <FontAwesome6
                  name="arrow-up-right-from-square"
                  size={12}
                  color={colors.principal}
                />
              </TouchableOpacity>
            </View>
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
  heroCard: {
    alignItems: 'center',
    padding: 14,
  },
  logoBadge: {
    width: 54,
    height: 54,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  appName: {
    fontSize: 17,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  versionPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    marginTop: 5,
    marginBottom: 8,
  },
  versionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  appTagline: {
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
  },
  sectionCard: {
    padding: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionIcon: {
    width: 20,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  changelogItem: {},
  changelogHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  changelogVerBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  changelogVerText: {
    fontSize: 11.5,
    fontWeight: 'bold',
  },
  changelogDate: {
    fontSize: 11.5,
  },
  changelogTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  changelogBulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  changelogDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginTop: 6,
    marginRight: 7,
  },
  changelogBulletText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  buildTagText: {
    fontSize: 11,
    marginTop: 8,
    textAlign: 'center',
  },
  repoDesc: {
    fontSize: 12.5,
    lineHeight: 18,
    marginBottom: 10,
  },
  repoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 8,
  },
  repoBtnText: {
    fontSize: 13.5,
    fontWeight: 'bold',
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
