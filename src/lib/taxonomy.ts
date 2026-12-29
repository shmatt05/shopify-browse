import type { Department, Size, SizeGroup } from './types';

/**
 * Rules that turn free-text store labels into a small, stable vocabulary.
 * Everything here matches on words, never on a list of today's brands, because
 * the catalog changes daily.
 */

/** Order matters: the first rule that matches wins. */
const CATEGORY_RULES: [string, RegExp][] = [
  ['Swim', /swim|bikini|tankini|cover[- ]?ups?\b|boardshort/i],
  ['Sleep & intimates', /pajama|pyjama|sleep(wear|shirt)|nightgown|\brobes?\b|\bbras?\b|bralette|underwear|lingerie|boxer|\bthong/i],
  ['Hoodies & sweats', /sweatshirt|hoodie|sweatpant|tracksuit/i],
  ['Sweaters', /sweater|cardigan|pullover|knit(s|wear)?\b|turtleneck/i],
  ['Beauty & home', /beauty|skincare|fragrance|perfume|makeup|serum|candle|bedding|\brugs?\b|decor|kitchen|towel|\bmugs?\b/i],
  ['Shoes', /shoe|boot(s|ie|ies)?\b|sneaker|sandal|\bflats?\b|\bheels?\b|slipper|loafer|\bmules?\b|\bpumps?\b|footwear|flip[- ]?flop|\bclogs?\b|\bslides?\b/i],
  ['Bags', /\bbags?\b|handbag|\btotes?\b|wallet|clutch|backpack|purse|crossbody|luggage|duffel/i],
  ['Accessories', /\bhats?\b|beanie|\bcaps?\b|\bbelts?\b|scarf|scarves|glove|mitten|\bsocks?\b|sunglass|eyewear|jewel|earring|necklace|bracelet|\brings?\b|watch|accessor|helmet|\bties?\b/i],
  ['Coats & jackets', /coat|jacket|outerwear|parka|puffer|poncho|\bcapes?\b|blazer|ski suit|\bvests?\b|anorak|trench/i],
  ['Tops', /\btops?\b|shirt|\btees?\b|blouse|polo|\bcamis?\b|\btanks?\b|bodysuit|bustier|corset|jersey|tunic|henley/i],
  ['Dresses & jumpsuits', /dress|jumpsuit|romper|\bgowns?\b|playsuit|clothing sets?/i],
  ['Skirts & shorts', /skirt|\bshorts?\b|skort/i],
  ['Pants & jeans', /pants?\b|jean|legging|trouser|jogger|denim|bottoms?\b|chino/i],
];

/** Fixed display order for categories. */
export const CATEGORY_ORDER = [
  'Dresses & jumpsuits', 'Tops', 'Sweaters', 'Hoodies & sweats', 'Coats & jackets', 'Pants & jeans',
  'Skirts & shorts', 'Swim', 'Shoes', 'Bags', 'Accessories', 'Sleep & intimates', 'Beauty & home', 'Other',
];

/** Finds the category for a product type, falling back to words in its name. */
export function categoryOf(type: string, name: string): string {
  for (const text of [type, name]) {
    const hit = text && CATEGORY_RULES.find(([, re]) => re.test(text));
    if (hit) return hit[0];
  }
  return 'Other';
}

