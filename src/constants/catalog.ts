import { CategoryId, ConditionGrade, OrderStage, ProductCategory } from '../types';
import { PASTEL_ACCENTS } from './theme';

export const CONDITION_META: Record<
  ConditionGrade,
  {
    label: ConditionGrade;
    shortMeaning: string;
    fullMeaning: string;
    bg: string;
    border: string;
    icon: 'sparkles' | 'check' | 'info';
    examples: string;
  }
> = {
  'Like New': {
    label: 'Like New',
    shortMeaning: 'Worn 1–2 times · No visible flaws',
    fullMeaning: 'Worn once or twice with crisp fabric, intact stitching, and zero visible flaws.',
    bg: PASTEL_ACCENTS.mint,
    border: '#7CC6A6',
    icon: 'sparkles',
    examples: 'Fresh wash, crisp collar, spotless soles.',
  },
  Good: {
    label: 'Good',
    shortMeaning: 'Gently worn · Minor sign of use',
    fullMeaning: 'Gently cared for with very light wear. Any tiny scuff or crease is photographed honestly.',
    bg: PASTEL_ACCENTS.lavender,
    border: '#B19CE5',
    icon: 'check',
    examples: 'Light creasing, soft fading, or hairline hardware marks.',
  },
  Used: {
    label: 'Used',
    shortMeaning: 'Visibly worn · Honest flaws noted',
    fullMeaning: 'Pre-loved with clear signs of wear reflected in a lower price. All flaws are documented.',
    bg: PASTEL_ACCENTS.butter,
    border: '#DEBE60',
    icon: 'info',
    examples: 'Light pilling, gentle fading, or minor cosmetic scuff.',
  },
};

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  tint: string;
  icon: 'grid' | 'shirt' | 'footprints' | 'shopping-bag' | 'sparkles' | 'layers' | 'glasses';
}

export const CATEGORIES: CategoryMeta[] = [
  { id: 'all', label: 'All', tint: '#A9CBF0', icon: 'grid' },
  { id: 'jackets', label: 'Jackets', tint: '#BFE8D5', icon: 'shirt' },
  { id: 'shoes', label: 'Shoes', tint: '#D9CCF5', icon: 'footprints' },
  { id: 'bags', label: 'Bags', tint: '#FFD3BA', icon: 'shopping-bag' },
  { id: 'dresses', label: 'Dresses', tint: '#F8C8D0', icon: 'sparkles' },
  { id: 'tops', label: 'Tops', tint: '#FFE9A8', icon: 'layers' },
  { id: 'shades', label: 'Shades', tint: '#A9CBF0', icon: 'glasses' },
];

export const SELL_CATEGORIES = CATEGORIES.filter((c) => c.id !== 'all') as Array<
  Omit<CategoryMeta, 'id'> & { id: ProductCategory }
>;

export const CATEGORY_SIZES: Record<ProductCategory, string[]> = {
  jackets: ['XS', 'S', 'M', 'L', 'XL'],
  dresses: ['XS', 'S', 'M', 'L', 'XL'],
  tops: ['XS', 'S', 'M', 'L', 'XL'],
  shoes: ['UK 4', 'UK 5', 'UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10'],
  bags: ['One Size', 'Mini', 'Medium', 'Large'],
  shades: ['One Size'],
};

export const ALL_FILTER_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'UK 5', 'UK 6', 'UK 7', 'UK 8', 'One Size'];

export const SUGGESTED_PRICE_RANGES: Record<
  ProductCategory,
  Record<ConditionGrade, { min: number; max: number; ideal: number }>
> = {
  jackets: {
    'Like New': { min: 1100, max: 1950, ideal: 1450 },
    Good: { min: 850, max: 1600, ideal: 1200 },
    Used: { min: 550, max: 1100, ideal: 800 },
  },
  shoes: {
    'Like New': { min: 1400, max: 2400, ideal: 1850 },
    Good: { min: 1000, max: 1850, ideal: 1450 },
    Used: { min: 650, max: 1300, ideal: 950 },
  },
  bags: {
    'Like New': { min: 1100, max: 2300, ideal: 1650 },
    Good: { min: 850, max: 1750, ideal: 1300 },
    Used: { min: 500, max: 1200, ideal: 850 },
  },
  dresses: {
    'Like New': { min: 700, max: 1350, ideal: 950 },
    Good: { min: 500, max: 1050, ideal: 750 },
    Used: { min: 350, max: 750, ideal: 550 },
  },
  tops: {
    'Like New': { min: 500, max: 1050, ideal: 720 },
    Good: { min: 380, max: 820, ideal: 590 },
    Used: { min: 250, max: 580, ideal: 420 },
  },
  shades: {
    'Like New': { min: 750, max: 1550, ideal: 1100 },
    Good: { min: 550, max: 1150, ideal: 850 },
    Used: { min: 350, max: 800, ideal: 550 },
  },
};

export const ORDER_STAGES: Array<{ key: OrderStage; title: string; subtitle: string }> = [
  { key: 'Confirmed', title: 'Confirmed', subtitle: 'Payment secured in Demo Escrow' },
  { key: 'Packed', title: 'Packed', subtitle: 'Seller packed item in ReWear pouch' },
  { key: 'Shipped', title: 'Shipped', subtitle: 'Handed to courier partner' },
  { key: 'Out for delivery', title: 'Out for delivery', subtitle: 'Arriving at your address soon' },
  { key: 'Delivered', title: 'Delivered', subtitle: 'Buyer confirms receipt to release payout' },
];
