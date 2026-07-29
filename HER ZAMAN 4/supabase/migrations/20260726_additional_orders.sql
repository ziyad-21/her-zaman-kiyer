-- Safe Migration: Add support for Additional Orders (الطلبات الإضافية)
-- This migration adds columns without modifying existing data or dropping tables.

ALTER TABLE orders ADD COLUMN IF NOT EXISTS parent_order_id UUID REFERENCES orders(id) ON DELETE SET NULL;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS is_additional BOOLEAN DEFAULT FALSE;

-- Create index on parent_order_id for faster queries when grouping additional orders
CREATE INDEX IF NOT EXISTS idx_orders_parent_order_id ON orders(parent_order_id);
CREATE INDEX IF NOT EXISTS idx_orders_table_number ON orders(table_number);

-- Ensure permissions and RLS disablement for full-stack API access
ALTER TABLE orders DISABLE ROW LEVEL SECURITY;
ALTER TABLE order_items DISABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items DISABLE ROW LEVEL SECURITY;
ALTER TABLE restaurant_tables DISABLE ROW LEVEL SECURITY;
ALTER TABLE users DISABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON TABLE orders TO anon, authenticated, service_role;
GRANT ALL ON TABLE order_items TO anon, authenticated, service_role;
GRANT ALL ON TABLE menu_items TO anon, authenticated, service_role;
GRANT ALL ON TABLE restaurant_tables TO anon, authenticated, service_role;
GRANT ALL ON TABLE users TO anon, authenticated, service_role;
