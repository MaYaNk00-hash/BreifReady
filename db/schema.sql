CREATE TABLE IF NOT EXISTS br_accounts (
 id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
 auth_source TEXT NOT NULL CHECK(auth_source IN ('local','supabase')),
 salt TEXT, password_hash TEXT, created_at TEXT NOT NULL,
 CHECK ((auth_source='local' AND salt IS NOT NULL AND password_hash IS NOT NULL) OR
        (auth_source='supabase' AND salt IS NULL AND password_hash IS NULL))
);
CREATE TABLE IF NOT EXISTS br_sessions (
 hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES br_accounts(id) ON DELETE CASCADE,
 expires_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS br_sessions_expiry ON br_sessions(expires_at);
CREATE TABLE IF NOT EXISTS br_projects (
 id TEXT PRIMARY KEY, freelancer_id TEXT NOT NULL REFERENCES br_accounts(id),
 client_id TEXT REFERENCES br_accounts(id), title TEXT NOT NULL, created_at TEXT NOT NULL,
 closed INTEGER NOT NULL DEFAULT 0 CHECK(closed IN (0,1)),
 revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0),
 active_version TEXT, pending_version TEXT, invite_hash TEXT, invite_expiry BIGINT,
 review_json TEXT NOT NULL, drafts_json TEXT,
 CHECK(client_id IS NULL OR client_id<>freelancer_id),
 CHECK((invite_hash IS NULL AND invite_expiry IS NULL) OR (invite_hash IS NOT NULL AND invite_expiry IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS br_projects_freelancer ON br_projects(freelancer_id);
CREATE INDEX IF NOT EXISTS br_projects_client ON br_projects(client_id);
CREATE TABLE IF NOT EXISTS br_records (
 project_id TEXT NOT NULL REFERENCES br_projects(id) ON DELETE CASCADE, id TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('clarifications','versions','milestones','notices','history')),
 ordinal INTEGER NOT NULL CHECK(ordinal>0), body TEXT NOT NULL,
 PRIMARY KEY(project_id,id), UNIQUE(project_id,kind,ordinal)
);
CREATE INDEX IF NOT EXISTS br_records_project_kind ON br_records(project_id,kind,ordinal);
CREATE TABLE IF NOT EXISTS br_rate_limits (
 key TEXT PRIMARY KEY, expires_at BIGINT NOT NULL, count INTEGER NOT NULL CHECK(count>0)
);
CREATE INDEX IF NOT EXISTS br_rate_limits_expiry ON br_rate_limits(expires_at);
CREATE TABLE IF NOT EXISTS br_schema_version (version INTEGER PRIMARY KEY);
INSERT INTO br_schema_version(version) VALUES(1) ON CONFLICT DO NOTHING;
