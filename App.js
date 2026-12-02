import 'react-native-gesture-handler';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import {
  NavigationContainer,
  DefaultTheme,
  DarkTheme,
  useNavigation,
  useNavigationContainerRef,
} from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { FontAwesome6 } from '@expo/vector-icons';
import { AppColors } from './components/StyleSheet/Colors';
import {
  initWebHistoryRoot,
  useWebBackHandler,
} from './src/utils/webHistoryManager';
import {
  HeaderIconButton,
  HeaderSyncButton,
} from './components/common/HeaderActionButtons';
import {
  AppSettingsProvider,
  useAppSettings,
} from './src/context/AppSettingsContext';
import SettingsModal from './components/modals/ShoppingModals/SettingsModal';
import ConfirmModal from './components/modals/ShoppingModals/ConfirmModal';
import ErrorBoundary from './components/common/ErrorBoundary';
import {
  importBackupPayload,
  formatDateBR,
  loadOnboardingCompleted,
  saveOnboardingCompleted,
} from './src/storage/shoppingStorage';
import { parseBackupArchiveFromUri } from './src/services/backupArchiveService';

import ListasScreen from './src/pages/Listas/ListasScreen';
import ListaDetalhesScreen from './src/pages/Listas/ListaDetalhesScreen';
import LembretesScreen from './src/pages/Lembretes/LembretesScreen';
import LembreteDetalhesScreen from './src/pages/Lembretes/LembreteDetalhesScreen';
import RelatorioScreen from './src/pages/RelatorioScreen';
import OnboardingScreen from './src/pages/Onboarding/OnboardingScreen';
import AjudaScreen from './src/pages/Settings/AjudaScreen';
import SobreScreen from './src/pages/Settings/SobreScreen';
import GaleriaEtiquetasScreen from './src/pages/Settings/GaleriaEtiquetasScreen';

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

function HeaderMainTabActions() {
  const { openSettings, colors } = useAppSettings();
  const navigation = useNavigation();
  const headerFg = colors.headerText || colors.textoPrincipal;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 6, gap: 4 }}>
      <HeaderSyncButton />
      <HeaderIconButton
        iconName="photo-film"
        color={headerFg}
        onPress={() => navigation.navigate('GaleriaEtiquetas')}
        accessibilityLabel="Abrir Galeria de Etiquetas"
      />
      <HeaderIconButton
        iconName="gear"
        color={headerFg}
        onPress={openSettings}
        accessibilityLabel="Abrir Configurações"
      />
    </View>
  );
}

function HeaderSettingsButton() {
  const { openSettings, colors } = useAppSettings();
  const headerFg = colors.headerText || colors.textoPrincipal;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 6, gap: 4 }}>
      <HeaderSyncButton />
      <HeaderIconButton
        iconName="gear"
        color={headerFg}
        onPress={openSettings}
        accessibilityLabel="Abrir Configurações"
      />
    </View>
  );
}

function HeaderTitleWithIcon({ icon, title }) {
  const { colors } = useAppSettings();
  const headerFg = colors.headerText || colors.textoPrincipal;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <FontAwesome6
        name={icon}
        size={18}
        color={headerFg}
        style={{ marginRight: 9 }}
      />
      <Text
        style={{
          color: headerFg,
          fontWeight: 'bold',
          fontSize: 19,
          lineHeight: 24,
          includeFontPadding: false,
        }}
        numberOfLines={1}
      >
        {title}
      </Text>
    </View>
  );
}

