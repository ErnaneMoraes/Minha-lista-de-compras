export const THEME_IDS = {
  MATERIAL_YOU: 'materialYou',
  MATERIAL_YOU_DARK: 'materialYouDark',
  MATRIX_NEON: 'matrixNeon',
};

const SHARP_TECH_SHAPE = {
  radiusCard: 4,
  radiusButton: 4,
  radiusInput: 3,
  borderWidth: 1.5,
};

const MATERIAL_YOU_SHAPE = {
  radiusCard: 18,
  radiusButton: 24,
  radiusInput: 24,
  borderWidth: 1,
};

const DEFAULT_TYPOGRAPHY = {
  headingWeight: 'bold',
  buttonWeight: 'bold',
  letterSpacing: 0,
  priceFontVariant: ['tabular-nums'],
};

const MATERIAL_YOU_TYPOGRAPHY = {
  headingWeight: '600',
  buttonWeight: '600',
  letterSpacing: 0.2,
  priceFontVariant: ['tabular-nums'],
};

const MATERIAL_YOU_SHADOW = {
  shadowColor: '#202124',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.08,
  shadowRadius: 8,
  elevation: 3,
};

const MATERIAL_YOU_DARK_SHADOW = {
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: 0.35,
  shadowRadius: 10,
  elevation: 4,
};

function buildTheme({
  id,
  name,
  subtitle,
  isDark,
  statusBarStyle = 'light',
  previewBg,
  previewPrimary,
  shape,
  palette,
  cardShadow = null,
  typography = DEFAULT_TYPOGRAPHY,
}) {
  const colors = {
    ...palette,
    surface: palette.card,
    primaryText: palette.textoPrincipal,
    text: palette.textoEscuro,
    textSecondary: palette.textMuted,
    border: palette.borderColor,
    danger: palette.logoutRed,
    badgeBg: palette.verdeSuave,
    badgeText: palette.badgeText || palette.principal,
    headerBg: palette.headerBg || palette.primary,
    headerText: palette.headerText || palette.textoPrincipal,
    statusBarStyle,
  };

  return {
    id,
    name,
    subtitle,
    isDark,
    statusBarStyle,
    previewBg,
    previewPrimary,
    shape,
    cardShadow,
    typography,
    colors,
  };
}

