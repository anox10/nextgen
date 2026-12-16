ALTER TABLE print_requests
  ADD COLUMN IF NOT EXISTS document_data BYTEA,
  ADD COLUMN IF NOT EXISTS document_mime_type VARCHAR(100);
