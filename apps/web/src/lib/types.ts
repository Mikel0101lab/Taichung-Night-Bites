export type Category = 'snack' | 'side dish' | 'main course';
export const CATEGORIES: Category[] = ['snack', 'side dish', 'main course'];

export interface Market {
  market_id: number;
  name: string;
  district: string | null;
  address: string | null;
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

export interface MenuItemPreview {
  menu_item_id: number;
  stall_id: number;
  price_ntd: number;
  dish_id: number;
  dish_name: string;
  category: Category;
  avg_rating: number | null;
  review_count: number;
}

export interface TopDish {
  market_id: number;
  market_name: string;
  dish_id: number;
  dish_name: string;
  category: Category;
  avg_rating: number;
  review_count: number;
  avg_price: number;
  listing_count: number;
}

export interface ExploreDish {
  dish_id: number;
  dish_name: string;
  description: string | null;
  category: Category;
  avg_price: number;
  min_price: number;
  max_price: number;
  listing_count: number;
  avg_rating: number | null;
  review_count: number;
  ingredient_count: number;
  has_peanut: number;
  matched_stalls: string[];
}

export interface Ingredient {
  ingredient_id: number;
  ingredient_name: string;
  allergen_flag: number | boolean;
}

export interface Offer {
  menu_item_id: number;
  price_ntd: number;
  stall_id: number;
  stall_name: string;
  location_note: string | null;
  market_id: number;
  market_name: string;
  avg_rating: number | null;
  review_count: number;
}

export interface User {
  user_id: number;
  first_name: string;
  last_name: string;
  nickname: string;
  email: string;
  phone: string | null;
  role: 'user' | 'admin';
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
