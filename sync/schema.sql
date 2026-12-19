CREATE TABLE IF NOT EXISTS acervo_snapshot (
  id integer PRIMARY KEY CHECK (id = 1),
  revision uuid NOT NULL,
  total integer NOT NULL CHECK (total > 0),
  synced_at timestamptz NOT NULL DEFAULT now(),
  payload jsonb NOT NULL,
  CHECK ((CASE payload->>'app'
    WHEN 'libra' THEN jsonb_array_length(payload->'books')
    WHEN 'muv' THEN jsonb_array_length(payload->'movies')
  END = total) IS TRUE)
);
