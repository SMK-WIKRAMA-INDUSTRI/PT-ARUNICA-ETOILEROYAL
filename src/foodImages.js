// Shared culinary image resolver across hero, 3D table, carte, concierge, cart and admin.
// Admins can override with a custom imageUrl per product; seeded menu items map to
// dish-accurate culinary photography rather than arbitrary modulo cycling.
const DISH_PHOTOS = {
  'wagyu-ribeye': 'photo-1546833999-b9f581a1996d',
  'royal-tomahawk': 'photo-1544025162-d76694265947',
  'classic-filet': 'photo-1600891964599-f61ba0e24092',
  'black-truffle-tenderloin': 'photo-1558030006-450675393462',
  'royal-berry-sparkle': 'photo-1514362545857-3bc16c4c7d1b',
  'golden-passion': 'photo-1513558161293-cdaf765ed2fd',
  'emerald-matcha-latte': 'photo-1515823064-d6e0c04616a7',
  'lemon-royale': 'photo-1513558161293-cdaf765ed2fd',
  'midnight-chocolate-fondant': 'photo-1624353365286-3f8d62daad51',
  'parisian-creme-brulee': 'photo-1470324161839-ce2bb6fa6bc3',
  'raspberry-pistachio-royale': 'photo-1551024506-0bccd828d307',
  'golden-mille-feuille': 'photo-1509440159596-0249088772ff',
  'the-royal-experience': 'photo-1414235077428-338989a2e8c0'
};

const TYPE_FALLBACKS = {
  wagyu: 'photo-1546833999-b9f581a1996d',
  tomahawk: 'photo-1544025162-d76694265947',
  filet: 'photo-1600891964599-f61ba0e24092',
  truffle: 'photo-1558030006-450675393462',
  berry_drink: 'photo-1514362545857-3bc16c4c7d1b',
  drink: 'photo-1513558161293-cdaf765ed2fd',
  fondant: 'photo-1624353365286-3f8d62daad51',
  brulee: 'photo-1470324161839-ce2bb6fa6bc3',
  pistachio: 'photo-1551024506-0bccd828d307',
  dessert: 'photo-1509440159596-0249088772ff',
  royal_experience: 'photo-1414235077428-338989a2e8c0'
};

const FALLBACK_IDS = [
  'photo-1546833999-b9f581a1996d',
  'photo-1544025162-d76694265947',
  'photo-1600891964599-f61ba0e24092',
  'photo-1558030006-450675393462',
  'photo-1514362545857-3bc16c4c7d1b',
  'photo-1551024506-0bccd828d307'
];

const photo = (id, width = 700) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=84`;

export function imageFallbackUrl(width = 700) {
  return photo(FALLBACK_IDS[1], width);
}

export function imageFor(dish, index = 0, width = 700) {
  const custom = dish?.imageUrl || dish?.image_url;
  if (custom && /^(https?:|data:|\/)/i.test(custom)) return custom;

  const id = String(dish?.id || '');
  if (id && DISH_PHOTOS[id]) return photo(DISH_PHOTOS[id], width);

  const type = String(dish?.dishType || dish?.dish_type || '');
  if (type && TYPE_FALLBACKS[type]) return photo(TYPE_FALLBACKS[type], width);

  const imageIndex = Math.abs(Number(index) || 0) % FALLBACK_IDS.length;
  return photo(FALLBACK_IDS[imageIndex], width);
}
