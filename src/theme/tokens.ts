// Final v2 tokens, ported literally from artifacts/app-redesign-final-v2/index.html (:root + .dk)
export const light = {
  canvas: '#fbf7f2', ink: '#1d1730', violet: '#6f52ed', guava: '#e83e63', lilac: '#d8ccff', blush: '#ffc2cf',
  muted: '#6b6158', ink3: '#8c8177', line: '#e3dace', white: '#ffffff', surface: '#ffffff', fill: '#f6f1ea', fill2: '#efe8df',
  vsoft: '#f4f1ff', vtext: '#5b3fd6', vstrong: '#5b3fd6', gsoft: '#fff1f3', gink: '#c4294f', ok: '#12704b', oksoft: '#e9f7f0', star: '#ffb547',
  tabBg: 'rgba(251,247,242,.92)', tabText: '#6b6158', dark: false,
};
export const dark: typeof light = {
  ...light, canvas: '#14111d', ink: '#f5f2fa', muted: '#bdb4aa', ink3: '#8f857b', line: '#332d40', surface: '#1f1b2b', fill: '#2a2538', fill2: '#342e44',
  vsoft: 'rgba(111,82,237,.22)', vtext: '#b4a4ff', gsoft: 'rgba(232,62,99,.16)', gink: '#ff8aa3', oksoft: 'rgba(18,112,75,.25)', ok: '#7fd8a4',
  tabBg: 'rgba(20,17,29,.9)', dark: true,
};
export type Theme = typeof light;
export const ctaShadow = { shadowColor: '#5b3fd6', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.6, shadowRadius: 12, elevation: 8 };
export const cardShadow = { shadowColor: '#1d1730', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 3 };
export const photoShadow = { shadowColor: '#1d1730', shadowOffset: { width: 0, height: 16 }, shadowOpacity: 0.5, shadowRadius: 16, elevation: 10 };
export const aura = ['#e6deff', '#ffe0e7'] as const;
export const ringColors = ['#6f52ed', '#a98fff', '#ffa8bb', '#ffd2a1', '#6f52ed'] as const;
export const font = { r: 'PlusJakartaSans_400Regular', m: 'PlusJakartaSans_500Medium', s: 'PlusJakartaSans_600SemiBold', b: 'PlusJakartaSans_700Bold', x: 'PlusJakartaSans_800ExtraBold' };
