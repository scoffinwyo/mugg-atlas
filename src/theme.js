// Field Journal palette, light (paper) and dark (night paper). CSS carries the same values as custom properties
// in styles.css; this file holds the ones that drawn pictures (maps, charts, bag and shop pictures) need as hex,
// because their colors are mixed and measured in JavaScript.
const query = matchMedia('(prefers-color-scheme: dark)');
export const isDark = () => query.matches;

const LIGHT = {
  paper: '#f4eee3', plate: '#f7f2e9', ink: '#2b241e', land: '#e3d9c7', grow: '#d3c5ad', rule: '#d6cbb9', ring: '#b9ad99', gold: '#8a5a12',
  regions: { 'Latin America': '#3f8a73', 'Africa and Arabia': '#b07a1c', 'Asia and Pacific': '#7a5aa8', Europe: '#3f6fb8', 'North America': '#b5604a', Other: '#7d766d' },
  blend: '#6f7d6c', unknown: '#b9ad99',
  // process is told apart by lightness in one warm neutral, never by hue: hues belong to the coffee regions
  process: [['Washed', '#4a4036'], ['Natural', '#7d6f5f'], ['Honey', '#ab9c86']], other: '#d6cbb9'
};
const DARK = {
  paper: '#1f1a16', plate: '#26201b', ink: '#efe6d6', land: '#3a312a', grow: '#4d4137', rule: '#3d342c', ring: '#5a4e43', gold: '#d9a54a',
  regions: { 'Latin America': '#6fbfa3', 'Africa and Arabia': '#dcaa52', 'Asia and Pacific': '#b394dd', Europe: '#7f9fe6', 'North America': '#e0937f', Other: '#9a948b' },
  blend: '#9aa697', unknown: '#5a4e43',
  process: [['Washed', '#efe6d6'], ['Natural', '#b5a893'], ['Honey', '#857868']], other: '#4f453c'
};
export const palette = () => (isDark() ? DARK : LIGHT);

/** Runs `fn` whenever the phone switches between light and dark. */
export const onSchemeChange = (fn) => query.addEventListener('change', fn);
