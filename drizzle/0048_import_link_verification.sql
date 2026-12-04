INSERT INTO app_settings(key,value,updated_at) SELECT 'import_check_report:2026-10-02',report,strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM (WITH expected AS MATERIALIZED (
 SELECT json_extract(j.value,'$.sourceId') AS source_id, j.value AS record FROM app_settings src,json_each(src.value) j WHERE src.key LIKE 'import_check_source:2026-09-29:%'
), studentRows AS MATERIALIZED (
 SELECT id,COALESCE(NULLIF(CAST(json_extract(data,'$.legacySourceId') AS TEXT),''),CASE WHEN id LIKE 'degener:student:%' THEN substr(id,17) ELSE NULL END) AS source_id,status FROM students
), actual AS MATERIALIZED (SELECT id,source_id FROM studentRows WHERE source_id IS NOT NULL UNION SELECT st.id,ls.source_key AS source_id FROM legacy_snapshots ls JOIN studentRows st ON st.id=ls.linked_id WHERE ls.kind='student' AND ls.linked_id<>''), counts AS MATERIALIZED (SELECT source_id,COUNT(*) AS n FROM actual WHERE source_id IS NOT NULL GROUP BY source_id)
SELECT json_object(
 'checkedAt',strftime('%Y-%m-%dT%H:%M:%fZ','now'),
 'exportTotal',(SELECT COUNT(*) FROM expected),
 'appTotal',(SELECT COUNT(*) FROM studentRows),
 'appActive',(SELECT COUNT(*) FROM studentRows WHERE status='aktiv'),
 'matched',(SELECT COUNT(*) FROM expected e JOIN counts c ON c.source_id=e.source_id WHERE c.n=1),
 'mergedSourceRows',(SELECT COUNT(*) FROM expected e JOIN counts c ON c.source_id=e.source_id WHERE c.n=1)-(SELECT COUNT(DISTINCT a.id) FROM actual a JOIN expected e ON e.source_id=a.source_id),
 'missing',json((SELECT COALESCE(json_group_array(json(e.record)),'[]') FROM expected e LEFT JOIN counts c ON c.source_id=e.source_id WHERE c.source_id IS NULL)),
 'duplicateAssignments',json((SELECT COALESCE(json_group_array(json_object('sourceId',c.source_id,'count',c.n,'studentIds',json((SELECT json_group_array(a.id) FROM actual a WHERE a.source_id=c.source_id)))),'[]') FROM counts c JOIN expected e ON e.source_id=c.source_id WHERE c.n>1)),
 'invalidSnapshots',json((SELECT COALESCE(json_group_array(json_object('sourceId',source_key,'runId',run_id,'firstName',json_extract(payload,'$.Vorname'),'lastName',json_extract(payload,'$.Name'),'birthDate',json_extract(payload,'$.Geburtstag'),'sourceStudentNo',json_extract(payload,'$.Schuelernummer'))),'[]') FROM legacy_snapshots WHERE kind='invalidStudent')),
 'unlinkedSnapshots',json((SELECT COALESCE(json_group_array(json_object('sourceId',source_key,'firstName',json_extract(payload,'$.Vorname'),'lastName',json_extract(payload,'$.Name'))),'[]') FROM legacy_snapshots WHERE kind='student' AND linked_id='')),
 'runs',json((SELECT COALESCE(json_group_array(json_object('id',id,'status',status,'totalRows',total_rows,'createdCount',created_count,'duplicateCount',duplicate_count,'invalidCount',invalid_count)),'[]') FROM import_runs WHERE type='full_export'))
) AS report) WHERE true ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at;
--> statement-breakpoint
INSERT INTO app_settings(key,value,updated_at) SELECT 'import_check_00summary:2026-10-02',json_set(json_remove(value,'$.missing','$.unlinkedSnapshots','$.runs'),'$.missingCount',json_array_length(value,'$.missing'),'$.missingIds',json((SELECT json_group_array(json_extract(j.value,'$.sourceId')) FROM json_each(app_settings.value,'$.missing') j)),'$.unlinkedCount',json_array_length(value,'$.unlinkedSnapshots')),updated_at FROM app_settings WHERE key='import_check_report:2026-10-02' ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at;
