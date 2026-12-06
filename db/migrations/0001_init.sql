-- Commit v1: a single private owner, a fixed home tab (the journal), goal
-- tabs, and entries. Streaks are never stored: they are computed from the
-- days that have entries (lib/streak.ts), so they cannot drift.

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Stored trimmed and lowercased so sign-in is case-insensitive.
  email text NOT NULL UNIQUE CHECK (email = lower(btrim(email)) AND email <> ''),
  name text,
  -- bcrypt hash (see lib/server/auth/users.ts); never the password itself.
  password_hash text NOT NULL,
  -- IANA time zone that decides which calendar day an entry counts for.
  timezone text NOT NULL DEFAULT 'UTC' CHECK (timezone <> ''),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE tabs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  -- 'home' is the fixed journal tab (one per user); 'goal' tabs are added by the owner.
  kind text NOT NULL CHECK (kind IN ('home', 'goal')),
  -- Branch-like name used in URLs, e.g. 'morning-run'.
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 40),
  name text NOT NULL CHECK (btrim(name) <> '' AND length(name) <= 60),
  icon text NOT NULL DEFAULT '' CHECK (length(icon) <= 16),
  color text NOT NULL CHECK (color ~ '^#[0-9A-F]{6}$'),
  -- What counts as a commit for this goal (free text).
  rule text NOT NULL DEFAULT '' CHECK (length(rule) <= 280),
  -- Local time after which an unlogged day shows as at risk; NULL means no nudge.
  nudge_time time,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, slug),
  UNIQUE (id, user_id)
);

CREATE UNIQUE INDEX tabs_one_home_per_user ON tabs (user_id) WHERE kind = 'home';

CREATE TABLE entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  tab_id uuid NOT NULL,
  -- The owner's local calendar day the entry counts for.
  local_date date NOT NULL,
  description text CHECK (description IS NULL OR (btrim(description) <> '' AND length(description) <= 280)),
  note text CHECK (note IS NULL OR (btrim(note) <> '' AND length(note) <= 10000)),
  has_photo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  -- An entry can be any mix of photo, description, and note, but never empty.
  CHECK (description IS NOT NULL OR note IS NOT NULL OR has_photo),
  -- Same owner as its tab, so an entry can never be attached to someone else's tab.
  FOREIGN KEY (tab_id, user_id) REFERENCES tabs (id, user_id) ON DELETE CASCADE,
  UNIQUE (id, user_id)
);

CREATE INDEX entries_tab_day_idx ON entries (tab_id, local_date DESC, created_at DESC);
CREATE INDEX entries_user_idx ON entries (user_id, local_date);

-- Photos live in Postgres (bytea) next to their entry, capped at 3 MiB each
-- (see lib/server/photos.ts and the README).
CREATE TABLE photos (
  entry_id uuid PRIMARY KEY,
  user_id uuid NOT NULL,
  content_type text NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp', 'image/gif')),
  byte_size integer NOT NULL CHECK (byte_size > 0 AND byte_size <= 3145728),
  data bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (entry_id, user_id) REFERENCES entries (id, user_id) ON DELETE CASCADE
);

-- In-app notifications are derived from streak state (lib/notices.ts); only
-- "read" marks are stored, keyed by the notice's stable key.
CREATE TABLE notice_reads (
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  key text NOT NULL CHECK (length(key) <= 200),
  read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key)
);
