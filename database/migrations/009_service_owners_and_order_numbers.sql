ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check
  CHECK (role IN ('student', 'teacher', 'admin', 'owner', 'canteen_owner', 'xerox_owner'));

CREATE UNIQUE INDEX IF NOT EXISTS users_one_canteen_owner_uq
  ON users (role) WHERE role = 'canteen_owner';
CREATE UNIQUE INDEX IF NOT EXISTS users_one_xerox_owner_uq
  ON users (role) WHERE role = 'xerox_owner';

CREATE TABLE IF NOT EXISTS canteen_owners (
  id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  full_name VARCHAR(255) NOT NULL,
  phone VARCHAR(20),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS xerox_owners (
  id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  full_name VARCHAR(255) NOT NULL,
  phone VARCHAR(20),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS canteen_menu_items (
  id TEXT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  subtitle VARCHAR(255) NOT NULL DEFAULT '',
  emoji VARCHAR(16) NOT NULL DEFAULT '🍽️',
  price NUMERIC(10, 2) NOT NULL CHECK (price > 0),
  available BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO canteen_menu_items (id, name, subtitle, emoji, price, sort_order) VALUES
  ('f1', 'Masala Dosa', 'Crispy + chutney', '🍛', 40, 1),
  ('f2', 'Maggi', 'Masala / Cheese', '🍜', 30, 2),
  ('f3', 'Veg Pizza', 'Cheesy 8 inch', '🍕', 99, 3),
  ('f4', 'Veg Burger', 'Patty + Fries', '🍔', 49, 4),
  ('f5', 'Cold Coffee', 'Chilled', '🥤', 50, 5),
  ('f6', 'Brownie', 'Chocolate warm', '🍰', 45, 6)
ON CONFLICT (id) DO NOTHING;

CREATE SEQUENCE IF NOT EXISTS campus_food_order_number_seq;
WITH numbered AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY created_at, id) AS n
  FROM orders
  WHERE type = 'other'
)
UPDATE orders o
SET order_number = 'order' || LPAD(numbered.n::TEXT, 3, '0')
FROM numbered
WHERE numbered.id = o.id;
SELECT setval('campus_food_order_number_seq', GREATEST((
  SELECT COUNT(*) FROM orders WHERE type = 'other'
), 1), (SELECT COUNT(*) > 0 FROM orders WHERE type = 'other'));

ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE orders ADD CONSTRAINT orders_status_check
  CHECK (status IN ('pending', 'preparing', 'ready', 'completed', 'rejected', 'paid', 'partial', 'refunded', 'cancelled'));
ALTER TABLE print_requests DROP CONSTRAINT IF EXISTS print_requests_status_check;
ALTER TABLE print_requests ADD CONSTRAINT print_requests_status_check
  CHECK (status IN ('pending', 'processing', 'ready', 'completed', 'rejected', 'cancelled'));

CREATE OR REPLACE FUNCTION enforce_single_admin_and_owner()
RETURNS TRIGGER AS $$
BEGIN
  IF (SELECT COUNT(*) FROM users WHERE role = 'admin') <> 1
     OR (SELECT COUNT(*) FROM admins) <> 1
     OR NOT EXISTS (SELECT 1 FROM admins a JOIN users u ON u.id = a.id WHERE u.role = 'admin') THEN
    RAISE EXCEPTION 'Exactly one admin account and profile must exist' USING ERRCODE = '23514';
  END IF;

  IF EXISTS (SELECT 1 FROM users u LEFT JOIN owners p ON p.id = u.id WHERE u.role = 'owner' AND p.id IS NULL)
     OR EXISTS (SELECT 1 FROM owners p LEFT JOIN users u ON u.id = p.id WHERE u.id IS NULL OR u.role <> 'owner')
     OR (SELECT COUNT(*) FROM users WHERE role = 'owner') > 1
     OR (SELECT COUNT(*) FROM owners) > 1 THEN
    RAISE EXCEPTION 'Owner account and profile must match' USING ERRCODE = '23514';
  END IF;

  IF EXISTS (SELECT 1 FROM users u LEFT JOIN canteen_owners p ON p.id = u.id WHERE u.role = 'canteen_owner' AND p.id IS NULL)
     OR EXISTS (SELECT 1 FROM canteen_owners p LEFT JOIN users u ON u.id = p.id WHERE u.id IS NULL OR u.role <> 'canteen_owner')
     OR (SELECT COUNT(*) FROM users WHERE role = 'canteen_owner') > 1
     OR (SELECT COUNT(*) FROM canteen_owners) > 1 THEN
    RAISE EXCEPTION 'Canteen owner account and profile must match' USING ERRCODE = '23514';
  END IF;

  IF EXISTS (SELECT 1 FROM users u LEFT JOIN xerox_owners p ON p.id = u.id WHERE u.role = 'xerox_owner' AND p.id IS NULL)
     OR EXISTS (SELECT 1 FROM xerox_owners p LEFT JOIN users u ON u.id = p.id WHERE u.id IS NULL OR u.role <> 'xerox_owner')
     OR (SELECT COUNT(*) FROM users WHERE role = 'xerox_owner') > 1
     OR (SELECT COUNT(*) FROM xerox_owners) > 1 THEN
    RAISE EXCEPTION 'Xerox owner account and profile must match' USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS canteen_owners_singleton_profile_check ON canteen_owners;
CREATE CONSTRAINT TRIGGER canteen_owners_singleton_profile_check
AFTER INSERT OR UPDATE OR DELETE ON canteen_owners DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION enforce_single_admin_and_owner();
DROP TRIGGER IF EXISTS xerox_owners_singleton_profile_check ON xerox_owners;
CREATE CONSTRAINT TRIGGER xerox_owners_singleton_profile_check
AFTER INSERT OR UPDATE OR DELETE ON xerox_owners DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION enforce_single_admin_and_owner();

INSERT INTO schema_migrations (name) VALUES ('009_service_owners_and_order_numbers.sql')
ON CONFLICT (name) DO NOTHING;
