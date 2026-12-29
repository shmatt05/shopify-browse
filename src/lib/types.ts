/** The parts of Shopify's public products.json that the app reads. */
export interface RawVariant {
  id: number;
  option1?: string | null;
  option2?: string | null;
  option3?: string | null;
  available?: boolean;
  price: string;
  compare_at_price?: string | null;
  featured_image?: { src?: string } | null;
}
export interface RawProduct {
  id: number;
  title: string;
  handle: string;
  vendor?: string;
  product_type?: string;
  tags?: string[] | string;
  created_at?: string;
  published_at?: string;
  options?: { name: string; position?: number; values?: string[] }[];
  variants?: RawVariant[];
  images?: { src?: string; variant_ids?: number[] }[];
}

export type Department = 'Women' | 'Men' | 'Kids' | 'Unisex';
export type SizeGroup = 'Clothing' | 'Numbers & waist' | 'Shoes' | 'Kids' | 'Kids shoes' | 'Other';

export interface Size {
  /** Label as the store shows it, tidied. */
  label: string;
  /** Filter keys this size satisfies. "M/L" satisfies both M and L. */
  keys: string[];
  /** One-size items fit everybody, so "My sizes" never hides them. */
  oneSize: boolean;
}

export interface Variant {
  id: number;
  label: string;
  size: Size | null;
  available: boolean;
  price: number;
  compareAt: number | null;
}

/** One color of one style: the smallest thing that has its own photos. */
export interface Colorway {
  id: string;
  productId: number;
  handle: string;
  styleKey: string;
  name: string;
  brand: string;
  color: string;
  families: string[];
  department: Department | null;
  category: string;
  type: string;
  variants: Variant[];
  price: number;
  compareAt: number | null;
  discount: number;
  inStock: boolean;
  images: string[];
  addedAt: string;
}

/** A card in the grid: one style with every color that matched. */
export interface Style {
  key: string;
  lead: Colorway;
  colorways: Colorway[];
}

export type PassKind = 'VIP' | 'Early access' | 'Line pass';
/** One bookable hour, valid on any day from start to end. */
export interface PassSlot {
  variantId: number;
  kind: PassKind;
  start: string | null;
  end: string | null;
  time: string;
  available: boolean;
}
/** A pass to get into an in-person sale, which 260 lists as a product. */
export interface Pass {
  id: number;
  /** Who the sale is for, without "[IC]", the pass type or the place. */
  name: string;
  place: string;
  handle: string;
  image: string | null;
  /** Inner Circle passes, which members get with points. */
  members: boolean;
  slots: PassSlot[];
  addedAt: string;
}

export interface Catalog {
  domain: string;
  fetchedAt: number;
  complete: boolean;
  items: Colorway[];
  passes: Pass[];
}
