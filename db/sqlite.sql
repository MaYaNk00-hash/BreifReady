CREATE TRIGGER IF NOT EXISTS br_records_immutable_delete BEFORE DELETE ON br_records
BEGIN SELECT RAISE(ABORT,'Records are append-only'); END;
DROP TRIGGER IF EXISTS br_records_immutable_update;
CREATE TRIGGER br_records_immutable_update BEFORE UPDATE ON br_records
WHEN NEW.project_id<>OLD.project_id OR NEW.id<>OLD.id OR NEW.kind<>OLD.kind OR NEW.ordinal<>OLD.ordinal
 OR (OLD.kind IN ('history','clarifications') AND NEW.body<>OLD.body)
 OR (OLD.kind='notices' AND json_remove(NEW.body,'$.ack','$.termination')<>json_remove(OLD.body,'$.ack','$.termination'))
 OR (OLD.kind='versions' AND json_remove(NEW.body,'$.status','$.approvals')<>json_remove(OLD.body,'$.status','$.approvals'))
BEGIN SELECT RAISE(ABORT,'Record content is immutable'); END;

CREATE TRIGGER IF NOT EXISTS br_project_source_immutable BEFORE UPDATE ON br_projects
WHEN NEW.id<>OLD.id OR NEW.freelancer_id<>OLD.freelancer_id OR NEW.created_at<>OLD.created_at OR NEW.review_json<>OLD.review_json OR NEW.drafts_json IS NOT OLD.drafts_json OR (OLD.client_id IS NOT NULL AND NEW.client_id IS NOT OLD.client_id)
BEGIN SELECT RAISE(ABORT,'Project source and participant identity are immutable'); END;
