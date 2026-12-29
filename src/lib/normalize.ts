import { categoryOf, colorFamilies, departmentIn, parseSize } from './taxonomy';
import type { Colorway, Department, Pass, RawProduct, RawVariant, Style, Variant } from './types';

export const STORE_260 = '260-sample-sale.myshopify.com';

const COLOR_OPTION = /^colou?rs?$/i;
const SIZE_OPTION = /size/i;

interface TitleParts { department: Department | null; name: string; color: string; patterned: boolean }

/** Splits titles such as "Women | Broome Dress | Mist". */
function readTitle(title: string): TitleParts {
  const parts = title.split('|').map((s) => s.trim()).filter(Boolean);
  const clean = (s: string) => s.replace(/\s+\d{5,}$/, '').trim() || s;
  if (parts.length < 2) return { department: departmentIn(parts[0] ?? ''), name: clean(parts[0] ?? title), color: '', patterned: false };
  const head = parts[0]!;
  const isDepartment = head.split(/\s+/).length === 1 && departmentIn(head) !== null;
  const rest = isDepartment ? parts.slice(1) : parts;
  const color = rest.length > 1 ? rest.at(-1)! : '';
  const name = (rest.length > 1 ? rest.slice(0, -1) : rest).join(' ');
  return { department: isDepartment ? departmentIn(head) : null, name: clean(name), color, patterned: true };
}

const optionValue = (v: RawVariant, index: number) => (index < 0 ? null : [v.option1, v.option2, v.option3][index] ?? null);
const money = (s: string | null | undefined) => { const n = parseFloat(s ?? ''); return Number.isFinite(n) ? n : 0; };

function summarizePrice(variants: Variant[]) {
  const pool = variants.some((v) => v.available) ? variants.filter((v) => v.available) : variants;
  const cheapest = pool.reduce<Variant | null>((best, v) => (!best || v.price < best.price ? v : best), null);
  const price = cheapest?.price ?? 0;
  const compareAt = cheapest?.compareAt ?? null;
  return { price, compareAt, discount: compareAt ? Math.round((1 - price / compareAt) * 100) : 0 };
}

function toColorways(raw: RawProduct): Colorway[] {
  const title = readTitle(raw.title ?? '');
  const tags = Array.isArray(raw.tags) ? raw.tags : (raw.tags ?? '').split(',').map((t) => t.trim());
  const type = raw.product_type ?? '';
  const department = title.department
    ?? tags.map((t) => (/^\S+$/.test(t) ? departmentIn(t) : null)).find(Boolean)
    ?? departmentIn(type) ?? null;
  const category = categoryOf(type, title.name);
  const options = raw.options ?? [];
  const colorAt = options.findIndex((o) => COLOR_OPTION.test((o.name ?? '').trim()));
  const sizeAt = options.findIndex((o) => SIZE_OPTION.test(o.name ?? ''));
  const images = (raw.images ?? []).filter((i) => i.src);

  const byColor = new Map<string, RawVariant[]>();
  for (const v of raw.variants ?? []) {
    const color = optionValue(v, colorAt) ?? title.color;
    byColor.set(color, [...(byColor.get(color) ?? []), v]);
  }

  return [...byColor].map(([color, group], index) => {
    const variants = group.map((v): Variant => {
      const price = money(v.price);
      const was = money(v.compare_at_price);
      const size = parseSize(optionValue(v, sizeAt), category, department);
      const label = options
        .map((_, i) => (i === colorAt ? null : i === sizeAt ? size?.label : optionValue(v, i)))
        .filter((s) => s && s !== 'Default Title').join(' / ');
      return { id: v.id, label: label || 'One size', size, available: v.available === true, price, compareAt: was > price ? was : null };
    });
    const ids = new Set(group.map((v) => v.id));
    const own = byColor.size > 1
      ? [group[0]?.featured_image?.src, ...images.filter((i) => i.variant_ids?.some((id) => ids.has(id))).map((i) => i.src)]
      : [];
    return {
      id: index ? `${raw.id}-${index}` : String(raw.id),
      productId: raw.id,
      handle: raw.handle,
      styleKey: title.patterned && title.color
        ? [raw.vendor, department, category, title.name].join('|').toLowerCase()
        : String(raw.id),
      name: title.name,
      brand: raw.vendor?.trim() || 'Unbranded',
      color,
      families: colorFamilies(color),
      department,
      category,
      type,
      variants,
      ...summarizePrice(variants),
      inStock: variants.some((v) => v.available),
      images: [...new Set([...own, ...images.map((i) => i.src)])].filter((s): s is string => Boolean(s)),
      addedAt: raw.published_at ?? raw.created_at ?? '',
    };
  });
}

/** Turns raw products into colorways, setting 260's in-store passes apart. */
export function normalizeProducts(raws: RawProduct[], domain: string): { items: Colorway[]; passes: Pass[] } {
  const items: Colorway[] = [];
  const passes: Pass[] = [];
  for (const raw of raws) {
    if (domain === STORE_260) {
      const type = raw.product_type ?? '';
      if (/^event$/i.test(type)) {
        const variants = raw.variants ?? [];
        passes.push({
          id: raw.id, title: raw.title, handle: raw.handle, addedAt: raw.created_at ?? raw.published_at ?? '',
          price: variants.length ? Math.min(...variants.map((v) => money(v.price))) : 0,
          available: variants.some((v) => v.available),
        });
        continue;
      }
      // Price tags for in-store stock have no photo; shipping insurance isn't a product.
      if (!raw.images?.length || /package protection/i.test(type)) continue;
    }
    items.push(...toColorways(raw));
  }
  return { items, passes };
}

/** Gathers colorways of the same style onto one card, in the order given. */
export function groupStyles(items: Colorway[]): Style[] {
  const styles = new Map<string, Style>();
  for (const item of items) {
    const style = styles.get(item.styleKey);
    if (style) style.colorways.push(item);
    else styles.set(item.styleKey, { key: item.styleKey, lead: item, colorways: [item] });
  }
  return [...styles.values()];
}
