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

  IF (SELECT COUNT(*) FROM users WHERE role = 'owner') <> 1
     OR (SELECT COUNT(*) FROM owners) <> 1
     OR NOT EXISTS (
       SELECT 1 FROM owners o JOIN users u ON u.id = o.id
       WHERE u.role = 'owner'
     ) THEN
    RAISE EXCEPTION 'Exactly one owner account and profile must exist' USING ERRCODE = '23514';
  END IF;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS users_singleton_roles_check ON users;
CREATE CONSTRAINT TRIGGER users_singleton_roles_check
AFTER INSERT OR UPDATE OR DELETE ON users
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION enforce_single_admin_and_owner();

DROP TRIGGER IF EXISTS admins_singleton_profile_check ON admins;
CREATE CONSTRAINT TRIGGER admins_singleton_profile_check
AFTER INSERT OR UPDATE OR DELETE ON admins
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION enforce_single_admin_and_owner();

DROP TRIGGER IF EXISTS owners_singleton_profile_check ON owners;
CREATE CONSTRAINT TRIGGER owners_singleton_profile_check
AFTER INSERT OR UPDATE OR DELETE ON owners
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION enforce_single_admin_and_owner();

INSERT INTO schema_migrations (name) VALUES ('002_singleton_profiles.sql')
ON CONFLICT (name) DO NOTHING;