function MainTabs() {
  const { colors } = useAppSettings();
  const insets = useSafeAreaInsets();
  const bottomPad = Platform.OS === 'web' ? 12 : Math.max(insets.bottom, 10);
  const tabBarHeight = Platform.OS === 'web' ? 'auto' : 58 + bottomPad;

  return (
    <Tab.Navigator
      initialRouteName="MinhasComprasTab"
      safeAreaInsets={{ bottom: 0 }}
      screenOptions={{
        sceneStyle: { flex: 1, minHeight: 0 },
        headerStyle: {
          backgroundColor: colors.headerBg || colors.primary,
        },
        headerTintColor: colors.headerText || colors.textoPrincipal,
        headerTitleStyle: {
          fontWeight: 'bold',
          fontSize: 19,
        },
        headerRight: () => <HeaderMainTabActions />,
        tabBarActiveTintColor: colors.principal,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.borderColor,
          minHeight: Platform.OS === 'web' ? 62 : 58 + bottomPad,
          height: tabBarHeight,
          paddingTop: 8,
          paddingBottom: bottomPad,
          overflow: 'visible',
        },
        tabBarItemStyle: {
          paddingVertical: 2,
          overflow: 'visible',
        },
        tabBarLabelStyle: {
          fontSize: 11.5,
          lineHeight: 15,
          fontWeight: '700',
          includeFontPadding: false,
          overflow: 'visible',
          paddingBottom: 2,
        },
      }}
    >
      <Tab.Screen
        name="MinhasComprasTab"
        component={ListasScreen}
        options={{
          title: 'Minhas Compras',
          headerTitle: () => (
            <HeaderTitleWithIcon icon="cart-shopping" title="Minhas Compras" />
          ),
          tabBarLabel: 'Minhas Compras',
          tabBarIcon: ({ color, size }) => (
            <FontAwesome6 name="cart-shopping" size={size - 3} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="LembretesTab"
        component={LembretesScreen}
        options={{
          title: 'Lista de Lembrete',
          headerTitle: () => (
            <HeaderTitleWithIcon
              icon="clipboard-check"
              title="Lista de Lembrete"
            />
          ),
          tabBarLabel: 'Lembretes',
          tabBarIcon: ({ color, size }) => (
            <FontAwesome6 name="clipboard-check" size={size - 3} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="ResumoGastosTab"
        component={RelatorioScreen}
        options={{
          title: 'Resumo de Gastos',
          headerTitle: () => (
            <HeaderTitleWithIcon icon="chart-pie" title="Resumo de Gastos" />
          ),
          tabBarLabel: 'Resumo de Gastos',
          tabBarIcon: ({ color, size }) => (
            <FontAwesome6 name="chart-pie" size={size - 3} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

function RootNavigator() {
  const { darkMode, colors, notifyDataRestored, closeSettings } =
    useAppSettings();
  const { width: windowWidth } = useWindowDimensions();
  const navigationRef = useNavigationContainerRef();
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [onboardingCompleted, setOnboardingCompleted] = useState(true);
  const [externalBackupPending, setExternalBackupPending] = useState(null);
  const [externalFeedbackModal, setExternalFeedbackModal] = useState(null);
  const lastHandledUrlRef = useRef('');

  useEffect(() => {
    let mounted = true;
    loadOnboardingCompleted()
      .then((done) => {
        if (mounted) {
          setOnboardingCompleted(Boolean(done));
          setOnboardingChecked(true);
        }
      })
      .catch(() => {
        if (mounted) {
          setOnboardingCompleted(true);
          setOnboardingChecked(true);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleCompleteOnboarding = useCallback(async () => {
    await saveOnboardingCompleted(true);
    setOnboardingCompleted(true);
  }, []);

  const handleOpenHelp = useCallback(() => {
    if (navigationRef.isReady()) {
      navigationRef.navigate('Ajuda');
    }
  }, [navigationRef]);

  const handleOpenAbout = useCallback(() => {
    if (navigationRef.isReady()) {
      navigationRef.navigate('Sobre');
    }
  }, [navigationRef]);

  const handleReplayOnboarding = useCallback(() => {
    if (navigationRef.isReady()) {
      navigationRef.navigate('OnboardingReplay');
    }
  }, [navigationRef]);

  const handleOpenGallery = useCallback(() => {
    if (navigationRef.isReady()) {
      navigationRef.navigate('GaleriaEtiquetas');
    }
  }, [navigationRef]);

  const [webNavState, setWebNavState] = useState({
    canGoBack: false,
    activeTab: 'MinhasComprasTab',
  });

  useEffect(() => {
    initWebHistoryRoot();
  }, []);

  const syncWebNavState = useCallback(() => {
    if (!navigationRef.isReady()) return;
    const rootState = navigationRef.getRootState();
    const canGoBack = Boolean(rootState && rootState.index > 0);
    let activeTab = 'MinhasComprasTab';
    const homeRoute = rootState?.routes?.[0];
    if (homeRoute?.state?.routes && typeof homeRoute.state.index === 'number') {
      activeTab =
        homeRoute.state.routes[homeRoute.state.index]?.name ||
        'MinhasComprasTab';
    }
    setWebNavState((prev) =>
      prev.canGoBack === canGoBack && prev.activeTab === activeTab
        ? prev
        : { canGoBack, activeTab }
    );
  }, [navigationRef]);

  // Priority 4: Secondary bottom tabs return to MinhasComprasTab before exiting app
  useWebBackHandler(
    !webNavState.canGoBack && webNavState.activeTab !== 'MinhasComprasTab',
    () => {
      if (navigationRef.isReady()) {
        navigationRef.navigate('HomeTabs', { screen: 'MinhasComprasTab' });
      }
    }
  );

  // Priority 3: Stack detail screens (ListaDetalhes, LembreteDetalhes, Galeria, etc.)
  useWebBackHandler(webNavState.canGoBack, () => {
    if (navigationRef.isReady() && navigationRef.canGoBack()) {
      navigationRef.goBack();
    }
  });

  const handleResetToHome = useCallback(() => {
    if (navigationRef.isReady()) {
      navigationRef.reset({
        index: 0,
        routes: [
          {
            name: 'HomeTabs',
            params: { screen: 'MinhasComprasTab' },
          },
        ],
      });
    }
  }, [navigationRef]);

  const handleIncomingExternalUrl = useCallback(async (url) => {
    if (!url || typeof url !== 'string') return;
    const trimmed = url.trim();
    if (
      !trimmed ||
      /^exp(s)?:\/\//i.test(trimmed) ||
      /^https?:\/\/localhost/i.test(trimmed) ||
      /^https?:\/\/127\.0\.0\.1/i.test(trimmed) ||
      /^https?:\/\/192\.168\./i.test(trimmed) ||
      /^https?:\/\/10\./i.test(trimmed)
    ) {
      return;
    }

    if (!/^(content|file):\/\//i.test(trimmed)) {
      return;
    }

    if (lastHandledUrlRef.current === trimmed) {
      return;
    }
    lastHandledUrlRef.current = trimmed;

    try {
      const parsedResult = await parseBackupArchiveFromUri(trimmed);
      if (!parsedResult.valid) {
        setExternalFeedbackModal({
          type: 'error',
          title: 'Backup Incompatível',
          message:
            parsedResult.error ||
            'Este arquivo não é um backup válido (.json ou .zip) do aplicativo Minha Lista de Compras.',
        });
        return;
      }

      setExternalBackupPending({
        payload: parsedResult.payload,
        summary: parsedResult.summary,
      });
    } catch {
      setExternalFeedbackModal({
        type: 'error',
        title: 'Erro ao Ler Arquivo',
        message:
          'Não foi possível ler o arquivo externo (.json ou .zip). Tente importá-lo pelo menu de Configurações do aplicativo.',
      });
    }
  }, []);

  useEffect(() => {
    Linking.getInitialURL()
      .then((initialUrl) => {
        if (initialUrl) {
          handleIncomingExternalUrl(initialUrl);
        }
      })
      .catch(() => {});

    const subscription = Linking.addEventListener('url', (event) => {
      if (event?.url) {
        lastHandledUrlRef.current = '';
        handleIncomingExternalUrl(event.url);
      }
    });

    return () => {
      subscription?.remove?.();
    };
  }, [handleIncomingExternalUrl]);

  const buildExternalRestoreMessage = () => {
    if (!externalBackupPending?.summary) return '';
    const s = externalBackupPending.summary;
    const datePart = s.exportedAt ? ` de ${formatDateBR(s.exportedAt)}` : '';

    if (s.detectedType === 'photos') {
      return `Arquivo externo identificado: Backup de Apenas Fotos das Etiquetas${datePart} (${
        s.photoCount
      } ${
        s.photoCount === 1 ? 'foto' : 'fotos'
      }). Suas listas atuais serão mantidas intactas. Deseja restaurar agora?`;
    }
    if (s.detectedType === 'lists') {
      return `Arquivo externo identificado: Backup de Apenas Listas de Compras${datePart} (${
        s.listCount
      } ${
        s.listCount === 1 ? 'lista' : 'listas'
      }). Suas listas de lembretes atuais serão mantidas. Deseja importar agora?`;
    }
    if (s.detectedType === 'reminders') {
      return `Arquivo externo identificado: Backup de Apenas Lembretes${datePart} (${
        s.reminderListCount
      } ${
        s.reminderListCount === 1
          ? 'lista de lembretes'
          : 'listas de lembretes'
      } com ${s.reminderItemCount} ${
        s.reminderItemCount === 1 ? 'item' : 'itens'
      }). Suas listas de compras atuais serão mantidas. Deseja importar agora?`;
    }
    const photosPart =
      s.photoCount > 0
        ? ` e ${s.photoCount} ${
            s.photoCount === 1 ? 'foto de etiqueta' : 'fotos de etiquetas'
          }`
        : '';
    return `Arquivo externo identificado: Backup Completo${datePart} contendo ${
      s.listCount
    } ${
      s.listCount === 1 ? 'lista de compras' : 'listas de compras'
    }, ${s.reminderListCount} ${
      s.reminderListCount === 1 ? 'lista de lembretes' : 'listas de lembretes'
    }${photosPart}. Deseja importar agora?`;
  };

  const handleConfirmExternalRestore = async () => {
    if (!externalBackupPending?.payload) return;
    try {
      const restored = await importBackupPayload(externalBackupPending.payload);
      notifyDataRestored();
      setExternalBackupPending(null);

      let msg =
        'Backup completo importado com sucesso! Suas listas de compras e lembretes foram atualizados.';
      if (restored.detectedType === 'photos') {
        msg = `Importação concluída: ${restored.photoCount} ${
          restored.photoCount === 1
            ? 'foto de etiqueta restaurada'
            : 'fotos de etiquetas restauradas'
        }.`;
      } else if (restored.detectedType === 'lists') {
        msg = `Importação concluída: ${restored.listCount} ${
          restored.listCount === 1 ? 'lista de compras' : 'listas de compras'
        } restauradas (lembretes atuais preservados).`;
      } else if (restored.detectedType === 'reminders') {
        msg = `Importação concluída: ${restored.reminderListCount} ${
          restored.reminderListCount === 1
            ? 'lista de lembretes'
            : 'listas de lembretes'
        } restauradas (listas de compras atuais preservadas).`;
      }

      setExternalFeedbackModal({
        type: 'success',
        title: 'Dados importados com sucesso!',
        message: msg,
        navigateHome: true,
      });
    } catch (err) {
      setExternalBackupPending(null);
      setExternalFeedbackModal({
        type: 'error',
        title: 'Falha na Importação',
        message: err?.message || 'Não foi possível restaurar os dados do arquivo.',
      });
    }
  };

  const navTheme = {
    ...(darkMode ? DarkTheme : DefaultTheme),
    colors: {
      ...(darkMode ? DarkTheme.colors : DefaultTheme.colors),
      primary: colors.principal,
      background: colors.background,
      card: colors.card,
      text: colors.textoEscuro,
      border: colors.borderColor,
    },
  };

  const wrapWebViewport = (node) => {
    if (Platform.OS !== 'web') return node;
    const isWideWeb = windowWidth > 500;
    return (
      <View
        style={[
          appStyles.webViewportOuter,
          { backgroundColor: isWideWeb ? colors.surfaceMuted : colors.background },
        ]}
      >
        <View
          style={[
            appStyles.webViewportInner,
            {
              backgroundColor: colors.background,
              borderColor: isWideWeb ? colors.borderColor : 'transparent',
              borderLeftWidth: isWideWeb ? 1 : 0,
              borderRightWidth: isWideWeb ? 1 : 0,
            },
          ]}
        >
          {node}
        </View>
      </View>
    );
  };

  if (!onboardingChecked) {
    return wrapWebViewport(
      <>
        <StatusBar style="light" />
        <View
          style={{
            flex: 1,
            justifyContent: 'center',
            alignItems: 'center',
            backgroundColor: colors.background,
          }}
        >
          <ActivityIndicator size="large" color={colors.principal} />
        </View>
      </>
    );
  }

  if (!onboardingCompleted) {
    return wrapWebViewport(
      <>
        <StatusBar style="light" />
        <OnboardingScreen onComplete={handleCompleteOnboarding} />
      </>
    );
  }

  return wrapWebViewport(
    <>
      <StatusBar style="light" />
      <NavigationContainer
        ref={navigationRef}
        theme={navTheme}
        onReady={syncWebNavState}
        onStateChange={syncWebNavState}
      >
        <Stack.Navigator
          initialRouteName="HomeTabs"
          screenOptions={{
            gestureEnabled: Platform.OS !== 'web',
            cardStyle: { flex: 1, minHeight: 0 },
            headerStyle: {
              backgroundColor: colors.headerBg || colors.primary,
            },
            headerTintColor: colors.headerText || colors.textoPrincipal,
            headerTitleStyle: {
              fontWeight: 'bold',
              fontSize: 19,
            },
            headerRight: () => <HeaderSettingsButton />,
          }}
        >
          <Stack.Screen
            name="HomeTabs"
            component={MainTabs}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="ListaDetalhes"
            component={ListaDetalhesScreen}
            options={{ title: 'Lista de Compras' }}
          />
          <Stack.Screen
            name="LembreteDetalhes"
            component={LembreteDetalhesScreen}
            options={{ title: 'Lista de Lembretes' }}
          />
          <Stack.Screen
            name="Ajuda"
            component={AjudaScreen}
            options={{
              title: 'Ajuda',
              headerRight: () => null,
            }}
          />
          <Stack.Screen
            name="Sobre"
            component={SobreScreen}
            options={{
              title: 'Sobre',
              headerRight: () => null,
            }}
          />
          <Stack.Screen
            name="GaleriaEtiquetas"
            component={GaleriaEtiquetasScreen}
            options={{
              title: 'Galeria de Etiquetas',
              headerRight: () => null,
            }}
          />
          <Stack.Screen
            name="OnboardingReplay"
            options={{
              headerShown: false,
            }}
          >
            {(props) => (
              <OnboardingScreen
                isReplay={true}
                onComplete={() => props.navigation.goBack()}
              />
            )}
          </Stack.Screen>
        </Stack.Navigator>
      </NavigationContainer>
      <SettingsModal
        onOpenHelp={handleOpenHelp}
        onOpenAbout={handleOpenAbout}
        onOpenGallery={handleOpenGallery}
        onReplayOnboarding={handleReplayOnboarding}
        onResetToHome={handleResetToHome}
      />

      <ConfirmModal
        visible={Boolean(externalBackupPending)}
        title="Importar Backup JSON"
        message={buildExternalRestoreMessage()}
        confirmLabel="Importar"
        onCancel={() => setExternalBackupPending(null)}
        onConfirm={handleConfirmExternalRestore}
      />

      <Modal
        animationType="fade"
        transparent={true}
        visible={Boolean(externalFeedbackModal)}
        onRequestClose={() => setExternalFeedbackModal(null)}
      >
        <View style={appStyles.feedbackOverlay}>
          <View
            style={[
              appStyles.feedbackCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.borderColor,
              },
            ]}
          >
            <View
              style={[
                appStyles.feedbackIconCircle,
                {
                  backgroundColor:
                    externalFeedbackModal?.type === 'error'
                      ? colors.dangerSoft
                      : colors.verdeSuave,
                },
              ]}
            >
              <FontAwesome6
                name={
                  externalFeedbackModal?.type === 'error'
                    ? 'circle-exclamation'
                    : 'circle-check'
                }
                size={24}
                color={
                  externalFeedbackModal?.type === 'error'
                    ? colors.logoutRed
                    : colors.principal
                }
              />
            </View>
            <Text
              style={[appStyles.feedbackTitle, { color: colors.textoEscuro }]}
            >
              {externalFeedbackModal?.title}
            </Text>
            <Text style={[appStyles.feedbackMsg, { color: colors.textMuted }]}>
              {externalFeedbackModal?.message}
            </Text>
            <TouchableOpacity
              onPress={() => {
                const shouldGoHome = Boolean(
                  externalFeedbackModal?.navigateHome
                );
                setExternalFeedbackModal(null);
                if (shouldGoHome) {
                  closeSettings();
                  handleResetToHome();
                }
              }}
              style={[
                appStyles.feedbackBtn,
                { backgroundColor: colors.principal },
              ]}
            >
              <Text
                style={[
                  appStyles.feedbackBtnText,
                  { color: colors.textoPrincipal },
                ]}
              >
                Entendi
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

const appStyles = StyleSheet.create({
  webViewportOuter: {
    flex: 1,
    width: '100%',
    height: '100dvh',
    maxHeight: '100dvh',
    minHeight: 0,
    overflow: 'hidden',
    alignItems: 'center',
  },
  webViewportInner: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    height: '100%',
    minHeight: 0,
  },
  feedbackOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    padding: 20,
  },
  feedbackCard: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 20,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
  },
  feedbackIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  feedbackTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  feedbackMsg: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 18,
  },
  feedbackBtn: {
    width: '100%',
    height: 46,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  feedbackBtnText: {
    fontSize: 15,
    fontWeight: 'bold',
  },
});

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    ...FontAwesome6.font,
  });

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const styleId = 'mlc-global-touch-scroll-fix';
    if (document.getElementById(styleId)) return;
    const styleEl = document.createElement('style');
    styleEl.id = styleId;
    styleEl.textContent =
      'html, body, #root { height: 100vh; height: 100dvh; max-height: 100dvh; margin: 0; padding: 0; overflow: hidden; overscroll-behavior-y: none; }';
    document.head.appendChild(styleEl);
  }, []);

  if (!fontsLoaded && !fontError) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <View
          style={{
            flex: 1,
            justifyContent: 'center',
            alignItems: 'center',
            backgroundColor: AppColors.background,
          }}
        >
          <ActivityIndicator size="large" color={AppColors.principal} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <AppSettingsProvider>
          <RootNavigator />
        </AppSettingsProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
