export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Category = {
  id: string;
  name: string;
  slug: string;
  description: string;
  hero_image: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type ProductType = {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  created_at: string;
  updated_at: string;
};

export type Product = {
  id: string;
  category_id: string;
  product_type_id: string;
  name: string;
  slug: string;
  description: string;
  brand: string | null;
  sku: string;
  price: number;
  stock_quantity: number;
  is_active: boolean;
  is_featured: boolean;
  created_at: string;
  updated_at: string;
};

export type ProductImage = {
  id: string;
  product_id: string;
  image_path: string;
  alt_text: string;
  display_order: number;
  created_at: string;
};

export type Address = {
  id: string;
  user_id: string;
  recipient_name: string;
  phone: string;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
};

export type Order = {
  id: string;
  user_id: string;
  order_number: string;
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  payment_status: 'unpaid' | 'pending' | 'paid' | 'failed' | 'refunded';
  subtotal_amount: number;
  shipping_amount: number;
  total_amount: number;
  shipping_address: Json;
  created_at: string;
  updated_at: string;
};

type Table<Row, Insert, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

type Timestamped = { created_at?: string; updated_at?: string };

export interface Database {
  public: {
    Tables: {
      categories: Table<Category, Omit<Category, 'id' | 'created_at' | 'updated_at'> & Timestamped>;
      product_types: Table<ProductType, Omit<ProductType, 'id' | 'created_at' | 'updated_at'> & Timestamped>;
      products: Table<Product, Omit<Product, 'id' | 'created_at' | 'updated_at'> & Timestamped>;
      product_images: Table<ProductImage, Omit<ProductImage, 'id' | 'created_at'> & { id?: string; created_at?: string }>;
      profiles: Table<
        { id: string; full_name: string; phone: string | null; role: 'customer' | 'admin'; created_at: string; updated_at: string },
        { id: string; full_name?: string; phone?: string | null; role?: 'customer' | 'admin' }
      >;
      addresses: Table<Address, Omit<Address, 'id' | 'created_at' | 'updated_at'> & Timestamped>;
      cart_items: Table<
        { user_id: string; product_id: string; quantity: number; created_at: string; updated_at: string },
        { user_id: string; product_id: string; quantity: number }
      >;
      wishlists: Table<{ id: string; user_id: string; created_at: string }, { user_id: string }>;
      wishlist_items: Table<
        { wishlist_id: string; product_id: string; created_at: string },
        { wishlist_id: string; product_id: string }
      >;
      orders: Table<Order, Omit<Order, 'id' | 'order_number' | 'created_at' | 'updated_at'>>;
      order_items: Table<
        { id: string; order_id: string; product_id: string | null; product_name: string; sku: string; unit_price: number; quantity: number; line_total: number },
        { order_id: string; product_id?: string | null; product_name: string; sku: string; unit_price: number; quantity: number; line_total: number }
      >;
      product_reviews: Table<
        { id: string; product_id: string; user_id: string; order_id: string; rating: number; title: string | null; body: string | null; is_approved: boolean; created_at: string },
        { product_id: string; user_id: string; order_id: string; rating: number; title?: string | null; body?: string | null; is_approved?: boolean }
      >;
    };
    Views: Record<string, never>;
    Functions: {
      add_to_cart: { Args: { p_product_id: string; p_quantity?: number }; Returns: undefined };
      set_default_address: { Args: { p_address_id: string }; Returns: undefined };
      place_order: { Args: { p_address_id: string }; Returns: string };
      submit_product_review: { Args: { p_product_id: string; p_order_id: string; p_rating: number; p_title: string | null; p_body: string | null }; Returns: string };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
