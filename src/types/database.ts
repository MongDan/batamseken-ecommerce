export type UserRole = 'customer' | 'admin';

export interface Profile {
  id: string;
  full_name: string | null;
  email?: string | null;
  phone: string | null;
  role: UserRole;
  created_at?: string;
}

export type ProductCategory =
  | 'Kasur'
  | 'Lemari'
  | 'Meja & Kursi'
  | 'Sofa'
  | 'Elektronik';

export interface ProductVariant {
  id: string;
  product_id: string;
  size: string | null;
  color: string | null;
  material: string | null;
  price: number;
  stock: number;
  image_url: string | null;
  created_at?: string;
}

export interface Product {
  id: string;
  name: string;
  description: string | null;
  category: string;
  condition_note: string | null;
  is_active?: boolean;
  created_at: string;
  product_variants?: ProductVariant[];
}

export interface CartItem {
  id: string;
  user_id: string;
  variant_id: string;
  qty: number;
  created_at?: string;
  product_variants?: ProductVariant & {
    products?: Product | null;
  };
}

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'WAITING_VERIFICATION'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'COMPLETED'
  | 'CANCELLED';

export type PaymentMethod = 'TRANSFER' | 'QRIS';

export interface OrderItem {
  id: string;
  order_id: string;
  variant_id: string;
  product_name_snapshot: string;
  variant_snapshot: string;
  price: number;
  qty: number;
  subtotal?: number;
  product_variants?: {
    id: string;
    product_id: string;
    image_url: string | null;
  } | null;
}

export interface Order {
  id: string;
  invoice_no: string;
  user_id: string;
  recipient_name: string;
  recipient_phone: string;
  shipping_address: string;
  shipping_method: string;
  payment_method: PaymentMethod;
  payment_proof_url: string | null;
  notes: string | null;
  total_amount: number;
  status: OrderStatus;
  created_at: string;
  order_items?: OrderItem[];
}

export interface StoreSettings {
  id: string;
  store_name: string;
  store_phone: string;
  store_address: string;
  bank_name: string;
  bank_account_number: string;
  bank_account_holder: string;
  qris_image_url: string | null;
}
