import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import {
  THEME_IDS,
  getThemeById,
  normalizeThemeId,
} from '../theme/themes';
import {
  RETENTION_DAY_OPTIONS,
  DEFAULT_RETENTION_DAYS,
} from '../services/tagPhotoStorage';
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  runTagPhotoRetentionCleanup,
} from '../storage/shoppingStorage';
import {
  getSyncState,
  subscribeSyncStatus,
  initializeSync,
} from '../services/syncService';

const defaultTheme = getThemeById(THEME_IDS.MATERIAL_YOU);

const AppSettingsContext = createContext({
  themeId: THEME_IDS.MATERIAL_YOU,
  theme: defaultTheme,
  darkMode: false,
  cameraCaptureMode: 'partial',
  cameraSource: 'native',
  cameraSoundEnabled: true,
  saveTagPhotos: true,
  tagCloudConsent: null,
  autoDeleteTagPhotos: false,
  tagPhotoRetentionDays: DEFAULT_RETENTION_DAYS,
  simplifiedItemForm: true,
  colors: defaultTheme.colors,
  shape: defaultTheme.shape,
  cardShadow: defaultTheme.cardShadow || null,
  typography: defaultTheme.typography || null,
  isMaterialYouTheme: true,
  isGoogleMapsTheme: true,
  radiusCard: defaultTheme.shape.radiusCard,
  radiusButton: defaultTheme.shape.radiusButton,
  radiusInput: defaultTheme.shape.radiusInput,
  borderWidth: defaultTheme.shape.borderWidth,
  isSettingsVisible: false,
  isSyncModalVisible: false,
  dataVersion: 0,
  syncState: getSyncState(),
  setThemeId: async () => {},
  updatePhotoSettings: async () => {},
  setTagCloudConsent: async () => {},
  toggleDarkMode: async () => {},
  setCameraSource: async () => {},
  setSimplifiedItemForm: async () => {},
  notifyDataRestored: () => {},
  openSettings: () => {},
  closeSettings: () => {},
  openSyncModal: () => {},
  closeSyncModal: () => {},
});

