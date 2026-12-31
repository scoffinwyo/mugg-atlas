// Named coffee-growing regions, by Natural Earth country name. Each: [name, longitude, latitude, extra words a bag may use for it].
// Points mark the general area, not a farm. `capital` is drawn as a star.
const R = {
  'Ethiopia': { capital: ['Addis Ababa', 38.75, 9.02], regions: [['Yirgacheffe', 38.2, 6.16, 'yirga ?chef|irgachef|gedeo|chelbesa|kochere|haro beddame|wuri|worka|gedeb\\b'], ['Sidama', 38.75, 6.5, 'sidamo|bensa|bombe|arbegona|bona'], ['Guji', 38.95, 5.8, 'buku|bishan wate|rogicha|uraga|hambela|shakiso|sayisa'], ['Limu', 36.95, 8.1, 'limmu'], ['Jimma', 36.75, 7.65, 'djimmah|gomma|agaro'], ['Kaffa', 36.2, 7.25, 'kefa|bonga'], ['Sheka', 35.4, 7.5, 'masha'], ['Harrar', 41.6, 9.25, 'harar|hararghe']] },
  'Kenya': { capital: ['Nairobi', 36.82, -1.29], regions: [['Nyeri', 36.95, -0.45, 'othaya|gathaithi|tetu|mathira'], ['Kirinyaga', 37.3, -0.5, 'kii|rungeto'], ['Murang’a', 37.05, -0.75, 'muranga|marumi'], ['Kiambu', 36.8, -1.05, 'thika|ruiru'], ['Embu', 37.5, -0.45, ''], ['Kisii', 34.78, -0.68, 'nyamira'], ['Mount Elgon', 34.7, 0.85, 'bungoma']] },
  'Rwanda': { capital: ['Kigali', 30.06, -1.95], regions: [['Gakenke', 29.78, -1.69, 'coko|rambagirakawa|ruli\\b'], ['Rulindo', 29.99, -1.73, 'tumba'], ['Huye', 29.7, -2.52, 'maraba|butare'], ['Nyamasheke', 29.17, -2.35, 'kivu|gitesi|karongi']] },
  'Burundi': { capital: ['Gitega', 29.93, -3.43], regions: [['Kayanza', 29.63, -2.92, 'bumba'], ['Ngozi', 29.83, -2.91, ''], ['Muyinga', 30.34, -2.85, '']] },
  'Tanzania': { capital: ['Dodoma', 35.74, -6.17], regions: [['Kilimanjaro', 37.35, -3.25, 'moshi'], ['Arusha', 36.75, -3.3, 'ngorongoro|karatu|oldeani'], ['Mbeya', 33.45, -8.95, ''], ['Songwe', 32.9, -9.1, 'mbozi'], ['Ruvuma', 34.98, -10.9, 'mbinga'], ['Kagera', 31.4, -1.6, 'bukoba|karagwe']] },
  'Uganda': { capital: ['Kampala', 32.58, 0.32], regions: [['Mount Elgon', 34.35, 1.1, 'bugisu|mbale|sipi'], ['Rwenzori', 30.05, 0.4, 'kasese']] },
  'Democratic Republic of the Congo': { capital: ['Kinshasa', 15.31, -4.32], regions: [['North Kivu', 29.25, -0.1, 'virunga|butembo|kivu nord'], ['South Kivu', 28.8, -2.2, 'idjwi|kalehe|bukavu|kivu']] },
  'Yemen': { capital: ['Sanaa', 44.21, 15.35], regions: [['Haraaz', 43.72, 15.1, 'haraz|manakhah'], ['Bani Matar', 43.95, 15.25, 'mattari|bani mattar'], ['Ibb', 44.18, 13.97, ''], ['Dhamar', 44.15, 14.6, 'anis']] },
  'Colombia': { capital: ['Bogotá', -74.07, 4.71], regions: [['Huila', -75.9, 1.95, 'pitalito|tarqui|san agust|acevedo|garzon|garzón'], ['Nariño', -77.3, 1.35, 'narino|buesaco'], ['Cauca', -76.65, 2.5, 'popay|inz[aá]'], ['Tolima', -75.5, 3.75, 'planadas|chaparral|ibagu'], ['Quindío', -75.68, 4.5, 'quindio|armenia'], ['Caldas', -75.55, 5.05, 'manizales|risaralda'], ['Antioquia', -75.85, 5.95, 'jard[ií]n|medell'], ['Santander', -73.15, 6.75, 'bucaramanga'], ['Sierra Nevada', -73.95, 11.05, 'santa marta|magdalena']] },
  'Brazil': { capital: ['Brasília', -47.88, -15.79], regions: [['Sul de Minas', -45.5, -21.6, 'south minas|carmo'], ['Cerrado Mineiro', -46.95, -18.95, 'cerrado|patroc'], ['Mogiana', -47.3, -20.6, 'franca'], ['Matas de Minas', -42.0, -20.3, 'capara'], ['Espírito Santo', -41.0, -20.35, 'espirito santo'], ['Bahia', -41.35, -13.3, 'chapada|diamantina|piat']] },
  'Costa Rica': { capital: ['San José', -84.08, 9.93], regions: [['Tarrazú', -84.02, 9.65, 'tarrazu|dota|los santos'], ['Central Valley', -84.05, 10.05, 'valle central|heredia'], ['West Valley', -84.45, 10.12, 'naranjo|occidental|lourdes'], ['Brunca', -83.6, 9.2, 'perez zeled|pérez zeled|chirrip']] },
  'Panama': { capital: ['Panama City', -79.52, 8.98], regions: [['Boquete', -82.43, 8.78, ''], ['Volcán', -82.64, 8.78, 'volcan|tierras altas']] },
  'Guatemala': { capital: ['Guatemala City', -90.51, 14.63], regions: [['Huehuetenango', -91.6, 15.45, 'huehue'], ['Antigua', -90.73, 14.52, ''], ['Chimaltenango', -90.93, 14.6, 'acatenango'], ['Atitlán', -91.2, 14.62, 'atitlan'], ['Cobán', -90.37, 15.47, 'coban|verapaz'], ['Fraijanes', -90.44, 14.46, ''], ['Nuevo Oriente', -89.6, 14.75, 'chiquimula|zacapa'], ['San Marcos', -91.85, 14.95, '']] },
  'Honduras': { capital: ['Tegucigalpa', -87.2, 14.08], regions: [['Copán', -88.8, 14.75, 'copan'], ['Santa Bárbara', -88.2, 14.85, 'santa barbara'], ['Marcala', -88.03, 14.17, 'la paz'], ['Comayagua', -87.85, 14.6, 'siguatepeque'], ['El Paraíso', -86.55, 13.95, 'el paraiso']] },
  'El Salvador': { capital: ['San Salvador', -89.19, 13.69], regions: [['Apaneca', -89.75, 13.85, 'santa ana|ilamatepec|ahuachap'], ['Chalatenango', -89.12, 14.3, 'la palma|alotepec'], ['Chinchontepec', -88.84, 13.6, 'san vicente'], ['Tecapa', -88.5, 13.5, 'usulut|chinameca']] },
  'Nicaragua': { capital: ['Managua', -86.25, 12.13], regions: [['Jinotega', -85.95, 13.12, ''], ['Matagalpa', -85.85, 12.95, ''], ['Nueva Segovia', -86.25, 13.7, 'dipilto|ocotal|mozonte']] },
  'Mexico': { capital: ['Mexico City', -99.13, 19.43], regions: [['Chiapas', -92.4, 15.7, 'soconusco|jaltenango'], ['Oaxaca', -96.5, 16.2, 'pluma'], ['Veracruz', -96.95, 19.4, 'coatepec|huatusco|xalapa'], ['Puebla', -97.5, 20.05, 'cuetzalan'], ['Guerrero', -100.35, 17.35, 'atoyac']] },
  'Ecuador': { capital: ['Quito', -78.47, -0.18], regions: [['Loja', -79.3, -4.0, 'saraguro|vilcabamba'], ['Zamora Chinchipe', -78.95, -4.4, 'zamora'], ['Pichincha', -78.75, 0.1, 'nanegal'], ['El Oro', -79.6, -3.7, 'zaruma']] },
  'Peru': { capital: ['Lima', -77.04, -12.05], regions: [['Cajamarca', -78.85, -5.4, 'ja[eé]n|san ignacio'], ['Amazonas', -78.1, -6.1, ''], ['San Martín', -77.0, -6.05, 'moyobamba|san martin'], ['Junín', -75.0, -11.1, 'junin|chanchamayo|satipo'], ['Cusco', -72.7, -12.8, 'quillabamba|cuzco'], ['Puno', -69.35, -14.1, 'sandia|tunki']] },
  'Bolivia': { capital: ['Sucre', -65.26, -19.05], regions: [['Caranavi', -67.55, -15.85, 'yungas']] },
  'Jamaica': { capital: ['Kingston', -76.79, 17.98], regions: [['Blue Mountains', -76.6, 18.07, 'blue mountain']] },
  'Hawaii': { capital: null, regions: [['Kona', -155.9, 19.5, ''], ['Kaʻū', -155.5, 19.2, 'ka[‘\'ʻ]?[uū]\\b|pahala'], ['Maui', -156.65, 20.88, ''], ['Kauaʻi', -159.55, 21.93, 'kauai'], ['Molokaʻi', -157.02, 21.17, 'molokai']] },
  'Indonesia': { capital: ['Jakarta', 106.85, -6.2], regions: [['Aceh Gayo', 96.85, 4.6, 'gayo|aceh|takengon'], ['North Sumatra', 98.8, 2.35, 'mandheling|lintong|toba|sumatra'], ['West Java', 107.6, -7.15, 'java|preanger'], ['East Java', 114.2, -8.02, 'ijen'], ['Bali', 115.3, -8.27, 'kintamani'], ['Toraja', 119.85, -3.0, 'sulawesi'], ['Flores', 120.95, -8.75, 'bajawa|manggarai']] },
  'Papua New Guinea': { capital: ['Port Moresby', 147.18, -9.44], regions: [['Western Highlands', 144.35, -5.85, 'hagen|waghi'], ['Chimbu', 144.95, -6.0, 'simbu'], ['Eastern Highlands', 145.5, -6.15, 'goroka|kainantu|arokara']] },
  'India': { capital: ['New Delhi', 77.21, 28.61], regions: [['Chikmagalur', 75.7, 13.35, 'chikkamagaluru|baba budan'], ['Coorg', 75.75, 12.4, 'kodagu'], ['Wayanad', 76.1, 11.7, ''], ['Shevaroys', 78.2, 11.8, 'yercaud'], ['Araku', 82.87, 18.3, '']] },
  'Vietnam': { capital: ['Hanoi', 105.85, 21.03], regions: [['Đắk Lắk', 108.05, 12.75, 'dak lak|buon ma'], ['Đà Lạt', 108.4, 11.9, 'da lat|dalat|lam dong|cau dat'], ['Gia Lai', 108.0, 13.95, 'pleiku'], ['Sơn La', 103.95, 21.3, 'son la']] },
  'People\'s Republic of China': { capital: ['Beijing', 116.4, 39.9], regions: [['Pu’er', 100.95, 22.8, 'puer|pu\'er|simao|yunnan'], ['Baoshan', 98.9, 24.95, 'lujiangba'], ['Lincang', 100.05, 23.85, '']] }
};

