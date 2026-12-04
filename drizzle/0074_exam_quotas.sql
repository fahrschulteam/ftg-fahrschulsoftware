ALTER TABLE exam_plans ADD COLUMN capacity_minutes INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE exam_plans ADD COLUMN published INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TRIGGER exam_quota_insert BEFORE INSERT ON exam_plan_candidates BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM exam_plans WHERE id=NEW.plan_id AND status!='abgeschlossen') THEN RAISE(ABORT,'exam_closed') END;
 SELECT CASE WHEN (SELECT exam_type FROM exam_plans WHERE id=NEW.plan_id)='theoretisch' AND (SELECT COUNT(*) FROM exam_plan_candidates WHERE plan_id=NEW.plan_id)>=(SELECT capacity FROM exam_plans WHERE id=NEW.plan_id) THEN RAISE(ABORT,'exam_capacity') END;
 SELECT CASE WHEN (SELECT exam_type FROM exam_plans WHERE id=NEW.plan_id)='praktisch' AND (SELECT capacity_minutes FROM exam_plans WHERE id=NEW.plan_id)>0 AND (SELECT COALESCE(SUM(duration_minutes),0) FROM exam_plan_candidates WHERE plan_id=NEW.plan_id)+NEW.duration_minutes>(SELECT capacity_minutes FROM exam_plans WHERE id=NEW.plan_id) THEN RAISE(ABORT,'exam_minutes') END;
END;
--> statement-breakpoint
CREATE TRIGGER exam_quota_candidate_update BEFORE UPDATE OF duration_minutes ON exam_plan_candidates BEGIN
 SELECT CASE WHEN (SELECT exam_type FROM exam_plans WHERE id=NEW.plan_id)='praktisch' AND (SELECT capacity_minutes FROM exam_plans WHERE id=NEW.plan_id)>0 AND (SELECT COALESCE(SUM(duration_minutes),0) FROM exam_plan_candidates WHERE plan_id=NEW.plan_id AND id!=OLD.id)+NEW.duration_minutes>(SELECT capacity_minutes FROM exam_plans WHERE id=NEW.plan_id) THEN RAISE(ABORT,'exam_minutes') END;
END;
--> statement-breakpoint
CREATE TRIGGER exam_quota_plan_update BEFORE UPDATE OF capacity,capacity_minutes,exam_type ON exam_plans BEGIN
 SELECT CASE WHEN NEW.exam_type!=OLD.exam_type AND EXISTS(SELECT 1 FROM exam_plan_candidates WHERE plan_id=OLD.id) THEN RAISE(ABORT,'exam_type_locked') END;
 SELECT CASE WHEN NEW.exam_type='theoretisch' AND NEW.capacity<(SELECT COUNT(*) FROM exam_plan_candidates WHERE plan_id=OLD.id) THEN RAISE(ABORT,'exam_capacity') END;
 SELECT CASE WHEN NEW.exam_type='praktisch' AND NEW.capacity_minutes>0 AND NEW.capacity_minutes<(SELECT COALESCE(SUM(duration_minutes),0) FROM exam_plan_candidates WHERE plan_id=OLD.id) THEN RAISE(ABORT,'exam_minutes') END;
END;

--> statement-breakpoint
CREATE TRIGGER exam_time_insert BEFORE INSERT ON exam_plan_candidates WHEN (SELECT exam_type FROM exam_plans WHERE id=NEW.plan_id)='praktisch' BEGIN
 SELECT CASE WHEN NEW.duration_minutes<=0 OR length(NEW.start_time)!=5 OR NEW.start_time<(SELECT start_time FROM exam_plans WHERE id=NEW.plan_id) OR (CAST(substr(NEW.start_time,1,2) AS INTEGER)*60+CAST(substr(NEW.start_time,4,2) AS INTEGER)+NEW.duration_minutes)>(SELECT CAST(substr(start_time,1,2) AS INTEGER)*60+CAST(substr(start_time,4,2) AS INTEGER)+capacity_minutes FROM exam_plans WHERE id=NEW.plan_id) THEN RAISE(ABORT,'exam_minutes') END;
END;
--> statement-breakpoint
CREATE TRIGGER exam_time_update BEFORE UPDATE OF start_time,duration_minutes ON exam_plan_candidates WHEN (SELECT exam_type FROM exam_plans WHERE id=NEW.plan_id)='praktisch' AND (SELECT capacity_minutes FROM exam_plans WHERE id=NEW.plan_id)>0 BEGIN
 SELECT CASE WHEN NEW.duration_minutes<=0 OR length(NEW.start_time)!=5 OR NEW.start_time<(SELECT start_time FROM exam_plans WHERE id=NEW.plan_id) OR (CAST(substr(NEW.start_time,1,2) AS INTEGER)*60+CAST(substr(NEW.start_time,4,2) AS INTEGER)+NEW.duration_minutes)>(SELECT CAST(substr(start_time,1,2) AS INTEGER)*60+CAST(substr(start_time,4,2) AS INTEGER)+capacity_minutes FROM exam_plans WHERE id=NEW.plan_id) THEN RAISE(ABORT,'exam_minutes') END;
END;
