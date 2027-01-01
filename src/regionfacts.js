// Typical growing facts for each region in growregions.js, from importer, roaster and coffee-board guides.
// Each region: 'name | altitude in m | note'. An altitude starting with ~ had no published figure found for that exact region.
// Optional extra parts override the country's: 'g:' what is grown, 'v:' varieties, 'p:' process, 'h:' harvest.
import { GROW } from './growregions.js';
const F = {
  'Ethiopia': { g: 'Arabica', v: 'Local landraces, often sold as heirloom', p: 'Washed and natural', h: 'October to January', r: [
    'Yirgacheffe | ~1700-2200 | Small farms in the Gedeo hills, best known for floral washed coffee.', 'Sidama | 1550-2200 | A large highland area. Yirgacheffe was once sold as part of it.',
    'Guji | ~1700-2200 | South of Yirgacheffe. Once sold as Sidamo, now known under its own name.', 'Limu | 1100-1900 | Lower than the southern regions and mostly washed. | p:Mostly washed',
    'Jimma | 1400-2100 | A big producer in the southwest, much of it everyday commercial coffee. | p:Mostly natural', 'Kaffa | ~1500-2000 | Coffee still grows wild in the forests here.',
    'Sheka | ~1500-2100 | Wet highland forest in the southwest, with coffee grown under the trees.', 'Harrar | 1400-2000 | Dry eastern highlands. Cherries are dried whole in the sun. | p:Natural'] },
  'Kenya': { g: 'Arabica', v: 'SL28, SL34, Ruiru 11, Batian', p: 'Washed', h: 'October to December, with a smaller crop from April to July', r: [
    'Nyeri | ~1600-2000 | Between Mount Kenya and the Aberdare Range, on red volcanic soil.', 'Kirinyaga | ~1500-1900 | The southern slopes of Mount Kenya.', 'Murang’a | ~1400-1900 | The eastern foothills of the Aberdare Range.',
    'Kiambu | ~1500-1950 | Close to Nairobi, with large estates as well as small farms.', 'Embu | ~1300-1900 | The southeastern slopes of Mount Kenya.', 'Kisii | ~1500-1900 | Wet highlands near Lake Victoria.', 'Mount Elgon | ~1500-2000 | Volcanic slopes on the border with Uganda.'] },
  'Rwanda': { g: 'Arabica', v: 'Red Bourbon', p: 'Mostly washed', h: 'March to July', r: [
    'Gakenke | ~1600-2100 | Steep hills in the north, farmed in very small plots.', 'Rulindo | ~1600-2100 | High, cool hills north of Kigali.', 'Huye | ~1600-2000 | The southern hills, home of the well-known Maraba cooperative.', 'Nyamasheke | 1500-2000 | Slopes above Lake Kivu.'] },
  'Burundi': { g: 'Arabica', v: 'Red Bourbon, Jackson, Mibirizi', p: 'Mostly washed', h: 'March to July', r: [
    'Kayanza | ~1600-2000 | The best-known region, close to the Rwandan border.', 'Ngozi | ~1550-1900 | Next to Kayanza, with many washing stations.', 'Muyinga | ~1500-1850 | The drier northeast.'] },
  'Tanzania': { g: 'Arabica', v: 'Bourbon, Kent, Typica', p: 'Mostly washed', h: 'July to December', r: [
    'Kilimanjaro | 1050-1900 | The lower slopes of the mountain, often shaded by banana trees.', 'Arusha | 1200-2000 | The slopes of Mount Meru and the Ngorongoro highlands. | h:June to October', 'Mbeya | ~1200-1900 | The Southern Highlands, which grow much of the country’s coffee.', 'Songwe | ~1300-1900 | High ground west of Mbeya, near Zambia.', 'Ruvuma | ~1200-1800 | The Matengo Highlands around Mbinga.',
    'Kagera | 1200-1400 | West of Lake Victoria. Low and warm, so mostly robusta. | g:Mostly robusta | v:Robusta | p:Mostly natural | h:May to October'] },
  'Uganda': { g: 'Arabica', v: 'SL14, SL28, Nyasaland', p: 'Washed and natural', h: 'October to February', r: [
    'Mount Elgon | 1300-2200 | The country’s main arabica area, on an old volcano. | p:Mostly washed', 'Rwenzori | 1200-2200 | Mountain slopes on the Congo border, long known for sun-dried coffee. | p:Mostly natural'] },
  'Democratic Republic of the Congo': { g: 'Arabica', v: 'Bourbon, Blue Mountain', p: 'Mostly washed', r: [
    'North Kivu | 1300-2100 | Volcanic soil beside Virunga National Park.', 'South Kivu | 1500-2100 | Hills and islands on the Congo side of Lake Kivu.'] },
  'Yemen': { g: 'Arabica', v: 'Udaini, Dawairi, Tuffahi, Jaadi', p: 'Natural', h: 'October to January', r: [
    'Haraaz | 1800-2500 | Stone terraces on dry mountains west of Sanaa.', 'Bani Matar | 2000-2500 | Among the highest coffee anywhere, close to Sanaa.', 'Ibb | ~1500-2200 | The greenest and wettest part of the highlands.', 'Dhamar | ~1600-2300 | High valleys south of Sanaa.'] },
  'Colombia': { g: 'Arabica', v: 'Castillo, Colombia, Caturra', p: 'Mostly washed', h: 'Two harvests a year, about six months apart', r: [
    'Huila | 1500-2050 | The upper Magdalena valley, one of the largest producers. | v:Caturra, Castillo, Colombia, Pink Bourbon', 'Nariño | ~1600-2200 | Very high farms near the equator, where warm valley air keeps frost away. | h:May to August', 'Cauca | 1500-2070 | A high plateau around Popayán. | h:March to June', 'Tolima | ~1300-2000 | Remote mountain farms, with Planadas the best-known town.', 'Quindío | ~1200-1900 | Part of the old Coffee Triangle.', 'Caldas | ~1200-1900 | Part of the Coffee Triangle, around Manizales.', 'Antioquia | 1300-1900 | Steep hills south of Medellín.', 'Santander | ~1200-1700 | Lower, warmer and mostly shade-grown. | h:September to December', 'Sierra Nevada | ~900-1600 | A lone coastal mountain range, with many organic farms. | h:October to January'] },
  'Brazil': { g: 'Arabica', v: 'Mundo Novo, Catuaí, Yellow Bourbon', p: 'Natural and pulped natural', h: 'May to September', r: [
    'Sul de Minas | 800-1400 | The largest arabica area in Brazil.', 'Cerrado Mineiro | ~800-1250 | A high, flat plateau with a dry harvest season, often picked by machine.', 'Mogiana | ~800-1200 | Red earth on the São Paulo and Minas border.', 'Matas de Minas | ~600-1200 | Humid hills with small family farms.', 'Espírito Santo | 500-1200 | Arabica in the mountains and robusta, called conilon, in the lowlands. | g:Arabica and robusta | v:Catuaí, Catucaí, Conilon', 'Bahia | 800-1200 | The Chapada Diamantina highlands, cool for the latitude. | p:Pulped natural and natural'] },
  'Costa Rica': { g: 'Arabica', v: 'Caturra, Catuaí, Villa Sarchi', p: 'Washed and honey', h: 'November to March', r: [
    'Tarrazú | 1200-1900 | High valleys south of San José, the country’s best-known coffee.', 'Central Valley | 1000-1600 | Volcanic slopes around the capital, where coffee began here.', 'West Valley | ~1100-1700 | Many small mills, known for honey process coffee.', 'Brunca | ~800-1700 | The far south, highest around Chirripó.'] },
  'Panama': { g: 'Arabica', v: 'Gesha, Caturra, Catuaí', p: 'Washed and natural', h: 'December to March', r: [
    'Boquete | 1200-1900 | The east side of Volcán Barú, where Gesha became famous.', 'Volcán | 1200-1900 | The drier west side of Volcán Barú.'] },
  'Guatemala': { g: 'Arabica', v: 'Bourbon, Caturra, Catuaí, Typica', p: 'Washed', h: 'December to April', r: [
    'Huehuetenango | 1500-2000 | Not volcanic. Warm wind from Mexico keeps frost off its high farms. | h:January to April', 'Antigua | 1300-1700 | A valley between three volcanoes.', 'Chimaltenango | ~1300-2000 | Home of the Acatenango valley, on volcanic slopes.', 'Atitlán | ~1500-1700 | Volcanic slopes above the lake. | h:December to March', 'Cobán | ~1300-1500 | Cool, cloudy and rainy for most of the year. | h:December to March', 'Fraijanes | ~1400-1800 | A high plateau near the capital.', 'Nuevo Oriente | ~1300-1700 | Dry eastern hills, almost all small farms.', 'San Marcos | ~1300-1800 | The warmest and wettest region.'] },
  'Honduras': { g: 'Arabica', v: 'Catuaí, Caturra, Lempira, IHCAFE 90', p: 'Mostly washed', h: 'November to March', r: [
    'Copán | 1000-1600 | The mountainous west, near Guatemala.', 'Santa Bárbara | ~1200-1800 | Steep slopes near Lake Yojoa. | v:Pacas, Parainema, Catuaí', 'Marcala | ~1200-1700 | The first coffee name protected by law in Central America.', 'Comayagua | 1000-1500 | Central highlands with many small farms.', 'El Paraíso | 1000-1400 | The southeast, near Nicaragua. | v:Catuaí, Caturra, Parainema'] },
  'El Salvador': { g: 'Arabica', v: 'Bourbon, Pacas, Pacamara', p: 'Washed, honey and natural', h: 'November to April', r: [
    'Apaneca | ~800-1800 | The largest region, around the Santa Ana volcano.', 'Chalatenango | 1000-1900 | The northern border mountains, known for Pacamara.', 'Chinchontepec | ~800-1500 | The slopes of the San Vicente volcano.', 'Tecapa | ~800-1500 | Volcanic hills in the east.'] },
  'Nicaragua': { g: 'Arabica', v: 'Caturra, Catuaí, Bourbon', p: 'Mostly washed', h: 'December to March', r: [
    'Jinotega | 1190-1700 | The country’s largest producer.', 'Matagalpa | 910-1400 | Shaded farms in misty hills.', 'Nueva Segovia | 1000-1700 | Pine-covered mountains on the Honduran border. | v:Caturra, Catuaí, Maracaturra'] },
  'Mexico': { g: 'Arabica', v: 'Typica, Bourbon, Caturra, Mundo Novo', p: 'Mostly washed', h: 'November to March', r: [
    'Chiapas | 800-1700 | The largest producer, next to Guatemala.', 'Oaxaca | 1200-1700 | Remote mountain farms, many still growing Pluma, a local Typica.', 'Veracruz | 1000-1600 | Where Mexican coffee began, on slopes facing the Gulf.', 'Puebla | ~800-1500 | Misty mountains in the northern Sierra.', 'Guerrero | ~800-1700 | Dry Pacific slopes, often sun-dried. | p:Mostly natural'] },
  'Ecuador': { g: 'Arabica', v: 'Typica, Caturra, Bourbon, Sidra', p: 'Washed and natural', h: 'March to October, most from June to August', r: [
    'Loja | ~1300-2100 | Dry southern highlands, home of many prize-winning lots.', 'Zamora Chinchipe | ~1000-1900 | The humid Amazon side of the Andes.', 'Pichincha | ~1000-2000 | Cloud forest northwest of Quito. | v:Typica Mejorado, Sidra', 'El Oro | ~900-1500 | The old mining hills around Zaruma. | h:May to August'] },
  'Peru': { g: 'Arabica', v: 'Typica, Caturra, Bourbon, Catimor', p: 'Mostly washed', h: 'April to September', r: [
    'Cajamarca | ~1200-2000 | The north, around Jaén and San Ignacio.', 'Amazonas | ~1200-1900 | Cloud forest on the eastern slopes.', 'San Martín | ~900-1500 | Lower and warmer, and one of the biggest producers.', 'Junín | ~1000-1800 | The Chanchamayo valley, a coffee area since the 1800s.', 'Cusco | ~1200-2100 | Remote valleys below Machu Picchu.', 'Puno | 1600-2100 | Steep slopes near Bolivia.'] },
  'Bolivia': { g: 'Arabica', v: 'Typica, Caturra, Catuaí', p: 'Mostly washed', h: 'May to September', r: ['Caranavi | 1200-1900 | The Yungas valleys, which grow almost all of Bolivia’s coffee.'] },
  'Jamaica': { g: 'Arabica', v: 'Typica', p: 'Washed', r: ['Blue Mountains | ~900-1700 | Cool, misty slopes. The name is protected and the coffee is inspected.'] },
  'Hawaii': { g: 'Arabica', v: 'Typica', p: 'Mostly washed', h: 'August to January', r: [
    'Kona | 150-900 | Volcanic slopes with cloud cover most afternoons.', 'Kaʻū | 335-820 | The slopes of Mauna Loa, south of Kona.', 'Maui | ~100-600 | West Maui and the slopes of Haleakalā. | v:Typica, Red Catuaí, Mokka', 'Kauaʻi | ~30-200 | One large, irrigated farm near sea level. | v:Yellow Catuaí, Red Catuaí', 'Molokaʻi | ~200-300 | A small, dry island with little coffee. | v:Red Catuaí'] },
  'Indonesia': { g: 'Arabica', v: 'Ateng, Tim Tim, Typica, S795', p: 'Washed', h: 'May to October', r: [
    'Aceh Gayo | 1100-1700 | Highlands around Lake Tawar. | p:Wet-hulled | h:September to December', 'North Sumatra | ~1100-1500 | Hills around Lake Toba, sold as Lintong or Mandheling. | p:Wet-hulled | h:September to December', 'West Java | ~1200-1700 | Where the Dutch first planted coffee in Indonesia.', 'East Java | 900-1500 | The Ijen plateau, with old government estates.', 'Bali | 1200-1700 | The Kintamani highlands, farmed by village cooperatives. | v:S795, Kartika', 'Toraja | 1200-1800 | Steep mountains in Sulawesi. | p:Wet-hulled', 'Flores | 1200-1800 | Volcanic highlands around Bajawa. | p:Wet-hulled and washed'] },
  'Papua New Guinea': { g: 'Arabica', v: 'Typica, Arusha, Bourbon', p: 'Mostly washed', h: 'April to September', r: [
    'Western Highlands | 1400-2000 | The highest coffee region, with a few large estates.', 'Chimbu | ~1500-1900 | Rugged mountains with small village gardens.', 'Eastern Highlands | 1300-1900 | Small farms around Goroka.'] },
  'India': { g: 'Arabica and robusta', v: 'S795, Sln.9, Cauvery', p: 'Washed and natural', h: 'November to February', r: [
    'Chikmagalur | 700-1200 | Where coffee first came to India, in the Baba Budan hills.', 'Coorg | 750-1100 | Shaded farms with pepper and cardamom.', 'Wayanad | ~700-1000 | Lower and warmer, so nearly all robusta. | g:Mostly robusta | v:Peridenia, S274, CxR | h:December to February', 'Shevaroys | ~1000-1500 | Hills above Salem, around Yercaud. | g:Arabica', 'Araku | 900-1100 | Farmed by tribal cooperatives in the Eastern Ghats. | g:Arabica'] },
  'Vietnam': { g: 'Mostly robusta', v: 'Robusta', p: 'Mostly natural', h: 'October to January', r: [
    'Đắk Lắk | ~400-800 | The center of the world’s largest robusta crop.', 'Đà Lạt | ~1200-1600 | The coolest part of the Central Highlands. | g:Mostly arabica | v:Catimor, Bourbon, Typica | p:Mostly washed', 'Gia Lai | ~500-800 | Red volcanic soil around Pleiku.', 'Sơn La | ~700-1200 | Northern hills with cool winters. | g:Arabica | v:Catimor | p:Mostly washed'] },
  'People\'s Republic of China': { g: 'Arabica', v: 'Mostly Catimor', p: 'Mostly washed', h: 'October to March', r: [
    'Pu’er | ~900-1600 | Famous for tea, and now China’s largest coffee area.', 'Baoshan | 1000-1500 | Warm, dry valley slopes along the Nu River. | v:Catimor, Typica', 'Lincang | ~900-1600 | Hills near the border with Myanmar.'] }
};

