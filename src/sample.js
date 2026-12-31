// Sample bags for testing. Every one has sample:true so they can be removed without touching real entries.
import { putBag, putShop, uid } from './db.js';
import { regionOf, regionColor } from './charts.js';

// Sample photos use the same region colors as the charts and maps: a single origin in its region, a blend in the blend color.
const colorFor = (origins) => regionColor(origins.length > 1 ? 'Blend' : origins.length ? regionOf(origins[0]) : 'Unknown');
const mixHex = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * t + parseInt(b.slice(i, i + 2), 16) * (1 - t)).toString(16).padStart(2, '0')).join('');

const SAMPLES = [
  ['Onyx', 'Southern Weather', ['Colombia'], 'Washed', 'Medium-light', ['Chocolate', 'Caramel'], 4, '2026-03-02'],
  ['Onyx', 'Ethiopia Guji', ['Ethiopia'], 'Natural', 'Light', ['Blueberry', 'Floral'], 5, '2026-04-11'],
  ['Counter Culture', 'Hologram', ['Guatemala', 'Brazil'], 'Washed', 'Medium', ['Nutty', 'Brown sugar'], 3, '2026-04-28'],
  ['Passenger', 'Kenya Kiambu', ['Kenya'], 'Washed', 'Light', ['Berry', 'Citrus'], 5, '2026-06-05'],
  ['Heart', 'Costa Rica Tarrazu', ['Costa Rica'], 'Honey', 'Medium-light', ['Honey', 'Stone fruit'], 4, '2026-08'],
  ['Sey', 'Rwanda Gakenke', ['Rwanda'], 'Washed', 'Light', ['Tea-like', 'Citrus'], 4, '2025'],
  ['Kona Joe', 'Kona Estate', ['United States (Hawaii)'], 'Washed', 'Medium', ['Brown sugar', 'Nutty'], 4, '2026-09-14'],
  ['Sumatra Co', 'Mandheling', ['Indonesia'], 'Wet-hulled', 'Medium-dark', ['Earthy', 'Tobacco'], 3, '2026-10'],
  ['Qima', 'Yemen Haraaz', ['Yemen'], 'Natural', 'Medium-light', ['Winey', 'Spice'], 5, '2026-11-02'],
  ['Old Favorite', 'House Blend', ['Brazil'], 'Natural', 'Dark', ['Smoky', 'Chocolate'], 2, null]
];

function fakeBag(label, color) {
  const c = document.createElement('canvas'); c.width = 600; c.height = 800;
  const g = c.getContext('2d');
  g.fillStyle = mixHex(color, '#f4efe6', 0.4); g.fillRect(0, 0, 600, 800);
  g.fillStyle = mixHex(color, '#241810', 0.62); g.beginPath(); g.roundRect(70, 110, 460, 600, 36); g.fill();
  g.fillStyle = '#f4efe6'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center';
  g.fillText('SAMPLE', 300, 380); g.font = '32px sans-serif'; g.fillText(label.slice(0, 22), 300, 440);
  return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.8));
}

export async function addSamples() {
  let i = 0;
  for (const [roaster, name, origins, process, , flavors, rating, date] of SAMPLES) {
    const color = colorFor(origins); i++;
    await putBag({
      id: uid(), sample: true, created: Date.now() + i, roaster, name, origins, region: '', process, flavors, rating,
      buyAgain: rating >= 4, date: date ? { value: date, precision: date.length === 4 ? 'year' : date.length === 7 ? 'month' : 'day' } : { value: null, precision: 'unknown' },
      boughtAt: '', notes: '', 
      photos: { front: await fakeBag(name, color), back: i % 3 === 0 ? await fakeBag('back', color) : undefined }
    });
  }
  return SAMPLES.length;
}

const SHOPS = [
  ['Sample Coffee Bar', 'Portland', 'United States of America', 45.52, -122.68, 5, 'Cortado'],
  ['Sample Roasting Co', 'Portland', 'United States of America', 45.51, -122.65, 4, 'Espresso'],
  ['Sample Espresso', 'New York', 'United States of America', 40.72, -74.0, 4, 'Cortado'],
  ['Sample Café', 'Mexico City', 'Mexico', 19.43, -99.13, 4, 'Flat white'],
  ['Sample Tostadores', 'Bogotá', 'Colombia', 4.65, -74.06, 5, 'Pour over'],
  ['Sample Kaffee', 'Berlin', 'Germany', 52.52, 13.4, 3, 'Cappuccino'],
  ['Sample Torrefazione', 'Rome', 'Italy', 41.9, 12.5, 5, 'Espresso'],
  ['Sample Kissaten', 'Tokyo', 'Japan', 35.68, 139.69, 5, 'Pour over'],
  ['Sample Flat White', 'Melbourne', 'Australia', -37.81, 144.96, 4, 'Flat white'],
  ['Sample Buna', 'Addis Ababa', 'Ethiopia', 9.03, 38.74, 5, 'Other']
];

export async function addSampleShops() {
  let i = 0;
  for (const [name, city, country, lat, lon, rating, order] of SHOPS) {
    await putShop({ id: uid(), sample: true, created: Date.now() + i, name, city, country, address: '', lat, lon, locSource: 'city', rating, order, orderOther: order === 'Other' ? 'Buna' : '', date: { value: '2026-0' + (1 + (i % 9)) + '-10', precision: 'day' }, notes: '', photo: await fakeBag(name.replace('Sample ', ''), regionColor(regionOf(country))) }); i++;
  }
  return SHOPS.length;
}
