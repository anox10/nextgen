ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY;

DELETE FROM schema_migrations
WHERE name IN ('001_school_roles', '002_singleton_profiles');

INSERT INTO schema_migrations (name) VALUES ('003_migration_bookkeeping.sql')
ON CONFLICT (name) DO NOTHING;
