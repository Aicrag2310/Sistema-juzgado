export type ThemeColorId = 'blue' | 'emerald' | 'indigo' | 'crimson' | 'amber' | 'slate';
export type ThemeMode = 'light' | 'dark';

export interface ThemePalette {
  id: ThemeColorId;
  name: string;
  desc: string;
  swatch: string;
  darkSwatch: string;
}

export const THEME_PALETTES: ThemePalette[] = [
  { id: 'blue', name: 'Azul Judicial', desc: 'Clásico e institucional', swatch: '#1d4ed8', darkSwatch: '#172554' },
  { id: 'crimson', name: 'Vino Institucional', desc: 'Elegante estilo gobierno', swatch: '#9f1239', darkSwatch: '#4c0519' },
  { id: 'emerald', name: 'Esmeralda', desc: 'Fresco y descansado', swatch: '#047857', darkSwatch: '#064e3b' },
  { id: 'indigo', name: 'Índigo Ejecutivo', desc: 'Moderno y sobrio', swatch: '#4338ca', darkSwatch: '#312e81' },
  { id: 'amber', name: 'Ámbar Dorado', desc: 'Cálido y distinguido', swatch: '#b45309', darkSwatch: '#78350f' },
  { id: 'slate', name: 'Grafito Pizarra', desc: 'Minimalista neutral', swatch: '#334155', darkSwatch: '#0f172a' },
];

export function applyTheme(color: string, mode: string): void {
  const validColor = THEME_PALETTES.some((p) => p.id === color) ? color : 'blue';
  const validMode = mode === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = validColor;
  document.documentElement.classList.toggle('dark', validMode === 'dark');
  try {
    localStorage.setItem('aicrag_theme_color', validColor);
    localStorage.setItem('aicrag_theme_mode', validMode);
  } catch {
    // ignore
  }
}

export function loadSavedThemeQuick(): { color: ThemeColorId; mode: ThemeMode } {
  try {
    const color = (localStorage.getItem('aicrag_theme_color') || 'blue') as ThemeColorId;
    const mode = (localStorage.getItem('aicrag_theme_mode') || 'light') as ThemeMode;
    applyTheme(color, mode);
    return { color, mode };
  } catch {
    return { color: 'blue', mode: 'light' };
  }
}
