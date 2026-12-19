-- 002_performance_indexes.sql
-- Targeted B-tree, partial, and composite indexes based on EXPLAIN ANALYZE audit.

-- Eliminates sequential scan on inventory in listProducts and findRelatedProducts
CREATE INDEX IF NOT EXISTS inventory_product_idx
  ON inventory (product_id);

-- Partial composite indexes matching storefront active-catalog ORDER BY clauses
CREATE INDEX IF NOT EXISTS products_active_created_idx
  ON products (created_at DESC, id)
  WHERE status = 'active' AND is_active = TRUE;

CREATE INDEX IF NOT EXISTS products_active_featured_created_idx
  ON products (is_featured DESC, created_at DESC, id)
  WHERE status = 'active' AND is_active = TRUE;

CREATE INDEX IF NOT EXISTS products_active_rating_idx
  ON products (avg_rating DESC, review_count DESC, created_at DESC, id)
  WHERE status = 'active' AND is_active = TRUE;

CREATE INDEX IF NOT EXISTS products_active_price_idx
  ON products (price_paise ASC, created_at DESC, id)
  WHERE status = 'active' AND is_active = TRUE;

-- Case-insensitive brand filter index
CREATE INDEX IF NOT EXISTS products_brand_lower_idx
  ON products (LOWER(brand))
  WHERE brand IS NOT NULL;

-- Covering sort order for primary product image lookup
CREATE INDEX IF NOT EXISTS product_images_primary_sort_idx
  ON product_images (product_id, is_primary DESC, sort_order ASC);

-- Admin listing & report default sort indexes
CREATE INDEX IF NOT EXISTS orders_created_desc_idx
  ON orders (created_at DESC);

CREATE INDEX IF NOT EXISTS payments_created_desc_idx
  ON payments (created_at DESC);

CREATE INDEX IF NOT EXISTS payments_status_created_idx
  ON payments (status, created_at DESC);

CREATE INDEX IF NOT EXISTS refunds_created_desc_idx
  ON refunds (created_at DESC);

CREATE INDEX IF NOT EXISTS audit_logs_created_desc_idx
  ON audit_logs (created_at DESC);
