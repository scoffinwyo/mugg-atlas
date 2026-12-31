// Places with their own page: what grows there, how high, and photos to swipe through. Every photo is openly licensed and credited.
// A bag links to a page when it comes from that one country and its region or name mentions the place.
import relief from './place-photos/ethiopia-relief.webp';
import picking from './place-photos/picking.webp';
import drying from './place-photos/drying.webp';
import roasting from './place-photos/roasting.webp';
import ceremony from './place-photos/ceremony.webp';

const commons = (f) => `https://commons.wikimedia.org/wiki/File:${f}`;
const BY_SA_4 = ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'], BY_SA_2 = ['CC BY-SA 2.0', 'https://creativecommons.org/licenses/by-sa/2.0/'];

export const PLACES = [{
  id: 'yirgacheffe', name: 'Yirgacheffe', within: 'Gedeo Zone, Ethiopia', country: 'Ethiopia', match: /yirga\s?ch|irgach|gedeo/i,
  at: [38.2, 6.16], capital: { name: 'Addis Ababa', at: [38.75, 9.02] }, extent: [32.5, 3, 48.5, 15.2], relief: { src: relief, bounds: [32.5, 3, 48.5, 15.2] },
  mapLabel: 'Relief map of Ethiopia. Yirgacheffe is in the southern highlands.',
  // UNESCO World Heritage list, no. 1641; harvest from importers' sheets; coffee heights are the middle 80% of the growing areas on the map
  about: 'Gedeo families grow coffee in the shade of tall native trees, beside enset, a banana-like plant that is their main food. UNESCO made this landscape a World Heritage Site in 2023.',
  facts: [['Town Altitude', 'About 1,900 masl'], ['Coffee Altitude', 'Mostly 1,500 to 2,350 masl across Ethiopia'], ['Harvest', 'October to January']],
  photosTitle: 'From Tree to Cup',
  photos: [
    { src: picking, pos: '50% 30%', title: 'Picking', text: 'Ripe cherries are picked by hand, then sorted to pull out any that are under-ripe.', where: 'Ethiopia', by: 'USAID Africa Bureau', license: ['public domain'],
      page: commons('Female_coffee_farmer_in_Ethiopia_(5762538117).jpg'), alt: 'A woman sorting ripe red coffee cherries in a large woven basket' },
    { src: drying, title: 'Drying', text: 'Whole cherries dry in the sun and are turned by hand. This is how a natural coffee is made.', where: 'Near Hawassa, north of Yirgacheffe', by: 'Niels Van Iperen', license: BY_SA_4,
      page: commons('Coffee_berry_sorting_process,_near_Hawassa.jpg'), alt: 'Hands turning coffee cherries that are drying on a raised bed' },
    { src: roasting, title: 'Roasting', text: 'At home, green beans are roasted in a pan over charcoal just before they are brewed.', where: 'Ethiopia', by: 'Rod Waddington', license: BY_SA_2,
      page: commons('Coffee_Bean_Roasting,_Ethiopia_(11815309196).jpg'), alt: 'Green coffee beans roasting in a pan over charcoal' },
    { src: ceremony, pos: '70% 50%', title: 'Coffee Ceremony', text: 'Coffee is brewed in a clay pot called a jebena and poured into small cups for guests.', where: 'Northeast of Addis Ababa', by: 'Jean Rebiffé', license: BY_SA_4,
      page: commons('Bunna3_-_Coffee_ceremony.jpg'), alt: 'A woman in a white dress brewing coffee in a clay pot, with small cups set out' }
  ]
}];

/** The page for the place a bag comes from, if there is one. Blends have no single place. */
export const placeOf = (b) => (b.origins?.length === 1 ? PLACES.find((p) => p.country === b.origins[0] && p.match.test(`${b.region || ''} ${b.name || ''}`)) || null : null);
