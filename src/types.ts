export type CategoryId = 'all' | 'jackets' | 'shoes' | 'bags' | 'dresses' | 'tops' | 'shades';

export type ProductCategory = Exclude<CategoryId, 'all'>;

export type ConditionGrade = 'Like New' | 'Good' | 'Used';

export type ProductStatus = 'available' | 'reserved' | 'sold';

export type OfferStatus = 'pending' | 'accepted' | 'rejected' | 'withdrawn' | 'completed';

export type OrderStage = 'Confirmed' | 'Packed' | 'Shipped' | 'Out for delivery' | 'Delivered';

export type PaymentStatus =
  | 'pending'
  | 'held_in_escrow_demo'
  | 'released_demo'
  | 'failed'
  | 'refunded_demo';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface Profile {
  id: string;
  full_name: string;
  handle: string;
  avatar_url: string | null;
  city: string;
  verified: boolean;
  rating: number;
  review_count: number;
  items_sold: number;
  reply_time: string;
  member_since: string;
  is_demo_seller: boolean;
}

export interface ProductFlaw {
  area: string;
  note: string;
  severity: 'None' | 'Minor' | 'Visible';
  photo?: string;
}

export interface Product {
  id: string;
  slug: string | null;
  seller_id: string;
  brand: string;
  name: string;
  category: ProductCategory;
  size: string;
  price: number;
  original_price: number;
  condition: ConditionGrade;
  condition_meaning: string;
  flaws: ProductFlaw[];
  images: string[];
  image_labels: string[];
  description: string;
  measurements: string;
  fabric: string;
  color: string;
  shipping_days: string;
  shipping_fee: number;
  protection_fee: number;
  likes_count: number;
  is_featured: boolean;
  is_recommended: boolean;
  status: ProductStatus;
  created_at: string;
  seller?: Profile;
}

export interface Address {
  id: string;
  user_id: string;
  label: string;
  recipient_name: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
  is_default: boolean;
}

export interface Offer {
  id: string;
  conversation_id: string;
  product_id: string;
  buyer_id: string;
  seller_id: string;
  amount: number;
  original_price: number;
  note: string;
  status: OfferStatus;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  sender_id: string | null;
  sender_role: 'buyer' | 'seller' | 'system';
  text: string | null;
  offer_id: string | null;
  client_temp_id?: string | null;
  created_at: string;
  offer?: Offer | null;
  pending?: boolean;
}

export interface Conversation {
  id: string;
  product_id: string;
  buyer_id: string;
  seller_id: string;
  last_message_text: string;
  last_message_at: string;
  buyer_unread: number;
  seller_unread: number;
  product?: Product;
  buyer?: Profile;
  seller?: Profile;
}

export interface Order {
  id: string;
  order_number: string;
  product_id: string;
  buyer_id: string;
  seller_id: string;
  offer_id: string | null;
  address_snapshot: {
    label: string;
    recipient_name: string;
    phone: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
  };
  item_price: number;
  shipping_fee: number;
  protection_fee: number;
  total_amount: number;
  payment_provider: string;
  payment_id?: string | null;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  payment_method_label: string;
  payment_status: PaymentStatus;
  stage: OrderStage;
  stage_timestamps: Record<string, string>;
  courier_name: string;
  tracking_id: string;
  estimated_delivery: string;
  buyer_confirmed_at: string | null;
  created_at: string;
  product?: Product;
  buyer?: Profile;
  seller?: Profile;
}

export type SortOption = 'newest' | 'price_asc' | 'price_desc' | 'discount';

export type RootStackParamList = {
  MainTabs: undefined;
  Login: undefined;
  Listing: { category?: CategoryId; query?: string; sort?: SortOption; title?: string } | undefined;
  ProductDetails: { productId: string };
  ChatDetail: { conversationId: string; productId: string };
  Checkout: { productId: string; offerId?: string; offerAmount?: number };
  DemoPayment: {
    productId: string;
    offerId?: string;
    offerAmount?: number;
    itemPrice: number;
    totalAmount: number;
    productBrand: string;
    productName: string;
    productImage: string;
    addressSnapshot: {
      label: string;
      recipient_name: string;
      phone: string;
      line1: string;
      line2?: string;
      city: string;
      state: string;
      pincode: string;
    };
  };
  OrderTracking: { orderId: string };
  Profile: undefined;
  Addresses: undefined;
};

export type TabParamList = {
  HomeTab: undefined;
  SavedTab: undefined;
  SellTab: undefined;
  ChatsTab: undefined;
  OrdersTab: undefined;
};
