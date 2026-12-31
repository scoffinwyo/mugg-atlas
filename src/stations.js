// Coffee processing stations (washing stations; "factories" in Kenya), which many coffees are named after.
// `exact` positions are mapped in OpenStreetMap (ODbL). Others sit at the town or district that roasters and importers name.
// No `at`: the station is documented, but no source found says where it is, so it is listed and not drawn.
const S = [
  // country, region id, name, [lon, lat] or null, exact?, where, altitude, words a bag may use
  ['Ethiopia', 'yirgacheffe', 'Chelbesa', [38.25, 5.917], 0, 'In Gedeb district', '1,900 to 2,250', 'chelbes+a'],
  ['Ethiopia', 'yirgacheffe', 'Wuri', [38.25, 5.917], 0, 'In Worka Sakaro, Gedeb district', 'About 2,100', 'wuri'],
  ['Ethiopia', 'yirgacheffe', 'Haro Beddame', null, 0, 'In the Yirgacheffe highlands', 'About 2,200', 'haro beddame'],
  ['Ethiopia', 'sidama', 'Alo Bombe', [38.8745, 6.5465], 0, 'In the Bombe area, Bensa district', '2,200 to 2,400', 'alo bombe'],
  ['Ethiopia', 'sidama', 'Bombe', [38.877, 6.56], 1, 'In Bensa district', '1,900 to 2,300', 'bombe'],
  ['Ethiopia', 'sidama', 'Elora', [38.712, 6.529], 0, 'Around Bona and Arbegona', 'About 2,400', 'elora'],
  ['Ethiopia', 'guji', 'Bishan Wate', [38.493, 5.923], 0, 'In Hambela Wamena district', '', 'bishan wate'],
  ['Ethiopia', 'guji', 'Rogicha', null, 0, 'In the Guji mountains', '2,000 to 2,200', 'rogicha'],
  ['Kenya', 'nyeri', 'Gathaithi', [37.016, -0.505], 0, 'In Tetu, south of Nyeri town', '1,700 to 1,800', 'gathaithi'],
  ['Kenya', 'nyeri', 'Mungaria', [37.0186, -0.4926], 0, 'Part of the Aguthi cooperative, Tetu', '', 'mungaria'],
  ['Kenya', 'nyeri', 'Gachatha', [36.945, -0.489], 1, 'West of Nyeri town', '', 'gachatha'],
  ['Kenya', 'kirinyaga', 'Kii', null, 0, 'At the foot of Mount Kenya, part of the Rungeto cooperative', '', '\\bkii\\b'],
  ['Kenya', 'muranga', 'Marumi', [36.962, -0.802], 0, 'In Kigumo', '', 'marumi'],
  ['Kenya', 'embu', 'Kevote', [37.525, -0.444], 1, 'Northwest of Embu town', '', 'kevote'],
  ['Kenya', 'embu', 'Kianjuki', [37.508, -0.449], 1, 'Northwest of Embu town', '', 'kianjuki'],
  ['Kenya', 'kisii', 'Gachuba', [34.866, -0.71], 1, 'East of Kisii town', '', 'gachuba'],
  ['Rwanda', 'gakenke', 'Coko', [29.826, -1.765], 0, 'In Coko sector', '', '\\bcoko\\b'],
  ['Rwanda', 'gakenke', 'Ruli', [29.838, -1.819], 0, 'Main station of the Dukunde Kawa cooperative, whose women’s group is Rambagirakawa', '', '\\bruli\\b|rambagirakawa'],
  ['Rwanda', 'rulindo', 'Tumba', [29.95, -1.708], 0, 'In Tumba sector', '', 'tumba'],
  ['Rwanda', 'huye', 'Simbi', [29.684, -2.511], 1, 'North of Huye town', '', 'simbi'],
  ['Rwanda', 'huye', 'Cyarumbo', [29.669, -2.542], 1, 'Northwest of Huye town', '', 'cyarumbo'],
  ['Rwanda', 'nyamasheke', 'Gasharu', [29.227, -2.31], 1, 'Above Lake Kivu', '', 'gasharu'],
  ['Rwanda', 'nyamasheke', 'Karambi', [29.251, -2.315], 1, 'Above Lake Kivu', '', 'karambi'],
  ['Rwanda', 'nyamasheke', 'Muraho', [29.176, -2.28], 1, 'Above Lake Kivu', '', 'muraho'],
  ['Rwanda', 'nyamasheke', 'Nyungwe High', [29.136, -2.361], 1, 'Near Nyungwe Forest', '', 'nyungwe'],
  ['Burundi', 'kayanza', 'Bumba', null, 0, 'A hill, not a station. Its farmers take their coffee to stations nearby.', 'About 1,700', 'bumba']
];
const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const STATIONS = S.map(([country, region, name, at, exact, where, altitude, re]) => ({ country, region, name, at, exact: !!exact, where, altitude, re: new RegExp(re) }));
/** The station a bag is named after, by its name first and then its Region field. */
export function stationOfBag(b, country) {
  if ((b.origins || []).length !== 1) return null;
  for (const t of [plain(b.name), plain(b.region)]) { const s = t && STATIONS.find((q) => q.country === country && q.re.test(t)); if (s) return s; }
  return null;
}