// World Coffee Research altitude bands for arabica: the closer to the equator, the higher coffee has to grow to stay cool.
export const bandFloor = (lat) => (Math.abs(lat) <= 5 ? [1000, 1200, 1600] : Math.abs(lat) <= 15 ? [700, 900, 1300] : [400, 700, 1000]);
/** What the height and latitude allow, in words. */
function canGrow(lat, lo, hi, grown) {
  const [low, medium, high] = bandFloor(lat), mid = (lo + hi) / 2;
  if (mid < low) return Math.abs(lat) > 15 ? 'Arabica, although this is lower than it usually grows. The distance from the equator helps keep it cool.' : 'Robusta, which likes the warmth. Too low and warm for most arabica.';
  if (mid < medium) return 'Robusta, and tougher arabica that can stand heat and leaf rust, such as Catimor.';
  if (mid < high) return `Most kinds of arabica.${/robusta/i.test(grown) || (lo < 900 && Math.abs(lat) <= 15) ? ' Robusta suits the lowest farms.' : ''}`;
  return 'Arabica prized for flavor, such as Gesha, Bourbon and SL28. Too cool for robusta.';
}

/** country -> Map(region id -> { lo, hi, about, note, grown, varieties, process, harvest, can }) */
export const FACTS = Object.fromEntries(Object.entries(F).map(([country, c]) => [country, new Map(c.r.map((line) => {
  const [name, alt, note, ...more] = line.split(' | '), r = GROW[country].regions.find((q) => q.name === name);
  const o = Object.fromEntries(more.map((m) => [m[0], m.slice(2)])), [lo, hi] = alt.replace('~', '').split('-').map(Number);
  return [r.id, { lo, hi, about: alt[0] === '~', note, grown: o.g || c.g, varieties: o.v || c.v, process: o.p || c.p, harvest: o.h || c.h || null, can: canGrow(r.at[1], lo, hi, o.g || c.g) }];
}))]));
export const ALT_TOP = 2600; // every altitude bar uses the same scale, so countries can be compared too
