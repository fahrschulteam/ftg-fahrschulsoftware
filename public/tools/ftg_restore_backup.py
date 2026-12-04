#!/usr/bin/env python3
"""FTG: verify an archive and restore ONLY into a new local directory.
Usage: python ftg_restore_backup.py BACKUP.zip NEW_DIRECTORY
No network, no sending, no production restore, no overwrite.
"""
import collections, hashlib, json, math, re, sqlite3, sys, zipfile
from pathlib import Path


def canonical(value):
    if isinstance(value, dict):
        return '{'+','.join(json.dumps(k,ensure_ascii=False,separators=(',',':'))+':'+canonical(value[k]) for k in sorted(value,key=lambda s:s.encode('utf-16-be','surrogatepass')))+'}'
    if isinstance(value,list): return '['+','.join(map(canonical,value))+']'
    return json.dumps(value,ensure_ascii=False,separators=(',',':'),allow_nan=False)


def quoted(name): return '"'+name.replace('"','""')+'"'

def cell_sql(column):
    c=quoted(column)
    return f"json_array(typeof({c}),CASE typeof({c}) WHEN 'integer' THEN CAST({c} AS TEXT) WHEN 'real' THEN printf('%!.17g',{c}) WHEN 'blob' THEN hex({c}) ELSE {c} END)"

def value(cell):
    if not isinstance(cell,list) or len(cell)!=2: raise ValueError('Invalid typed cell')
    kind,raw=cell
    if kind=='null' and raw is None: return None
    if not isinstance(raw,str): raise ValueError('Invalid typed value')
    if kind=='text': return raw
    if kind=='integer' and re.fullmatch(r'-?\d+',raw):
        n=int(raw)
        if -9223372036854775808<=n<=9223372036854775807: return n
    if kind=='real' and re.fullmatch(r'(?:-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|-?Inf)',raw): return float(raw)
    if kind=='blob' and re.fullmatch(r'(?:[0-9A-Fa-f]{2})*',raw): return bytes.fromhex(raw)
    raise ValueError('Unsupported typed cell')