export const THEMES = {
  [THEME_IDS.MATERIAL_YOU]: buildTheme({
    id: THEME_IDS.MATERIAL_YOU,
    name: 'Material You',
    subtitle: 'Claro minimalista com superfícies flutuantes',
    isDark: false,
    previewBg: '#F1F3F4',
    previewPrimary: '#1A73E8',
    shape: MATERIAL_YOU_SHAPE,
    cardShadow: MATERIAL_YOU_SHADOW,
    typography: MATERIAL_YOU_TYPOGRAPHY,
    palette: {
      principal: '#1A73E8',
      primary: '#1A73E8',
      headerBg: '#1A73E8',
      headerText: '#FFFFFF',
      verdePrincipal: '#1E8E3E',
      verdeSuave: '#E8F0FE',
      badgeText: '#1A73E8',
      success: '#1E8E3E',
      accent: '#1A73E8',
      accentSoft: '#E8F0FE',
      warning: '#F9AB00',
      warningSoft: '#FEF7E0',
      warningText: '#B06000',
      background: '#F1F3F4',
      card: '#FFFFFF',
      surfaceMuted: '#F8F9FA',
      textoPrincipal: '#FFFFFF',
      textoClaro: '#F8F9FA',
      textoEscuro: '#202124',
      darkText: '#202124',
      textMuted: '#5F6368',
      inputBackground: '#FFFFFF',
      borderColor: '#DADCE0',
      dividerColor: '#E8EAED',
      disabledBackground: '#DADCE0',
      logoutRed: '#D93025',
      dangerSoft: '#FCE8E6',
      dangerText: '#A50E0E',
      budgetWarningBg: '#FEF7E0',
      budgetWarningBorder: '#FBBC04',
      budgetWarningText: '#B06000',
      budgetDangerBg: '#FCE8E6',
      budgetDangerBorder: '#EA4335',
      budgetDangerText: '#A50E0E',
    },
  }),

  [THEME_IDS.MATERIAL_YOU_DARK]: buildTheme({
    id: THEME_IDS.MATERIAL_YOU_DARK,
    name: 'Material You Escuro',
    subtitle: 'Modo escuro tonal com destaque azul suave',
    isDark: true,
    previewBg: '#111318',
    previewPrimary: '#A8C7FA',
    shape: MATERIAL_YOU_SHAPE,
    cardShadow: MATERIAL_YOU_DARK_SHADOW,
    typography: MATERIAL_YOU_TYPOGRAPHY,
    palette: {
      principal: '#A8C7FA',
      primary: '#1D2026',
      headerBg: '#1D2026',
      headerText: '#E2E2E9',
      verdePrincipal: '#81C995',
      verdeSuave: '#1F314D',
      badgeText: '#A8C7FA',
      success: '#81C995',
      accent: '#A8C7FA',
      accentSoft: '#1F314D',
      warning: '#FDD663',
      warningSoft: '#3B2F12',
      warningText: '#FCE8B2',
      background: '#111318',
      card: '#1D2026',
      surfaceMuted: '#252A33',
      textoPrincipal: '#062E6F',
      textoClaro: '#E2E2E9',
      textoEscuro: '#E2E2E9',
      darkText: '#E2E2E9',
      textMuted: '#9AA0A6',
      inputBackground: '#181B22',
      borderColor: '#323741',
      dividerColor: '#2B303A',
      disabledBackground: '#323741',
      logoutRed: '#F28B82',
      dangerSoft: '#3E1F21',
      dangerText: '#F6AEA9',
      budgetWarningBg: '#3B2F12',
      budgetWarningBorder: '#FDD663',
      budgetWarningText: '#FCE8B2',
      budgetDangerBg: '#3E1F21',
      budgetDangerBorder: '#F28B82',
      budgetDangerText: '#F6AEA9',
    },
  }),

  [THEME_IDS.MATRIX_NEON]: buildTheme({
    id: THEME_IDS.MATRIX_NEON,
    name: 'Matrix Neon',
    subtitle: 'Alto contraste escuro verde fósforo e linhas retas',
    isDark: true,
    previewBg: '#050A06',
    previewPrimary: '#00FF41',
    shape: SHARP_TECH_SHAPE,
    palette: {
      principal: '#00C853',
      primary: '#0B3D1A',
      headerBg: '#0B3D1A',
      headerText: '#FFFFFF',
      verdePrincipal: '#00E676',
      verdeSuave: '#0D2E16',
      badgeText: '#00FF41',
      success: '#00FF41',
      accent: '#00FF41',
      accentSoft: '#0D2E16',
      warning: '#FACC15',
      warningSoft: '#332C08',
      warningText: '#FEF08A',
      background: '#050A06',
      card: '#0B170E',
      surfaceMuted: '#112416',
      textoPrincipal: '#FFFFFF',
      textoClaro: '#E6FFE9',
      textoEscuro: '#E6FFE9',
      darkText: '#E6FFE9',
      textMuted: '#7DB88B',
      inputBackground: '#0E1F13',
      borderColor: '#1E592C',
      disabledBackground: '#1C3622',
      logoutRed: '#FF5252',
      dangerSoft: '#3A1115',
      dangerText: '#FF8A80',
      budgetWarningBg: '#332C08',
      budgetWarningBorder: '#FACC15',
      budgetWarningText: '#FEF08A',
      budgetDangerBg: '#3A1115',
      budgetDangerBorder: '#FF5252',
      budgetDangerText: '#FF8A80',
    },
  }),
};

export const THEME_LIST = [
  THEMES[THEME_IDS.MATERIAL_YOU],
  THEMES[THEME_IDS.MATERIAL_YOU_DARK],
  THEMES[THEME_IDS.MATRIX_NEON],
];

const LEGACY_THEME_ID_MAP = {
  google_maps: THEME_IDS.MATERIAL_YOU,
  material_you: THEME_IDS.MATERIAL_YOU,
  material_you_dark: THEME_IDS.MATERIAL_YOU_DARK,
  neon_matrix: THEME_IDS.MATRIX_NEON,
};

export function normalizeThemeId(themeId) {
  if (!themeId || typeof themeId !== 'string') {
    return THEME_IDS.MATERIAL_YOU;
  }
  const mapped = LEGACY_THEME_ID_MAP[themeId] || themeId;
  return Object.prototype.hasOwnProperty.call(THEMES, mapped)
    ? mapped
    : THEME_IDS.MATERIAL_YOU;
}

export function isValidThemeId(themeId) {
  return Boolean(
    themeId &&
      typeof themeId === 'string' &&
      (Object.prototype.hasOwnProperty.call(THEMES, themeId) ||
        Object.prototype.hasOwnProperty.call(LEGACY_THEME_ID_MAP, themeId))
  );
}

export function getThemeById(themeId) {
  const normalized = normalizeThemeId(themeId);
  return THEMES[normalized] || THEMES[THEME_IDS.MATERIAL_YOU];
}
