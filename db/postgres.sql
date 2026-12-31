-- Run as database owner, not the application role. All browser roles denied.
-- Actor and invite settings are set transaction-locally by the trusted API.
ALTER TABLE br_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE br_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE br_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE br_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE br_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE br_schema_version ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON br_accounts,br_sessions,br_projects,br_records,br_rate_limits,br_schema_version FROM PUBLIC;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN
  EXECUTE 'REVOKE ALL ON br_accounts,br_sessions,br_projects,br_records,br_rate_limits,br_schema_version FROM anon';
 END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN
  EXECUTE 'REVOKE ALL ON br_accounts,br_sessions,br_projects,br_records,br_rate_limits,br_schema_version FROM authenticated';
 END IF;
END $$;
DROP POLICY IF EXISTS br_accounts_api ON br_accounts;
CREATE POLICY br_accounts_api ON br_accounts USING(current_user='briefready_app') WITH CHECK(current_user='briefready_app');
DROP POLICY IF EXISTS br_sessions_api ON br_sessions;
CREATE POLICY br_sessions_api ON br_sessions USING(current_user='briefready_app') WITH CHECK(current_user='briefready_app');
DROP POLICY IF EXISTS br_limits_api ON br_rate_limits;
CREATE POLICY br_limits_api ON br_rate_limits USING(current_user='briefready_app') WITH CHECK(current_user='briefready_app');
DROP POLICY IF EXISTS br_version_api ON br_schema_version;
CREATE POLICY br_version_api ON br_schema_version FOR SELECT USING(current_user='briefready_app');
DROP POLICY IF EXISTS br_project_read ON br_projects;
CREATE POLICY br_project_read ON br_projects FOR SELECT USING (
 current_user='briefready_app' AND (
 freelancer_id=current_setting('briefready.actor_id',true) OR client_id=current_setting('briefready.actor_id',true) OR
 (client_id IS NULL AND invite_hash=current_setting('briefready.invite_hash',true) AND invite_expiry>extract(epoch FROM clock_timestamp())*1000)
 )
);
DROP POLICY IF EXISTS br_project_insert ON br_projects;
CREATE POLICY br_project_insert ON br_projects FOR INSERT WITH CHECK(
 current_user='briefready_app' AND freelancer_id=current_setting('briefready.actor_id',true) AND client_id IS NULL
);
DROP POLICY IF EXISTS br_project_update ON br_projects;
CREATE POLICY br_project_update ON br_projects FOR UPDATE USING(
 current_user='briefready_app' AND (
 freelancer_id=current_setting('briefready.actor_id',true) OR client_id=current_setting('briefready.actor_id',true) OR
 (client_id IS NULL AND invite_hash=current_setting('briefready.invite_hash',true) AND invite_expiry>extract(epoch FROM clock_timestamp())*1000)
 )
) WITH CHECK(current_user='briefready_app' AND (
 freelancer_id=current_setting('briefready.actor_id',true) OR client_id=current_setting('briefready.actor_id',true)
));
DROP POLICY IF EXISTS br_record_access ON br_records;
CREATE POLICY br_record_access ON br_records USING(
 current_user='briefready_app' AND EXISTS(SELECT 1 FROM br_projects p WHERE p.id=project_id)
) WITH CHECK(
 current_user='briefready_app' AND EXISTS(SELECT 1 FROM br_projects p WHERE p.id=project_id AND
 (p.freelancer_id=current_setting('briefready.actor_id',true) OR p.client_id=current_setting('briefready.actor_id',true)))
);
CREATE OR REPLACE FUNCTION br_immutable_record() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Records are append-only'; END IF;
 IF NEW.project_id<>OLD.project_id OR NEW.id<>OLD.id OR NEW.kind<>OLD.kind OR NEW.ordinal<>OLD.ordinal THEN
  RAISE EXCEPTION 'Record identity is immutable';
 END IF;
 IF OLD.kind IN ('history','clarifications') AND NEW.body<>OLD.body THEN RAISE EXCEPTION 'Evidence and history are immutable'; END IF;
 IF OLD.kind='notices' AND (NEW.body::jsonb - 'ack' - 'termination') IS DISTINCT FROM (OLD.body::jsonb - 'ack' - 'termination') THEN RAISE EXCEPTION 'Notice content is immutable'; END IF;
 IF OLD.kind='versions' AND (NEW.body::jsonb - 'status' - 'approvals') IS DISTINCT FROM (OLD.body::jsonb - 'status' - 'approvals') THEN
  RAISE EXCEPTION 'Agreement content is immutable';
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS br_records_immutable ON br_records;
CREATE TRIGGER br_records_immutable BEFORE UPDATE OR DELETE ON br_records FOR EACH ROW EXECUTE FUNCTION br_immutable_record();
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='briefready_app') THEN
  GRANT USAGE ON SCHEMA public TO briefready_app;
  GRANT SELECT,INSERT,UPDATE ON br_accounts,br_projects,br_records TO briefready_app;
  GRANT SELECT,INSERT,UPDATE,DELETE ON br_sessions,br_rate_limits TO briefready_app;
  GRANT SELECT ON br_schema_version TO briefready_app;
 END IF;
END $$;

CREATE OR REPLACE FUNCTION br_immutable_project_source() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.id<>OLD.id OR NEW.freelancer_id<>OLD.freelancer_id OR NEW.created_at<>OLD.created_at OR NEW.review_json<>OLD.review_json OR NEW.drafts_json IS DISTINCT FROM OLD.drafts_json OR (OLD.client_id IS NOT NULL AND NEW.client_id IS DISTINCT FROM OLD.client_id) THEN RAISE EXCEPTION 'Project source and participant identity are immutable'; END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS br_project_source_immutable ON br_projects;
CREATE TRIGGER br_project_source_immutable BEFORE UPDATE ON br_projects FOR EACH ROW EXECUTE FUNCTION br_immutable_project_source();
