CREATE OR REPLACE FUNCTION enforce_single_admin_and_owner()
RETURNS TRIGGER AS $$
BEGIN
  IF (SELECT COUNT(*) FROM users WHERE role = 'admin') <> 1
     OR (SELECT COUNT(*) FROM admins) <> 1
     OR NOT EXISTS (
       SELECT 1 FROM admins a JOIN users u ON u.id = a.id
       WHERE u.role = 'admin'
     ) THEN
    RAISE EXCEPTION 'Exactly one admin account and profile must exist' USING ERRCODE = '23514';
  END IF;

  IF (SELECT COUNT(*) FROM users WHERE role = 'owner') > 1
     OR (SELECT COUNT(*) FROM owners) > 1
     OR EXISTS (
       SELECT 1 FROM users u LEFT JOIN owners o ON o.id = u.id
       WHERE u.role = 'owner' AND o.id IS NULL
     )
     OR EXISTS (
       SELECT 1 FROM owners o LEFT JOIN users u ON u.id = o.id
       WHERE u.id IS NULL OR u.role <> 'owner'
     ) THEN
    RAISE EXCEPTION 'At most one matching owner account and profile may exist' USING ERRCODE = '23514';
  END IF;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

INSERT INTO schema_migrations (name) VALUES ('004_optional_owner.sql')
ON CONFLICT (name) DO NOTHING;
