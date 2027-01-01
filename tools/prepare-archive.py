"""Prepare local caches from v2026.06. Original survey tables stay local."""
import concurrent.futures as cf
import hashlib
import json
from pathlib import Path
import sqlite3
import sys
import pyarrow.parquet as pq
import shapely as sh
import numpy as np

def prepare(task):
    root,i,row=task
    p=root/'village'/row['file']
    out=root/'cache'/f'{i:02}.sqlite'
    if out.exists():return
    if not p.exists():return
    with p.open('rb') as f:
        if hashlib.file_digest(f,'sha256').hexdigest()!=row['sha256']:raise ValueError(p)
    db=sqlite3.connect(out.with_suffix('.partial'))
    db.execute('drop table if exists features')
    db.execute('create table features(i integer primary key,attrs text,x real,y real,g blob)')
    pf=pq.ParquetFile(p)
    seq=0
    for batch in pf.iter_batches(batch_size=1024,use_threads=False):
        geoms=sh.from_wkb(batch.column('geometry').to_pylist(),on_invalid='fix')
        # Pre-simplify survey vertices before any unions. Retain small components.
        slim=sh.simplify(geoms,.000070,preserve_topology=False)
        mask=sh.is_empty(slim)|sh.is_missing(slim)|(sh.area(slim)<sh.area(geoms)*.92)
        slim[mask]=sh.simplify(geoms[mask],.000012,preserve_topology=True)
        bad=~sh.is_valid(slim)
        if np.any(bad):slim[bad]=sh.buffer(slim[bad],0)
        points=sh.point_on_surface(slim)
        fields=batch.select([n for n in batch.schema.names if n not in ('geometry','bbox')]).to_pylist()
        db.executemany('insert into features values(?,?,?,?,?)',
               [(seq+k,json.dumps(obj,ensure_ascii=False,separators=(',',':')),float(x),float(y),b)
               for k,(obj,x,y,b) in enumerate(zip(fields,sh.get_x(points),sh.get_y(points),sh.to_wkb(slim))) if np.isfinite(x) and np.isfinite(y)])
        seq+=len(batch)
        db.commit()
    db.close()
    if seq!=row['feature_count']:raise ValueError(i)
    out.with_suffix('.partial').replace(out)
    print('ready',i,seq,flush=True)

if __name__=='__main__':
    root=Path(sys.argv[1])
    manifest=(root/'manifest.json').read_bytes()
    if hashlib.sha256(manifest).hexdigest()!='3e743d5ba2d6bc503721c5239a436717b7170984132477529262b97baccb1367':
        raise ValueError('Expected the v2026.06 manifest')
    rows=json.loads(manifest)['artifacts']
    (root/'cache').mkdir(exist_ok=True)
    jobs=[(root,i,o) for i,o in enumerate(rows) if (root/'village'/o['file']).exists()]
    with cf.ProcessPoolExecutor(3) as pool:list(pool.map(prepare,jobs))