const DEPARTMENT_RULES: [Department, RegExp][] = [
  ['Kids', /\b(kids?|girls?|boys?|bab(y|ies)|toddlers?|newborns?|infants?|children'?s?)\b/i],
  ['Unisex', /\bunisex\b/i],
  ['Women', /\b(wom[ae]n'?s?|ladies|female)\b/i],
  ['Men', /\b(m[ae]n'?s?|male)\b/i],
];

/** Finds a department in a piece of text. */
export function departmentIn(text: string): Department | null {
  return DEPARTMENT_RULES.find(([, re]) => re.test(text))?.[0] ?? null;
}

export const COLOR_SWATCHES: Record<string, string> = {
  Black: '#17181a', White: '#ffffff', Grey: '#9a9ca1', Beige: '#dcc9a6', Brown: '#6e4630', Red: '#c22a2f',
  Pink: '#f19bb8', Orange: '#ee7d32', Yellow: '#f3cf45', Green: '#4c7a4e', Blue: '#3566b8', Purple: '#7d569f',
  Metallic: 'linear-gradient(135deg,#d9b45b,#f3e6bd 45%,#b7bac0)',
  Print: 'conic-gradient(#e2574c,#f3cf45,#4c7a4e,#3566b8,#f19bb8,#e2574c)',
  Other: 'repeating-linear-gradient(45deg,#fff 0 4px,#d5d6da 4px 6px)',
};
export const COLOR_ORDER = Object.keys(COLOR_SWATCHES);

const COLOR_WORDS: Record<string, string> = {
  Black: 'black|noir|onyx|jet|ebony|caviar',
  White: 'white|ivory|cream|creme|vanilla|snow|ecru|eggshell|pearl|bone|milk|egret|chalk|coconut|oat|natural',
  Grey: 'grey|gray|charcoal|cement|graphite|slate|ash|iron|smoke|smokey|iceland|stone|concrete|steel|pewter|anthracite|mist',
  Beige: 'beige|sand|tan|camel|khaki|taupe|almond|nude|buff|wheat|biscuit|latte|champagne|desert|fawn|linen|mushroom|oatmeal|birch',
  Brown: 'brown|espresso|chocolate|mocha|cocoa|coffee|chestnut|walnut|whiskey|cognac|tobacco|mahogany|hazelnut|caramel|terracotta|toffee|sable|cappuccino|cohiba|oak',
  Red: 'red|burgundy|bordeaux|maroon|wine|cherry|cherries|crimson|scarlet|ruby|merlot|cranberry|brick|oxblood|garnet',
  Pink: 'pink|blush|rose|fuchsia|magenta|raspberry|salmon|bubblegum|peony|flamingo|mauve',
  Orange: 'orange|tangerine|coral|peach|apricot|rust|melon|papaya|persimmon|clementine|copper|pumpkin',
  Yellow: 'yellow|lemon|mustard|butter|honey|marigold|canary|sunflower|saffron',
  Green: 'green|olive|army|sage|mint|emerald|forest|lime|moss|avocado|avo|pistachio|jade|hunter|matcha|fern|pine|eucalyptus|verde|seafoam|military',
  Blue: 'blue|navy|denim|sky|cobalt|teal|aqua|turquoise|indigo|sapphire|azure|royal|midnight|chambray|ocean|marine|cerulean|periwinkle|stonewash|(?:dark|medium|light) wash',
  Purple: 'purple|lavender|lilac|violet|plum|orchid|grape|eggplant|aubergine|amethyst|berry|mulberry',
  Metallic: 'gold|silver|metallic|bronze|platinum|chrome',
  Print: 'floral|fleur|flower|print|stripe|stripes|striped|plaid|check|checked|camo|camouflage|bandana|abstract|wildflower|bouquet|garden|leopard|zebra|cheetah|snake|python|animal|paisley|gingham|houndstooth|toile|tie[- ]?dye|dot|dots|polka|multi|multicolor|rainbow|pattern|geo|jacquard|daisy|tropical|colorblock',
};
const WORD_TO_FAMILY = Object.entries(COLOR_WORDS).map(([family, words]) => ({ family, re: new RegExp(`\\b(${words})\\b`, 'i') }));

/** Maps a store's color name to up to two color families, plus Print. */
export function colorFamilies(color: string): string[] {
  const text = color.trim();
  if (!text) return [];
  const found = WORD_TO_FAMILY
    .map(({ family, re }) => ({ family, at: text.search(re) }))
    .filter((f) => f.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((f) => f.family);
  const solid = found.filter((f) => f !== 'Print').slice(0, 2);
  const all = found.includes('Print') ? [...solid, 'Print'] : solid;
  return all.length ? all : ['Other'];
}

/** The first solid color to paint a swatch with. */
export function swatchFor(families: string[]): string {
  return COLOR_SWATCHES[families[0] ?? 'Other'] ?? COLOR_SWATCHES.Other!;
}

const LETTERS = ['XXXS', 'XXS', 'XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL', '0X', '1X', '2X', '3X', '4X', 'Curve 1', 'Curve 2', 'Curve 3', 'Curve 4'];
const SHOE_CATEGORY = 'Shoes';
const KIDS_SIZE = /^\d{1,2}(\.\d)?[TYC]$|^(nb|newborn|preemie)$|months?|^\d{1,2}\s*-?\s*\d{0,2}\s*m(-\d{1,2}m)?$|\d\s*(years?|yrs?)|^\d{1,2}m-\d{1,2}m$/i;

function tidy(raw: string): string {
  let s = raw.replace(/^['’\s]+/, '').replace(/\s+/g, ' ').trim();
  if (/^(xx?x?s|xs|s|m|l|x{1,5}l|[0-9]x|[2-5]xl)$/i.test(s)) s = s.toUpperCase();
  const xs = /^(X{2,5})L$/.exec(s);
  if (xs) s = `${xs[1]!.length}XL`;
  const words: Record<string, string> = { small: 'S', medium: 'M', large: 'L', 'x-small': 'XS', 'x-large': 'XL', 'extra small': 'XS', 'extra large': 'XL' };
  if (words[s.toLowerCase()]) return words[s.toLowerCase()]!;
  const months = /^(\d{1,2}) ?M? ?- ?(\d{1,2}) ?(?:M|months)$/i.exec(s);
  if (months) return `${months[1]}-${months[2]} months`;
  const curve = /^(?:curve|c) ?(\d)$/i.exec(s);
  return curve ? `Curve ${curve[1]}` : s;
}

const GROUP_CODE: Record<SizeGroup, string> = {
  Clothing: 'c', 'Numbers & waist': 'n', Shoes: 's', Kids: 'k', 'Kids shoes': 'ks', Other: 'o',
};
const CODE_GROUP = Object.fromEntries(Object.entries(GROUP_CODE).map(([g, c]) => [c, g as SizeGroup]));
export const SIZE_GROUP_ORDER = Object.keys(GROUP_CODE) as SizeGroup[];

function groupOf(label: string, category: string, department: Department | null): SizeGroup {
  const shoe = category === SHOE_CATEGORY;
  if (department === 'Kids' || KIDS_SIZE.test(label)) return shoe || /^\d{1,2}(\.\d)?C$/i.test(label) ? 'Kids shoes' : 'Kids';
  if (LETTERS.includes(label)) return 'Clothing';
  if (/^\d{1,3}(\.\d)?$/.test(label)) return shoe ? 'Shoes' : 'Numbers & waist';
  return 'Other';
}

/** Reads a size label. Returns null when the product simply has no size. */
export function parseSize(raw: string | null | undefined, category: string, department: Department | null): Size | null {
  const label = tidy(raw ?? '');
  if (!label || /^default title$/i.test(label)) return null;
  if (/^(o\/?s|one|one[- ]?size.*|osfm|n\/a|universal)$/i.test(label)) return { label: 'One size', keys: [], oneSize: true };
  const key = (l: string) => `${GROUP_CODE[groupOf(l, category, department)]}:${l}`;
  const halves = label.split('/').map(tidy);
  const splittable = halves.length === 2 && halves.every((h) => LETTERS.includes(h) || /^\d{1,2}(\.\d)?$/.test(h));
  return { label, keys: splittable ? halves.map(key) : [key(label)], oneSize: false };
}

function sizeOrder(group: SizeGroup, label: string): number {
  if (LETTERS.includes(label)) return LETTERS.indexOf(label);
  const n = parseFloat(label);
  if (Number.isNaN(n)) return /^(nb|newborn|preemie)/i.test(label) ? -1 : 9999;
  if (group !== 'Kids') return 100 + n;
  return /m(onths?)?$/i.test(label) ? n : 100 + n * 12;
}

/** Describes a size filter key for display and sorting. */
export function sizeKeyInfo(key: string): { group: SizeGroup; label: string; order: number } {
  const cut = key.indexOf(':');
  const group = CODE_GROUP[key.slice(0, cut)] ?? 'Other';
  const label = key.slice(cut + 1);
  return { group, label, order: SIZE_GROUP_ORDER.indexOf(group) * 100000 + sizeOrder(group, label) };
}