const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘ʻ']/g, "'").toLowerCase();
const slug = (s) => plain(s).replace(/đ/g, 'd').replace(/'/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const words = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Country name (Natural Earth) -> { slug, capital, regions: [{ id, name, at, re }] } */
export const GROW = Object.fromEntries(Object.entries(R).map(([country, { capital, regions }]) => [country, {
  country, slug: slug(country), capital: capital && { name: capital[0], at: [capital[1], capital[2]] },
  regions: regions.map(([name, lon, lat, extra]) => ({ id: slug(name), name, at: [lon, lat], re: new RegExp(`(^|[^a-z])(${[words(plain(name)), words(plain(name).replace(/'/g, '')), ...(extra ? [plain(extra)] : [])].join('|')})`) }))
}]));

export const MAP_ASPECT = 0.86; // height of a country map against its width
/** The part of a country its zoomed map shows, [west, south, east, north]: all its growing regions with room around them for names. */
export function growExtent(g, focus = null) {
  if (focus) { // one region up close, kept inside the country's own map so the relief still covers it
    const [w, s, e, n] = growExtent(g), k = Math.min(1, Math.max(0.3, 1.1 / (e - w))), hw = ((e - w) * k) / 2, hh = ((n - s) * k) / 2;
    const xs = focus.map((p) => p[0]), ys = focus.map((p) => p[1]), mid = (v) => (Math.min(...v) + Math.max(...v)) / 2;
    const cx = Math.max(w + hw, Math.min(e - hw, mid(xs))), cy = Math.max(s + hh, Math.min(n - hh, mid(ys)));
    return [cx - hw, cy - hh, cx + hw, cy + hh];
  }
  const xs = g.regions.map((r) => r.at[0]), ys = g.regions.map((r) => r.at[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  let w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
  w = Math.max(w * 1.5, w + 1, 2.4); h = Math.max(h * 1.35, h + 0.8, 2);
  if (h / w < MAP_ASPECT) h = w * MAP_ASPECT; else w = h / MAP_ASPECT;
  return [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2].map((v) => +v.toFixed(3));
}

/** One region with its neighbors around it: about twice as close as the whole country, at most four times, and never past the country's own frame. */
export function nearExtent(g, at, whole) {
  const [w, s, e, n] = whole, W = e - w, grow = growExtent(g), wide = Math.min(W, Math.max(2.2, W / 4, Math.min(W / 2, (grow[2] - grow[0]) * 1.5))), hw = wide / 2, hh = Math.min(n - s, wide * MAP_ASPECT) / 2;
  const cx = Math.max(w + hw, Math.min(e - hw, at[0])), cy = Math.max(s + hh, Math.min(n - hh, at[1]));
  return [cx - hw, cy - hh, cx + hw, cy + hh];
}

/** The growing region a bag comes from inside one country: its Region field first, then its name. Null when neither names one, or for a blend. */
export function regionOfBag(b, country) {
  const g = GROW[country];
  if (!g || (b.origins || []).length !== 1) return null;
  for (const text of [b.region, b.name]) { const t = plain(text); const r = t && g.regions.find((q) => q.re.test(t)); if (r) return r; }
  return null;
}
