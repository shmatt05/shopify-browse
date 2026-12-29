import { describe, expect, it } from 'vitest';
import { categoryOf, colorFamilies, parseSize, sizeKeyInfo } from './taxonomy';

describe('categoryOf', () => {
  it.each([
    ['Jackets', 'Coats & jackets'], ['Denim Jackets', 'Coats & jackets'], ['Sweater Vests', 'Sweaters'],
    ['Swimwear', 'Swim'], ['Bikini Tops', 'Swim'], ['Cover-Ups', 'Swim'], ['Tank Tops', 'Tops'],
    ['Short Sleeved Shirts', 'Tops'], ['Denim Shorts', 'Skirts & shorts'], ['Skirts', 'Skirts & shorts'],
    ['Flats', 'Shoes'], ['Boots', 'Shoes'], ['Handbags', 'Bags'], ['Girls Dresses', 'Dresses & jumpsuits'],
    ['Pajama Tops', 'Sleep & intimates'], ['Nightgowns', 'Sleep & intimates'], ['Sweatshirts', 'Hoodies & sweats'],
    ['Joggers', 'Pants & jeans'], ['Scarves', 'Accessories'], ['Beauty', 'Beauty & home'], ['Mystery', 'Other'],
  ])('%s is %s', (type, want) => expect(categoryOf(type, '')).toBe(want));
  it('falls back to the name when the type says nothing', () => {
    expect(categoryOf('Clothing', 'Broome Dress')).toBe('Dresses & jumpsuits');
    expect(categoryOf('', 'Wool Coat')).toBe('Coats & jackets');
  });
});

describe('colorFamilies', () => {
  it.each([
    ['Heather Grey', ['Grey']], ['Blue/Cream', ['Blue', 'White']], ['Liz Floral', ['Print']],
    ['Black Floral Alley', ['Black', 'Print']], ['Espresso', ['Brown']], ['Off White', ['White']],
    ['Bordeaux', ['Red']], ['Black x Black', ['Black']], ['Hot Pink', ['Pink']], ['Main Event', ['Other']], ['', []],
  ])('%s', (name, want) => expect(colorFamilies(name)).toEqual(want));
  it('does not find colors inside other words', () => {
    expect(colorFamilies('Tangled Credence')).toEqual(['Other']);
  });
});

describe('parseSize', () => {
  const keys = (s: string, cat = 'Tops', dep: 'Women' | 'Kids' | null = 'Women') => parseSize(s, cat, dep)?.keys;
  it('cleans up labels', () => {
    expect(keys("'10")).toEqual(keys('10'));
    expect(keys('XXL')).toEqual(keys('2XL'));
    expect(keys('CURVE 1')).toEqual(keys('C1'));
  });
  it('lets a combined size match either half', () => {
    expect(keys('M/L')).toEqual([...keys('M')!, ...keys('L')!]);
  });
  it('keeps shoe, clothing and kids sizes apart', () => {
    const all = [keys('8', 'Shoes'), keys('8', 'Dresses & jumpsuits'), keys('8', 'Tops', 'Kids'), keys('8', 'Shoes', 'Kids')].flat();
    expect(new Set(all).size).toBe(4);
  });
  it('knows kids sizes without a department', () => {
    for (const s of ['2T', '12-18 Months', '6Y', '0M-6M']) expect(sizeKeyInfo(keys(s, 'Tops', null)![0]!).group).toBe('Kids');
  });
  it('treats one size and missing sizes as fitting everyone', () => {
    expect(parseSize('OS', 'Bags', null)?.oneSize).toBe(true);
    expect(parseSize('One Size', 'Bags', null)?.oneSize).toBe(true);
    expect(parseSize('Default Title', 'Bags', null)).toBeNull();
  });
  it('orders sizes the way people expect', () => {
    const order = ['XL', '2XL', 'XS', 'M', 'XXS', 'S', 'L'].map((s) => keys(s)![0]!)
      .sort((a, b) => sizeKeyInfo(a).order - sizeKeyInfo(b).order).map((k) => sizeKeyInfo(k).label);
    expect(order).toEqual(['XXS', 'XS', 'S', 'M', 'L', 'XL', '2XL']);
  });
});