export function AppSettingsProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [isSettingsVisible, setIsSettingsVisible] = useState(false);
  const [isSyncModalVisible, setIsSyncModalVisible] = useState(false);
  const [dataVersion, setDataVersion] = useState(0);
  const [syncState, setSyncState] = useState(() => getSyncState());

  useEffect(() => {
    const unsubSync = subscribeSyncStatus(setSyncState);
    initializeSync({
      onRemoteDataApplied: () => {
        setDataVersion((v) => v + 1);
      },
    }).catch(() => {});
    return () => {
      unsubSync();
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    loadSettings().then(async (loadedSettings) => {
      if (!mounted || !loadedSettings) return;
      const safeThemeId = normalizeThemeId(loadedSettings.themeId);
      const safeTheme = getThemeById(safeThemeId);
      const { migratedFromLegacyTheme, ...cleanSettings } = loadedSettings;

      setSettings({
        ...cleanSettings,
        themeId: safeThemeId,
        darkMode: safeTheme.isDark,
      });

      if (migratedFromLegacyTheme) {
        saveSettings({
          themeId: safeThemeId,
          darkMode: safeTheme.isDark,
        }).catch(() => {});
      }

      if (cleanSettings.autoDeleteTagPhotos) {
        try {
          const removed = await runTagPhotoRetentionCleanup(
            cleanSettings.tagPhotoRetentionDays
          );
          if (mounted && removed > 0) {
            setDataVersion((v) => v + 1);
          }
        } catch {
          // ignore cleanup errors on boot
        }
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const setThemeId = useCallback(async (nextThemeId) => {
    const safeId = normalizeThemeId(nextThemeId);
    const nextTheme = getThemeById(safeId);
    setSettings((prev) => ({
      ...prev,
      themeId: safeId,
      darkMode: nextTheme.isDark,
    }));
    await saveSettings({ themeId: safeId, darkMode: nextTheme.isDark });
  }, []);

  const updatePhotoSettings = useCallback(async (partial) => {
    const patch = {};
    if (partial?.cameraSoundEnabled !== undefined) {
      patch.cameraSoundEnabled = Boolean(partial.cameraSoundEnabled);
    }
    if (partial?.saveTagPhotos !== undefined) {
      patch.saveTagPhotos = Boolean(partial.saveTagPhotos);
    }
    if (partial?.tagCloudConsent !== undefined) {
      const nextConsent =
        partial.tagCloudConsent === 'accepted' ||
        partial.tagCloudConsent === 'declined'
          ? partial.tagCloudConsent
          : null;
      patch.tagCloudConsent = nextConsent;
      if (nextConsent === 'accepted') {
        patch.saveTagPhotos = true;
      } else if (nextConsent === 'declined') {
        patch.saveTagPhotos = false;
        patch.autoDeleteTagPhotos = false;
      }
    }
    if (partial?.autoDeleteTagPhotos !== undefined) {
      patch.autoDeleteTagPhotos = Boolean(partial.autoDeleteTagPhotos);
    }
    if (partial?.tagPhotoRetentionDays !== undefined) {
      const n = Number(partial.tagPhotoRetentionDays);
      patch.tagPhotoRetentionDays = RETENTION_DAY_OPTIONS.includes(n)
        ? n
        : DEFAULT_RETENTION_DAYS;
    }

    let mergedNext = null;
    setSettings((prev) => {
      mergedNext = { ...prev, ...patch };
      return mergedNext;
    });
    const saved = await saveSettings(patch);
    const effective = saved || mergedNext || DEFAULT_SETTINGS;

    if (effective.autoDeleteTagPhotos) {
      try {
        const removed = await runTagPhotoRetentionCleanup(
          effective.tagPhotoRetentionDays
        );
        if (removed > 0) {
          setDataVersion((v) => v + 1);
        }
      } catch {
        // ignore cleanup errors
      }
    }
  }, []);

  const setTagCloudConsent = useCallback(
    async (consentValue) => {
      const normalized =
        consentValue === 'accepted' || consentValue === 'declined'
          ? consentValue
          : null;
      await updatePhotoSettings({ tagCloudConsent: normalized });
    },
    [updatePhotoSettings]
  );

  const toggleDarkMode = useCallback(
    async (nextVal) => {
      const goDark =
        typeof nextVal === 'boolean' ? nextVal : !settings.darkMode;
      const nextThemeId = goDark
        ? THEME_IDS.MATERIAL_YOU_DARK
        : THEME_IDS.MATERIAL_YOU;
      await setThemeId(nextThemeId);
    },
    [settings.darkMode, setThemeId]
  );

  const setCameraSource = useCallback(async (source) => {
    const cameraSource = source === 'inapp' ? 'inapp' : 'native';
    setSettings((prev) => ({ ...prev, cameraSource }));
    await saveSettings({ cameraSource });
  }, []);

  const setSimplifiedItemForm = useCallback(async (nextValue) => {
    const simplifiedItemForm = Boolean(nextValue);
    setSettings((prev) => ({ ...prev, simplifiedItemForm }));
    await saveSettings({ simplifiedItemForm });
  }, []);

  const notifyDataRestored = useCallback((restoredSettings) => {
    if (restoredSettings && typeof restoredSettings === 'object') {
      const safeThemeId = normalizeThemeId(restoredSettings.themeId);
      const safeTheme = getThemeById(safeThemeId);
      setSettings((prev) => ({
        ...prev,
        ...restoredSettings,
        themeId: safeThemeId,
        darkMode: safeTheme.isDark,
      }));
    }
    setDataVersion((v) => v + 1);
  }, []);

  const openSettings = useCallback(() => setIsSettingsVisible(true), []);
  const closeSettings = useCallback(() => setIsSettingsVisible(false), []);
  const openSyncModal = useCallback(() => setIsSyncModalVisible(true), []);
  const closeSyncModal = useCallback(() => setIsSyncModalVisible(false), []);

  const activeTheme = useMemo(
    () => getThemeById(settings.themeId),
    [settings.themeId]
  );

  return (
    <AppSettingsContext.Provider
      value={{
        themeId: activeTheme.id,
        theme: activeTheme,
        darkMode: activeTheme.isDark,
        cameraCaptureMode: 'partial',
        cameraSource: settings.cameraSource || 'native',
        cameraSoundEnabled:
          settings.cameraSoundEnabled !== undefined
            ? Boolean(settings.cameraSoundEnabled)
            : true,
        saveTagPhotos:
          settings.saveTagPhotos !== undefined
            ? Boolean(settings.saveTagPhotos)
            : true,
        tagCloudConsent:
          settings.tagCloudConsent === 'accepted' ||
          settings.tagCloudConsent === 'declined'
            ? settings.tagCloudConsent
            : null,
        autoDeleteTagPhotos: Boolean(settings.autoDeleteTagPhotos),
        tagPhotoRetentionDays:
          settings.tagPhotoRetentionDays || DEFAULT_RETENTION_DAYS,
        simplifiedItemForm:
          settings.simplifiedItemForm !== undefined
            ? Boolean(settings.simplifiedItemForm)
            : true,
        colors: activeTheme.colors,
        shape: activeTheme.shape,
        cardShadow: activeTheme.cardShadow || null,
        typography: activeTheme.typography || null,
        isMaterialYouTheme:
          activeTheme.id === THEME_IDS.MATERIAL_YOU ||
          activeTheme.id === THEME_IDS.MATERIAL_YOU_DARK,
        isGoogleMapsTheme:
          activeTheme.id === THEME_IDS.MATERIAL_YOU ||
          activeTheme.id === THEME_IDS.MATERIAL_YOU_DARK,
        radiusCard: activeTheme.shape.radiusCard,
        radiusButton: activeTheme.shape.radiusButton,
        radiusInput: activeTheme.shape.radiusInput,
        borderWidth: activeTheme.shape.borderWidth,
        isSettingsVisible,
        isSyncModalVisible,
        dataVersion,
        syncState,
        setThemeId,
        updatePhotoSettings,
        setTagCloudConsent,
        toggleDarkMode,
        setCameraSource,
        setSimplifiedItemForm,
        notifyDataRestored,
        openSettings,
        closeSettings,
        openSyncModal,
        closeSyncModal,
      }}
    >
      {children}
    </AppSettingsContext.Provider>
  );
}

export function useAppSettings() {
  return useContext(AppSettingsContext);
}
