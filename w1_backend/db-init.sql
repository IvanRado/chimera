DO $$ BEGIN
    CREATE TYPE list_entry_status AS ENUM ('pending', 'in_progress', 'completed');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS list_entries (
    uuid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entry VARCHAR(64) NOT NULL,
    status list_entry_status NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
