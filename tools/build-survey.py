"""Create on-demand historical sheets independent of the 2023 directory."""
import gzip
import json
import re
import runpy
import sqlite3
import sys
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import shapely as shp

lib=runpy.run_path(str(Path(__file__).with_name('build-history.py')))
DATA, GRIDS, PROVINCES = (lib[k] for k in ('DATA','GRIDS','PROVINCES'))
OUT=DATA/'survey'
# One consistent sheet per province. Don't stack multiple vintages on top of one another.
PRIMARY={'31':47,'61':41}
PLACE=re.compile(r'[\u3400-\u9fffA-Za-z0-9（）()、-]{1,42}(?:村|村委|居委|委会|街道|社区|乡|镇|嘎查|林场|农场|开发区|居住区|牧场|屯|苏木|小区|办事处|居民区|自然保护区)$')

def build(job):
    root,prov=job
    i=PRIMARY.get(prov,PROVINCES[prov][0])
    field=lib['FIELDS'][i].split()[0]
    cities=[c for c in GRIDS if c.startswith(prov)]
    bounds={}
    district={}
    paths={}
    for city in cities:
        for d,_,_ in lib['load_directory'](city):district[d]=city
        for code,a in lib['root_geo'](city).items():
            if len(code)==6:bounds[code]=lib['mapped_shape'](a['p'],GRIDS[city])
        file=DATA/'history'/(city+'.bin')
        linked=json.loads(gzip.decompress(file.read_bytes())) if file.exists() else {}
        paths[city]={v['p']:code for code,v in linked.items() if v['s']==i and len(code)==12}
    spatial=lib['Spatial'](bounds)
    rows=defaultdict(list)
    with sqlite3.connect(root/'cache'/f'{i:02}.sqlite') as db:
        for rid,attrs,x,y,b in db.execute('select * from features order by i'):
            here={district[d] for d in spatial.at(x,y)}
            if len(here)!=1:continue
            city=next(iter(here))
            g=shp.from_wkb(b)
            try:
                geo=lib['graphic'](g,GRIDS[city])
                if not geo:continue
                # A code here references an existing path, never a guessed affiliation.
                ref=paths[city].get(geo['p'])
                if not ref:
                    geo=lib['graphic'](g,GRIDS[city],True)
                    if not geo:continue
            except shp.errors.GEOSException:continue
            obj=json.loads(attrs)
            name=lib['clean'](obj.get(field))
            # No free-text notes, personal attributes or survey contacts. For
            # unlabeled Shanghai grids use the original non-statistical grid ID.
            if not PLACE.fullmatch(name) or re.search(r'\d{6}',name):
                grid=lib['clean'](obj.get('居委会_')) if i==47 else ''
                name='#'+grid if re.fullmatch(r'\d{6}',grid) else ''
            rows[city].append([name,ref or geo])
    for city in cities:
        dest=OUT/(city+'.bin')
        if rows[city]:
            blob=json.dumps([i,rows[city]],separators=(',',':'),ensure_ascii=False).encode('utf8')
            dest.write_bytes(gzip.compress(blob,compresslevel=6,mtime=0))
        elif dest.exists():dest.unlink()
    print(prov,sum(map(len,rows.values())),flush=True)

if __name__=='__main__':
    OUT.mkdir(exist_ok=True)
    keys=sys.argv[2:] or [k for k in PROVINCES if k!='82']
    with ProcessPoolExecutor(4) as pool:
        list(pool.map(build,[(Path(sys.argv[1]),k) for k in keys]))
