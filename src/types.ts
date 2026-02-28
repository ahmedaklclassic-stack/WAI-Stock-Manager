export interface Product {
  id: number;
  name: string;
  barcode: string;
  category_id: number;
  category_name?: string;
  purchase_price: number;
  selling_price: number;
  stock_quantity: number;
  min_stock_level: number;
}

export interface Category {
  id: number;
  name: string;
}

export interface Customer {
  id: number;
  name: string;
  phone: string;
  email: string;
  address: string;
  balance: number;
}

export interface Supplier {
  id: number;
  name: string;
  phone: string;
  email: string;
  address: string;
  balance: number;
}

export interface FinancialStats {
  receivable: number;
  payable: number;
}

export interface Settings {
  currency: string;
  tax_enabled: string;
  tax_rate: string;
  store_name: string;
  manager_balance: string;
}

export interface User {
  id: number;
  username: string;
  role: 'admin' | 'cashier';
}

export interface Shift {
  id: number;
  user_id?: number;
  start_time: string;
  end_time?: string;
  initial_cash: number;
  expected_cash: number;
  actual_cash?: number;
  difference: number;
  status: 'open' | 'closed';
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export type PaymentMethod = 'cash' | 'visa' | 'mixed';
