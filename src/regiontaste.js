// How coffee from each region usually tastes, from importer, roaster, coffee-board and reviewer guides, in our own words.
// Each region: 'flavors | brightness | body', each scale 1 (soft, light) to 3 (bright, full), 0 when guides do not say.
// A line that starts with ~ is what guides say about the whole country, because nothing dependable was found for that region.
const T = {
  'Ethiopia': { yirgacheffe: 'jasmine, citrus, berry | 3 | 2', sidama: 'florals, citrus, berry | 3 | 3', guji: 'florals, berry, grapefruit | 3 | 2', limu: 'sweet spice, balanced | 1 | 2', jimma: 'fruit, light citrus | 0 | 2', kaffa: 'blackberry, lime, honey | 2 | 2', sheka: '~florals, citrus, berry | 3 | 2', harrar: 'blueberry, red wine, chocolate | 2 | 3' },
  'Kenya': { nyeri: 'blackcurrant, citrus, juicy | 3 | 3', kirinyaga: 'blackcurrant, cranberry, florals | 3 | 3', muranga: 'berry, citrus, florals | 2 | 2', kiambu: 'tropical fruit, juicy | 3 | 3', embu: 'dark berry, brown sugar, honey | 2 | 3', kisii: 'blackcurrant, tropical fruit | 2 | 2', 'mount-elgon': 'blackcurrant, honey, caramel | 2 | 2' },
  'Rwanda': { gakenke: 'orange, honey, flowers | 3 | 2', rulindo: 'blackcurrant, lime, black tea | 3 | 2', huye: 'tangerine, caramel, almond | 2 | 2', nyamasheke: 'tea rose, cherry, cocoa | 2 | 2' },
  'Burundi': { kayanza: 'citrus, sweet | 3 | 2', ngozi: '~citrus, blueberry, sugar cane | 3 | 3', muyinga: '~citrus, blueberry, sugar cane | 3 | 3' },
  'Tanzania': { kilimanjaro: 'sweet, winey | 3 | 2', arusha: 'sweet, winey | 3 | 2', mbeya: 'florals, citrus, chocolate | 2 | 2', songwe: 'florals, citrus, chocolate | 2 | 2', ruvuma: 'sweet, a little smoky | 0 | 3', kagera: 'earth, nuts, grain | 1 | 3' },
  'Uganda': { 'mount-elgon': 'red wine, fruit, chocolate | 2 | 3', rwenzori: 'berry, red fruit, chocolate | 2 | 3' },
  'Democratic Republic of the Congo': { 'north-kivu': 'lemon, blackberry, chocolate | 3 | 2', 'south-kivu': 'strawberry, apple, honey | 2 | 3' },
  'Yemen': { haraaz: 'chocolate, caramel, spice | 2 | 3', 'bani-matar': 'red wine, chocolate, apricot | 2 | 3', ibb: 'citrus, brown sugar, nuts | 2 | 2', dhamar: '~dried fruit, chocolate, spice | 2 | 3' },
  'Colombia': { huila: 'fruit, caramel sweetness | 3 | 2', narino: 'citrus, florals, fruit | 3 | 2', cauca: 'caramel, florals, citrus | 2 | 2', tolima: 'citrus, sweet | 2 | 2', quindio: 'florals, sweet, balanced | 2 | 2', caldas: 'fruit, herbs, balanced | 2 | 2', antioquia: 'balanced, mild, sweet | 2 | 2', santander: 'dark chocolate, nuts | 1 | 3', 'sierra-nevada': 'chocolate, sweet, soft | 1 | 3' },
  'Brazil': { 'sul-de-minas': 'chocolate, caramel, nuts | 1 | 3', 'cerrado-mineiro': 'nuts, chocolate, stone fruit | 2 | 3', mogiana: 'caramel, mild fruit, sweet | 1 | 3', 'matas-de-minas': 'sweet, balanced | 2 | 2', 'espirito-santo': 'tropical fruit, caramel, honey | 2 | 2', bahia: 'molasses, citrus, florals | 2 | 2' },
  'Costa Rica': { tarrazu: 'crisp, aromatic, citrus | 3 | 3', 'central-valley': 'chocolate, fruit, honey | 2 | 2', 'west-valley': 'peach, orange, vanilla | 3 | 2', brunca: 'chocolate, lime, sweet | 2 | 2' },
  'Panama': { boquete: 'florals, citrus, chocolate | 3 | 2', volcan: 'florals, fruit, cocoa | 2 | 2' },
  'Guatemala': { antigua: 'fragrant, sweet, lively | 3 | 2', huehuetenango: 'winey, fruit, lively | 3 | 3', atitlan: 'citrus, aromatic | 3 | 3', coban: 'fresh fruit, balanced | 2 | 2', fraijanes: 'lively, aromatic | 3 | 2', 'nuevo-oriente': 'chocolate, balanced | 2 | 3', 'san-marcos': 'florals, lively | 3 | 2', chimaltenango: 'fragrant, balanced, lively | 3 | 2' },
  'Honduras': { copan: 'chocolate, caramel, citrus | 2 | 3', 'santa-barbara': 'chocolate, balanced | 2 | 2', marcala: 'chocolate, nuts, stone fruit | 3 | 2', comayagua: 'citrus, sweet, creamy | 2 | 2', 'el-paraiso': 'green apple, peach, jasmine | 3 | 2' },
  'El Salvador': { apaneca: 'aromatic, chocolate, fruit | 3 | 3', chalatenango: 'florals, tropical fruit | 3 | 2', chinchontepec: '~chocolate, honey, citrus | 2 | 2', tecapa: 'chocolate, syrupy | 1 | 3' },
  'Nicaragua': { jinotega: 'citrus, florals, peach | 2 | 2', matagalpa: 'chocolate, creamy | 1 | 3', 'nueva-segovia': 'dark chocolate, dried fruit, spice | 2 | 2' },
  'Mexico': { chiapas: 'chocolate, nuts | 3 | 1', oaxaca: 'caramel, light citrus | 1 | 1', veracruz: 'nuts, chocolate | 3 | 1', puebla: 'vanilla, citrus, cocoa | 1 | 2', guerrero: '~chocolate, nuts, light citrus | 2 | 1' },
  'Ecuador': { loja: 'citrus, florals, chocolate | 2 | 2', 'zamora-chinchipe': 'pear, lime, caramel | 2 | 2', pichincha: 'red apple, caramel, florals | 3 | 2', 'el-oro': '~citrus, florals, caramel | 2 | 2' },
  'Peru': { cajamarca: 'vanilla, nuts, citrus | 3 | 2', amazonas: 'caramel, berry, orange | 2 | 2', 'san-martin': 'chocolate, nuts, caramel | 1 | 2', junin: 'nuts, chocolate, mild | 1 | 2', cusco: 'chocolate, caramel, fruit | 3 | 2', puno: 'florals, red berry, citrus | 3 | 2' },
  'Bolivia': { caranavi: 'milk chocolate, caramel, fruit | 2 | 2' },
  'Jamaica': { 'blue-mountains': 'florals, sweet, mild | 1 | 2' },
  'Hawaii': { kona: 'almond, cocoa, nectarine | 2 | 2', kau: 'blackberry, florals | 3 | 2', maui: 'apple, sweet, syrupy | 1 | 2', kauai: 'light florals, smooth | 1 | 2', molokai: 'spice, tobacco | 1 | 3' },
  'Indonesia': { 'aceh-gayo': 'chocolate, spice, florals | 1 | 3', 'north-sumatra': 'dark chocolate, herbs, earth | 1 | 3', 'west-java': '~chocolate, spice, herbs | 1 | 3', 'east-java': 'nuts, chocolate | 2 | 3', bali: 'citrus, chocolate, walnut | 2 | 2', toraja: 'dark chocolate, warm spice | 1 | 3', flores: 'milk chocolate, florals, wood | 1 | 3' },
  'Papua New Guinea': { 'western-highlands': 'raisin, guava, sweet | 2 | 2', chimbu: 'red currant, nuts, chocolate | 2 | 2', 'eastern-highlands': 'fruit, sweet, balanced | 2 | 2' },
  'India': { chikmagalur: 'nuts, cocoa, stone fruit | 1 | 3', coorg: 'spice, nuts, balanced | 1 | 2', wayanad: 'malt, chocolate | 1 | 3', shevaroys: '~chocolate, nuts, mild spice | 1 | 2', araku: 'chocolate, clean | 3 | 2' },
  'Vietnam': { 'dak-lak': 'dark chocolate, nuts, earth | 1 | 3', 'da-lat': 'toffee, chocolate, mild citrus | 2 | 2', 'gia-lai': '~dark chocolate, nuts, earth | 1 | 3', 'son-la': '~chocolate, toffee, mild citrus | 2 | 2' },
  'People\'s Republic of China': { puer: 'plum, caramel | 2 | 2', baoshan: 'florals, nuts | 2 | 2', lincang: 'complex, smooth | 3 | 2' }
};
export const BRIGHT = ['', 'Soft', 'Balanced', 'Bright'], BODY = ['', 'Light', 'Medium', 'Full'];
/** { flavors: ['Jasmine', …], bright, body, wide }. `wide` means the notes describe the whole country. */
export function tasteOf(country, id) {
  const t = T[country]?.[id];
  if (!t) return null;
  const [words, bright, body] = t.replace(/^~/, '').split(' | ');
  return { flavors: words.split(', ').map((w) => w.replace(/^\w|\b\w(?=\w{3})/g, (c) => c.toUpperCase())), bright: +bright, body: +body, wide: t[0] === '~' };
}
