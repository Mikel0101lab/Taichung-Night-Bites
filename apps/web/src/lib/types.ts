export type Category = 'snack' | 'side dish' | 'main course' | 'drink' | 'dessert';
export const CATEGORIES: Category[] = ['snack', 'side dish', 'main course', 'drink', 'dessert'];

export type Role = 'user' | 'owner' | 'admin';

export interface Market {
  market_id: number;
  name: string;
  district: string | null;
  address: string | null;
  address_zh: string | null;
  latitude: number | null;
  longitude: number | null;
  description: string | null;
  open_time: string | null;
  close_time: string | null;
  open_days: string | null;
  transport_info: string | null;
  payment_info: string | null;
  stall_count?: number;
  listing_count?: number;
}

/** A public listing card (one stall's offer of one dish). */
export interface MenuItemPreview {
  menu_item_id: number;
  stall_id: number;
  price_ntd: number;
  is_available: number | boolean;
  item_name: string;
  description: string | null;
  dish_id: number;
  dish_name: string;
  category: Category;
  illustration_key?: string | null;
  avg_rating: number | null;
  review_count: number;
  cover_key: string | null;
  ref_photo?: string | null;
  ref_credit?: string | null;
  cover_alt: string | null;
}

export interface TopDish {
  market_id: number;
  market_name: string;
  dish_id: number;
  dish_name: string;
  category: Category;
  illustration_key: string | null;
  avg_rating: number;
  review_count: number;
  avg_price: number;
  listing_count: number;
}

/** A dish in a market's "Top-rated bites" panel. */
export interface RatedBite {
  dish_id: number;
  dish_name: string;
  category: Category;
  illustration_key: string | null;
  avg_rating: number | null;
  review_count: number;
  rating_rank?: number;
  avg_price: number;
  min_price: number;
  listing_count: number;
  photo_key: string | null;
  ref_photo?: string | null;
  ref_credit?: string | null;
  photo_stall: string | null;
  description?: string | null;
  /** Ranked dishes only (GET /api/top-bites): the Top 10 story panel. */
  ingredients?: string[];
  stall_count?: number;
  market_names?: string[];
}

export interface ExploreDish {
  dish_id: number;
  dish_name: string;
  description: string | null;
  category: Category;
  illustration_key: string | null;
  avg_price: number;
  min_price: number;
  max_price: number;
  listing_count: number;
  avg_rating: number | null;
  review_count: number;
  ingredient_count: number;
  has_peanut: number;
  matched_stalls: string[];
  photo_key: string | null;
  ref_photo?: string | null;
  ref_credit?: string | null;
  photo_stall: string | null;
}

export interface Ingredient {
  ingredient_id: number;
  ingredient_name: string;
  allergen_flag: number | boolean;
}

/** One stall's offer, as returned by /dishes/:id and /offers. */
export interface Offer {
  menu_item_id: number;
  price_ntd: number;
  is_available: number | boolean;
  item_name: string;
  dish_id?: number;
  dish_name?: string;
  category?: Category;
  /** The dish's cartoon (shown when there is no photo). */
  illustration_key?: string | null;
  stall_id: number;
  stall_name: string;
  location_note?: string | null;
  market_id: number;
  market_name: string;
  avg_rating: number | null;
  review_count: number;
  cover_key: string | null;
  ref_photo?: string | null;
  ref_credit?: string | null;
  /** 1 when ref_photo was chosen for this listing, 0 when it is the dish's general photo. */
  ref_own?: number | boolean;
  cover_alt?: string | null;
}

export interface User {
  user_id: number;
  first_name: string;
  last_name: string;
  nickname: string;
  email: string;
  phone: string | null;
  role: Role;
  created_at: string;
}

export interface Review {
  review_id: number;
  rating: number;
  comment: string | null;
  created_at: string;
  nickname?: string;
  is_mine?: number;
}

export interface CartLine {
  cart_item_id: number;
  menu_item_id: number;
  quantity: number;
  item_name: string;
  category: Category;
  illustration_key?: string | null;
  stall_id: number;
  stall_name: string;
  market_id: number;
  market_name: string;
  cover_key: string | null;
  ref_photo?: string | null;
  ref_credit?: string | null;
  price_ntd: number | null;
  acknowledged_price_ntd: number;
  available: boolean;
  unavailable_reason: 'sold_out' | 'removed' | null;
  price_changed: boolean;
  line_total: number;
}

export interface CartState {
  cart: { budget_ntd: number; version: number } | null;
  lines: CartLine[];
  subtotal: number;
  remaining: number;
  item_count: number;
  over_budget: boolean;
  needs_attention: boolean;
}