def restore(archive,output):
    archive=Path(archive).resolve();output=Path(output).resolve()
    if output.exists(): raise ValueError('Target exists. Choose a NEW directory; nothing is overwritten.')
    with zipfile.ZipFile(archive) as z:
        names=z.namelist()
        if len(names)!=len(set(names)) or len(names)>10002 or 'manifest.json' not in names or 'database.json' not in names: raise ValueError('Archive incomplete or duplicate paths')
        if any(not re.fullmatch(r'(?:database\.json|manifest\.json|objects/\d{6}\.bin|data/\d{6}\.json)',n) for n in names): raise ValueError('Unexpected or unsafe archive path')
        if sum(i.file_size for i in z.infolist())>1024**3 or any(i.file_size>32*1024**2 for i in z.infolist()): raise ValueError('Archive exceeds limits')
        m=json.loads(z.read('manifest.json').decode('utf-8'));checksum=m.pop('manifestSha256',None)
        if m.get('format')!='ftg-backup-archive' or m.get('version')!=1 or m.get('complete') is not True or hashlib.sha256(canonical(m).encode('utf-8')).hexdigest()!=checksum: raise ValueError('Invalid manifest checksum or incomplete backup')
        entries=m.get('entries');paths=[e['path'] for e in entries]
        if len(paths)!=len(set(paths)) or set(names)!=set(paths)|{'manifest.json'}: raise ValueError('Unexpected/missing archive entries')
        keys=[e['key'] for e in entries if 'key' in e]
        if len(keys)!=len(set(keys)): raise ValueError('Duplicate object keys')
        for e in entries:
            h=hashlib.sha256();size=0
            with z.open(e['path']) as f:
                while chunk:=f.read(1024*1024): h.update(chunk);size+=len(chunk)
            if size!=e['size'] or h.hexdigest()!=e['sha256']: raise ValueError('Entry checksum mismatch: '+e['path'])
        if z.getinfo('database.json').file_size>16*1024**2: raise ValueError('Database export exceeds limits')
        dbdata=json.loads(z.read('database.json').decode('utf-8'))
        if dbdata.get('format')!='ftg-database-backup' or dbdata.get('version')!=2 or dbdata.get('consistency')!='paged-two-pass-verified-not-atomic': raise ValueError('Unexpected database format')
        tables=dbdata['tables'];schema=dbdata['schema']
        if len(tables)>95 or len({t['name'] for t in tables})!=len(tables): raise ValueError('Unexpected table inventory')
        if {s['name'] for s in schema if s['type']=='table'}!={t['name'] for t in tables}: raise ValueError('Table inventory differs from schema')
        if sorted((t['name'],t['rowCount']) for t in tables)!=sorted((t['name'],t['rows']) for t in m['tables']): raise ValueError('Table row counts differ from manifest')
        data_entries={e['path']:e for e in entries if e['path'].startswith('data/')}
        for t in tables:
            t['parts']=[e['path'] for e in entries if e['path'].startswith('data/') and e.get('metadata',{}).get('table')==t['name']]
        partpaths=[p for t in tables for p in t['parts']]
        if len(partpaths)!=len(set(partpaths)) or set(partpaths)!={n for n in names if n.startswith('data/')}: raise ValueError('Table parts missing or duplicated')
        def parts(t):
            offset=0
            for p in t['parts']:
                d=json.loads(z.read(p).decode('utf-8'))
                if d.get('table')!=t['name'] or d.get('offset')!=offset or not isinstance(d.get('rows'),list): raise ValueError('Wrong table part order')
                expected=data_entries[p].get('metadata',{}).get('count',0)
                if data_entries[p]['metadata'].get('offset')!=offset or expected>dbdata['rowsPerPart'] or offset+expected>t['rowCount'] or len(d['rows'])!=expected or not expected: raise ValueError('Part row count mismatch')
                yield offset,d['rows']
                offset+=len(d['rows'])
            if offset!=t['rowCount']: raise ValueError('Table rows missing')
        output.mkdir(parents=False,exist_ok=False)
        db=sqlite3.connect(output/'ftg-local.sqlite')
        try:
            db.execute('PRAGMA foreign_keys=OFF')
            # Do not let any schema text attach or access another database/file.
            def authorize(action,a,b,database,trigger):
                if action in (sqlite3.SQLITE_ATTACH,sqlite3.SQLITE_DETACH): return sqlite3.SQLITE_DENY
                if action==sqlite3.SQLITE_FUNCTION and str(b).lower() in ('load_extension','readfile','writefile'): return sqlite3.SQLITE_DENY
                if action==sqlite3.SQLITE_PRAGMA and a not in ('foreign_key_check','integrity_check'): return sqlite3.SQLITE_DENY
                return sqlite3.SQLITE_OK
            db.set_authorizer(authorize)
            for s in schema:
                if s['type']=='table':
                    if not re.match(r'^CREATE\s+TABLE\b',s['sql'],re.I): raise ValueError('Unsupported table definition')
                    db.execute(s['sql'])
            for t in tables:
                columns=t['columns'];rowid=t['rowid'];all_names=([rowid] if rowid else [])+[c['name'] for c in columns]
                writable=([0] if rowid else [])+[i+(1 if rowid else 0) for i,c in enumerate(columns) if c.get('hidden',0)==0]
                insert='INSERT INTO '+quoted(t['name'])+'('+','.join(quoted(all_names[i]) for i in writable)+') VALUES('+','.join('?' for _ in writable)+')'
                for offset,rows in parts(t):
                    for raw in rows:
                        cells=json.loads(raw)
                        if len(cells)!=len(all_names): raise ValueError('Column count mismatch')
                        db.execute(insert,[value(cells[i]) for i in writable])
            if dbdata['sequences']:
                db.execute('DELETE FROM sqlite_sequence')
                for s in dbdata['sequences']: db.execute('INSERT INTO sqlite_sequence(name,seq) VALUES(?,?)',(s['name'],int(s['seq'])))
            # Indexes/views/triggers are restored after inserting the source data.
            for kind in ('index','view','trigger'):
                for s in schema:
                    if s['type']==kind:
                        expected=r'^CREATE\s+(?:UNIQUE\s+)?'+kind+r'\b'
                        if not re.match(expected,s['sql'],re.I): raise ValueError('Unsupported schema object')
                        db.execute(s['sql'])
            db.commit()
            verified=[]
            for t in tables:
                columns=([t['rowid']] if t['rowid'] else [])+[c['name'] for c in t['columns']]
                order=quoted(t['rowid']) if t['rowid'] else ','.join(quoted(c['name']) for c in sorted(t['columns'],key=lambda c:c['pk']) if c['pk'])
                q='SELECT json_array('+','.join(cell_sql(c) for c in columns)+') FROM '+quoted(t['name'])+' ORDER BY '+order+' LIMIT ? OFFSET ?'
                for offset,rows in parts(t):
                    expected=[canonical(json.loads(r)) for r in rows]
                    actual=[canonical(json.loads(r[0])) for r in db.execute(q,(len(rows),offset))]
                    if actual!=expected: raise ValueError('Restored values differ in '+t['name'])
                verified.append({'name':t['name'],'rows':t['rowCount'],'allValuesVerified':True})
            integrity=[r[0] for r in db.execute('PRAGMA integrity_check')]
            if integrity!=['ok']: raise ValueError('SQLite integrity check failed')
            fk=[dict(zip(('table','rowid','parent','fkid'),r)) for r in db.execute('PRAGMA foreign_key_check')]
            if sorted(map(canonical,fk))!=sorted(map(canonical,dbdata.get('foreignKeyIssues',[]))): raise ValueError('Foreign key issues differ from source')
            actual_schema=[dict(zip(('type','name','tbl_name','sql'),r)) for r in db.execute("SELECT type,name,tbl_name,sql FROM sqlite_schema WHERE sql IS NOT NULL AND substr(name,1,7)<>'sqlite_' AND substr(name,1,4)<>'_cf_' ORDER BY type,name")]
            if actual_schema!=schema: raise ValueError('Restored schema differs from source')
        finally: db.close()
        for e in entries:
            if e['path']=='database.json': continue
            dest=output/e['path'];dest.parent.mkdir(exist_ok=True)
            with z.open(e['path']) as source,dest.open('xb') as target:
                while chunk:=source.read(1024*1024): target.write(chunk)
        (output/'manifest.json').write_bytes(z.read('manifest.json'))
        report={'format':'ftg-local-restore-test','version':1,'complete':True,'archiveSha256':hashlib.file_digest(archive.open('rb'),'sha256').hexdigest(),'tables':verified,'tableCount':len(tables),'rowCount':sum(t['rowCount'] for t in tables),'filesVerified':len(keys),'sourceForeignKeyIssues':len(dbdata.get('foreignKeyIssues',[])),'integrity':'ok','productionModified':False,'migrationReady':False,'limits':m['excluded']+['Offline-Wiederherstellung; kein Test der laufenden App, keine D1/R2-atomare Momentaufnahme.']}
        (output/'Wiederherstellung-Pruefergebnis.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
        return report

if __name__=='__main__':
    try:
        if len(sys.argv)!=3: raise ValueError('Usage: python ftg_restore_backup.py BACKUP.zip NEW_DIRECTORY')
        r=restore(sys.argv[1],sys.argv[2]);print(json.dumps({k:r[k] for k in ('complete','tableCount','rowCount','filesVerified','integrity','productionModified','migrationReady')}))
    except Exception as e:
        print('RESTORE TEST FAILED: '+str(e),file=sys.stderr);sys.exit(1)
