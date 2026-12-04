ALTER TABLE exam_plans ADD COLUMN slots TEXT NOT NULL DEFAULT '[]';
--> statement-breakpoint
ALTER TABLE exam_plan_candidates ADD COLUMN slot_id TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX idx_exam_candidate_slot ON exam_plan_candidates(plan_id,slot_id);
--> statement-breakpoint
UPDATE exam_plan_candidates SET slot_id=id WHERE plan_id IN (SELECT id FROM exam_plans WHERE exam_type='praktisch');
--> statement-breakpoint
UPDATE exam_plans SET slots=COALESCE((SELECT json_group_array(json_object('id',id,'licenseClass',license_class,'startTime',start_time,'durationMinutes',duration_minutes,'manualStart',json('true'))) FROM (SELECT * FROM exam_plan_candidates WHERE plan_id=exam_plans.id ORDER BY position)), '[]') WHERE exam_type='praktisch';
--> statement-breakpoint
UPDATE exam_plans SET capacity_minutes=MAX(capacity_minutes,COALESCE((SELECT MAX(CAST(substr(start_time,1,2) AS INTEGER)*60+CAST(substr(start_time,4,2) AS INTEGER)+duration_minutes) FROM exam_plan_candidates WHERE plan_id=exam_plans.id),0)-(CAST(substr(start_time,1,2) AS INTEGER)*60+CAST(substr(start_time,4,2) AS INTEGER))) WHERE exam_type='praktisch';
--> statement-breakpoint
CREATE TRIGGER exam_slot_insert BEFORE INSERT ON exam_plan_candidates WHEN NEW.slot_id IS NOT NULL BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM exam_plans p,json_each(p.slots) s WHERE p.id=NEW.plan_id AND json_extract(s.value,'$.id')=NEW.slot_id AND replace(json_extract(s.value,'$.licenseClass'),'_aufstieg','')=NEW.license_class AND json_extract(s.value,'$.startTime')=NEW.start_time AND json_extract(s.value,'$.durationMinutes')=NEW.duration_minutes) THEN RAISE(ABORT,'exam_slot_changed') END;
END;
--> statement-breakpoint
CREATE TRIGGER exam_slot_preserve BEFORE UPDATE OF slots ON exam_plans BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM exam_plan_candidates c WHERE c.plan_id=OLD.id AND c.slot_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM json_each(NEW.slots) s WHERE json_extract(s.value,'$.id')=c.slot_id AND replace(json_extract(s.value,'$.licenseClass'),'_aufstieg','')=c.license_class)) THEN RAISE(ABORT,'exam_slot_assigned') END;
END;

--> statement-breakpoint
CREATE TRIGGER exam_slot_commit BEFORE UPDATE OF updated_at ON exam_plans WHEN json_array_length(NEW.slots)>0 BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM exam_plan_candidates c WHERE c.plan_id=OLD.id AND c.slot_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM json_each(NEW.slots) s WHERE json_extract(s.value,'$.id')=c.slot_id AND json_extract(s.value,'$.startTime')=c.start_time AND json_extract(s.value,'$.durationMinutes')=c.duration_minutes)) THEN RAISE(ABORT,'exam_slot_changed') END;
END;
