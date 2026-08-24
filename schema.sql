-- ==========================================================================
-- THALIGAI Food Ordering System - Supabase PostgreSQL Schema
-- ==========================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- --------------------------------------------------------------------------
-- 1. TABLE: menu_items
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS menu_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  description TEXT,
  category VARCHAR(100) NOT NULL DEFAULT 'Other',
  price DECIMAL(10, 2) NOT NULL,
  image_url TEXT,
  is_available BOOLEAN NOT NULL DEFAULT true,
  is_today_special BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- --------------------------------------------------------------------------
-- 2. TABLE: orders
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_number VARCHAR(50) UNIQUE NOT NULL,
  customer_name VARCHAR(255) NOT NULL,
  phone VARCHAR(50) NOT NULL,
  address TEXT NOT NULL,
  order_note TEXT,
  subtotal DECIMAL(10, 2) NOT NULL,
  delivery_charge DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(10, 2) NOT NULL,
  payment_method VARCHAR(50) NOT NULL DEFAULT 'Cash on Delivery',
  payment_status VARCHAR(50) NOT NULL DEFAULT 'Pending',
  order_status VARCHAR(50) NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- --------------------------------------------------------------------------
-- 3. TABLE: order_items
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id UUID REFERENCES menu_items(id) ON DELETE SET NULL,
  item_name VARCHAR(255) NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price DECIMAL(10, 2) NOT NULL,
  total_price DECIMAL(10, 2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexing for fast lookups
CREATE INDEX IF NOT EXISTS idx_menu_items_today_special ON menu_items(is_today_special) WHERE is_today_special = true;
CREATE INDEX IF NOT EXISTS idx_orders_order_number ON orders(order_number);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);

-- Row Level Security (RLS) Policies
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;

-- Allow public read access to available menu items
CREATE POLICY "Public menu_items read" ON menu_items FOR SELECT USING (true);

-- Allow public order insertion
CREATE POLICY "Public order creation" ON orders FOR INSERT WITH CHECK (true);
CREATE POLICY "Public order_items creation" ON order_items FOR INSERT WITH CHECK (true);

-- Allow public order lookup by order_number
CREATE POLICY "Public order status lookup" ON orders FOR SELECT USING (true);
CREATE POLICY "Public order_items read" ON order_items FOR SELECT USING (true);

-- Initial Seed Data (Portfolio Sample Items & Prices)
INSERT INTO menu_items (name, description, category, price, image_url, is_available, is_today_special)
VALUES 
  ('Nandu Varuval', 'Spicy, rustic crab preparation with roasted spices and curry leaves.', 'Non-Veg', 220.00, 'assets/nandu.png', true, true),
  ('Puttu & Nattu Kozhi Kuzhambu', 'Soft steamed puttu served with a rich, traditional country chicken kuzhambu.', 'Non-Veg', 180.00, 'assets/puttu.jpeg', true, true),
  ('Vendakkai Mor Kuzhambu', 'A comforting buttermilk-based kuzhambu with tender okra and traditional tempering.', 'Veg', 120.00, 'assets/vendakkai-mor-kuzhambu-recipe-1.webp', true, true),
  ('Tandoori Paneer', 'Smoky, spiced paneer grilled with capsicum and onion.', 'Veg', 160.00, 'assets/panner.jpg', true, true)
ON CONFLICT DO NOTHING;
