// Warm dark palette. The app is dark only. CSS carries the same values as custom properties in styles.css;
// this file holds the ones that drawn pictures (maps, charts, bag and shop pictures) need as hex,
// because their colors are mixed and measured in JavaScript.
export const isDark = () => true;

const DARK = {
  paper: '#24121a', plate: '#311b24', ink: '#fbe9e1', land: '#4d303b', grow: '#5f3d48', rule: '#472a34', ring: '#6b4652', gold: '#f08a63',
  // three warm colors carry the regions: terracotta, ochre, mauve; the two rare regions take lighter or softer cousins
  regions: { 'Latin America': '#e8744f', 'Africa and Arabia': '#f0b65a', 'Asia and Pacific': '#c8879f', Europe: '#e3a990', 'North America': '#d99a5b', Other: '#a08a8c' },
  blend: '#a08a8c', unknown: '#6b4652',
  // process is told apart by lightness in one warm neutral, never by hue: hues belong to the coffee regions
  process: [['Washed', '#fbe9e1'], ['Natural', '#c29da0'], ['Honey', '#8a6670']], other: '#472a34'
};
/** Growing areas, regions and bags on every country and region page. One orange for all countries, because yellow and pink mean acidity and body there. */
export const GROWN_COLOR = '#e8744f';
export const palette = () => DARK;

/** The app no longer follows the phone's light setting; kept so callers need not change. */
export const onSchemeChange = () => {};
