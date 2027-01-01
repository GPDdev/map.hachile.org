"""Build generalized research outlines for the atlas. See data/HISTORY.md."""
import argparse, csv, gzip, hashlib, io, json, math, re, sqlite3, unicodedata
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from collections import Counter, defaultdict
import numpy as np
import shapely as shp

DATA = Path(__file__).resolve().parents[1] / 'data'
GRIDS = json.loads((DATA/'grids.json').read_bytes())
OUT = DATA/'history'
# Manifest rows in v2026.06. Earlier rows in a province have priority.
PROVINCES = {
    '11':[1], '12':[52], '13':[12], '14':[50], '15':[37], '21':[33],
    '22':[32], '23':[18,15,21,13,19], '31':[49,47], '32':[29], '33':[57,56],
    '34':[0], '35':[3], '36':[30,31], '37':[45], '41':[22], '42':[27], '43':[28],
    '44':[5,6,7,8], '45':[9], '46':[11], '50':[2], '51':[51], '52':[10], '53':[55],
    '54':[54], '61':[44,41], '62':[4], '63':[40], '64':[39], '65':[53], '82':[35],
}
# Village name, historical code, town name, county code or name.
FIELDS = {
    0:'CUN_MC CUN XIANG_MC XIAN',1:'XZQMC XZQDM',2:'SQCMC SQCDM XZJMC QXDM',
    3:'XZQMC XZQDM 乡镇级 区县码',4:'村级名 村级码 乡镇名 区县码',
    5:'NAME PAC 乡镇级 区县码',6:'NAME PAC',7:'NAME PAC',8:'NAME PAC',
    9:'XZQMC XZQDM',10:'XZQMC XZQDM XJMC XJDM1',11:'XZQMC XZQDM',
    12:'DJZQMC DJZQDM 乡镇� 区县�_2',13:'NAME',15:'XZQMC XZQDM',
    18:'村名称 村代码 乡名称 县代码',19:'LC_NAME',21:'XZQMC XZQDM',
    22:'村名� 村代� 乡镇�_2 县区�',
    27:'CJGZQYMC - XZJGZQYMC QXJGZQYMC',28:'CJDCQMC CJDCQDM XZXZQMC XJXZQDM',
    29:'NAME ENTIID',30:'XZQMC XZQDM',31:'area_name area_code',
    32:'name code 乡镇名 县区码',33:'CUNMC CUNDM',35:'CNAME',
    37:'NAME AREA_CODE TOWN_NAME COUNTY_COD',39:'村名 村代码 乡镇名 县名',
    40:'XZQMC XZQDM',41:'XZQMC',44:'name',45:'XZQMC code 乡镇名_ 县代码_',
    47:'网格名_ - 所属街_ 所属区_',49:'BLOCK_NAME',50:'村级名 村级码 乡镇名 区县码',
    51:'村级名 村级码 乡镇级 区县码',52:'comname comid StreetName DistID',
    53:'cun_name zldwdm xiang_name xian',54:'name xzqdm',55:'NAME PAC UPNAME',
    56:'sqmc sqbm',57:'村级 村代码 乡镇级 区县码'
}
END = re.compile(r'(?:社区居民委员会|村民委员会|居民委员会|村民委|社区居委会|社区委员会|居委会|村委会|居委|村委|村社区|社区|嘎查委员会|社区服务中心|社区居委|居民区|村民委员|村民委会|居民委|行政村|家属委员会)+$')
NUM = re.compile(r'第(?=[一二三四五六七八九十\d])')
DASH = re.compile(r'\s+')
def clean(text):
    return DASH.sub('',unicodedata.normalize('NFKC', str(text or '')).strip())
def key(text):
    text=NUM.sub('',END.sub('',clean(text)))
    if len(text)>2 and text.endswith('村'):text=text[:-1]
    return text
def townkey(t):
    return re.sub(r'(?:街道(?:办事处|办)?|办事处|镇|乡|苏木)$','',clean(t))
def unique(xs):
    return next(iter(xs)) if len(xs)==1 else None
def shape(g):
    if g.is_empty or g.area<=0:return
    if not g.is_valid:g=g.buffer(0)
    if g.geom_type=='Polygon':return g
    parts=[a for a in shp.get_parts(g) if a.geom_type=='Polygon' and a.area>0]
    if parts:return shp.MultiPolygon(parts)

def graphic(g,grid,coarse=False):
    lon,lat,kx,ky=grid
    g=shp.transform(g,lambda a:(a-[lon,lat])*[kx,ky])
    tol=min(4.5 if coarse else 1.65, max(.35,math.sqrt(g.area)/54))
    reduced=g.simplify(tol,preserve_topology=False)
    if reduced.area<g.area*.91:reduced=g.simplify(tol*.4,preserve_topology=True)
    try:g=shape(shp.set_precision(reduced,1))
    except shp.errors.GEOSException:g=shape(shp.set_precision(reduced.buffer(0),1))
    if not g:return
    polys=[a for a in shp.get_parts(g) if a.area>0]
    main=max(polys,key=lambda v:v.area)
    pt=main.representative_point()
    # Rounded labels may be on a narrow coastal boundary. Prefer an interior point.
    xy=[round(pt.x),round(pt.y)]
    if not shp.contains_xy(main,*xy):
        xy=[round(x) for x in shp.maximum_inscribed_circle(main,tolerance=.5).coords[0]]
    rings=[]
    for part in polys:
        for r in (part.exterior,*part.interiors):
            rings.append('M'+' '.join('%d,%d'%(x,y) for x,y in r.coords[:-1])+'Z')
    return dict(b=list(map(int,g.bounds)), c=xy, p=''.join(rings))

def mapped_shape(p,grid):
    lon,lat,kx,ky=grid
    lines=[]
    for ring in re.findall('M([^Z]+)Z',p):
        a=np.fromstring(ring.replace(',',' '),sep=' ').reshape(-1,2)
        a=a/[kx,ky]+[lon,lat]
        if len(a)>=3:lines.append(np.vstack((a,a[0])))
    # Integer rounding can introduce self-crossings. Node them before
    # polygonization or build_area can silently drop the largest ring.
    if len(lines)==1:
        poly=shp.Polygon(lines[0])
        if poly.is_valid:return poly
    return shp.build_area(shp.node(shp.MultiLineString(lines)))

def root_geo(city):
    return json.loads((DATA/('atlas.json' if city=='3101' else 'geo/'+city+'.json')).read_bytes())['areas']

def write_file(city,areas):
    dest=OUT/(city+'.bin')
    if not areas:
        if dest.exists():dest.unlink()
        return
    # gzip with zero mtime makes the files reproducible.
    blob=json.dumps(areas,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode('utf8')
    dest.write_bytes(gzip.compress(blob,compresslevel=6,mtime=0))

def load_directory(city):
    if city=='3101':
        for d in json.loads((DATA/'divisions.json').read_bytes())['districts']:
            yield d['code'], d['name'], [(t['code'], t['name'],[(u['code'],u['name']) for u in t['units']]) for t in d['towns']]
    else:
        base='regions' if city in ('7100','8200') else 'mainland'
        for d,name,_,towns in json.loads((DATA/base/(city+'.json')).read_bytes())['districts']:
            yield d,name,[(n,t,[(r[0],r[1]) for r in units]) for n,t,_,_,units in towns]

class Spatial:
    def __init__(self,shapes):
        self.shapes=shapes
        self.codes=list(shapes)
        self.tree=shp.STRtree(list(shapes.values()))
    def at(self,x,y):
        return {self.codes[j] for j in self.tree.query(shp.Point(x,y),predicate='within')}

def build(args):
    root,prov=args
    towns=defaultdict(list);town_names={};villages={};d_names={};ds=defaultdict(list)
    streets=defaultdict(list);place=defaultdict(list)
    spatial={};owner={};sources=defaultdict(dict);base={};data_count=Counter()
    for city in sorted(k for k in GRIDS if k.startswith(prov)):
        base[city]=root_geo(city)
        for d,dn,ts in load_directory(city):
            d_names[d]=dn;owner[d]=city;ds[dn].append(d)
            for t,tn,us in ts:
                towns[d].append(t);town_names[t]=tn;streets[d,townkey(tn)].append(t)
                for v,vn in us:
                    villages[v]=vn
                    k=key(vn)
                    if k:place[d,k].append(v)
        for code,a in base[city].items():
            if len(code)<=9:spatial[code]=mapped_shape(a['p'],GRIDS[city])
    if prov=='82':
        n={clean(v):k for k,v in town_names.items() if k.startswith('820002')}
        with sqlite3.connect(root/'cache/35.sqlite') as db:
            for file,x,y,b in db.execute('select attrs,x,y,g from features'):
                code=n.get(clean(json.loads(file)['CNAME']))
                if code and 113.45<x<113.65 and 22.05<y<22.25:
                    rec=graphic(shp.from_wkb(b),GRIDS['8200'])
                    if rec:sources['8200'][code]=dict(rec,s=35)
        write_file('8200',sources['8200'])
        print(prov,len(sources['8200']),flush=True);return
    district_sp=Spatial({k:v for k,v in spatial.items() if len(k)==6})
    town_sp=Spatial({k:v for k,v in spatial.items() if len(k)==9})
    dedicated=set()
    for i in PROVINCES[prov]:
        fields=FIELDS[i].split()
        store=root/'cache'/f'{i:02}.sqlite'
        if not store.exists():raise ValueError(store)
        by_town=defaultdict(list)
        raw_towns=defaultdict(list)
        source_geo=defaultdict(list)
        town_votes=defaultdict(Counter)
        chosen={}
        with sqlite3.connect(store) as db:
            for rid,attrs,x,y,b in db.execute('select * from features order by i'):
                obj=json.loads(attrs)
                name,ref,tn,dc=[clean(obj.get(f)) for f in fields+['-']*(4-len(fields))]
                if i==47:name=name or clean(obj.get('旧居委_'))
                if not 73<x<136 or not 17<y<54:continue
                ref=ref.split('.')[0][:12]
                dn=(dc or ref)[:6]
                if dn not in owner:dn=unique(ds.get(dc,[]))
                here=district_sp.at(x,y)
                if dn in here:d=dn
                elif len(here)==1:d=unique(here)
                elif dn and dn not in spatial and not here:d=dn
                else:continue
                city=owner[d]
                if dn and dn!=d and dn in spatial and not spatial[dn].buffer(.003).contains(shp.Point(x,y)):
                    if city!=owner[dn]:continue
                around={t for t in town_sp.at(x,y) if t.startswith(d)}
                if i==44:
                    t=unique(streets[d,townkey(name)])
                    if t and t not in spatial:
                        source_geo[t].append(b)
                    continue
                name=name.removeprefix('北京市').removeprefix('海口市').removeprefix(d_names[d])
                if tn and not townkey(tn):tn=''
                # Some surveys prefix every name with its township.
                if tn and name.startswith(tn) and len(name)>=len(tn)+2:
                    name=name[len(tn):]
                elif not place.get((d,key(name))):
                    m=re.match(r'^(.{1,15}?(?:乡|镇|街道办事处|街道|苏木))(.{2,})$',name)
                    if m:
                        candidates=streets.get((d,townkey(m[1])),[])
                        if townkey(m[1])==townkey(tn) or unique(candidates) or i in (1,11,30,40):
                            if not tn:tn=m[1]
                            name=m[2]
                t=unique(streets[d,townkey(tn)]) if tn else None
                historic=ref[:9] if len(ref)>=9 and ref.isdigit() else ''
                tkey=(d,historic,townkey(tn))
                if t:raw_towns[t].append((rid,b))
                elif historic:by_town[tkey].append((rid,b))
                # No uncorroborated numerical join. Some PAC values are cadastral codes.
                k=key(name)
                if not k or k in ('河道','企业','道路','未命名','空白','未划分'):continue
                pool=place.get((d,k),[])
                if not pool:continue
                options=[v for v in pool if v[:9]==t] or [v for v in pool if v[:9] in around] or pool
                if len(options)>1 and ref in options: options=[ref]
                v=unique(options)
                if not v:continue
                target=v[:9]
                linked=target in around or target==t or v==ref
                if not linked and len(k)<2:continue
                # Reject remote namesakes, including a geographically inconsistent code.
                if target in spatial and target not in around:
                    if spatial[target].distance(shp.Point(x,y))>.008:continue
                if not linked and t and target!=t and t in spatial and t in around:continue
                if not t and historic:town_votes[tkey][target]+=1
                if not t:chosen[rid]=(target,b)
                if v in base[city] or v in sources[city]:continue
                source_geo[v].append(b)
        # An uncoded or superseded township needs a consistent set of matched villages.
        for chunk,votes in town_votes.items():
            t,n=votes.most_common(1)[0]
            if n>=max(2,.78*votes.total(),.33*len(by_town[chunk])):
                for rid,b in by_town[chunk]:
                    if rid in chosen and chosen[rid][0]!=t:continue
                    raw_towns[t].append((rid,b))
                    chosen.pop(rid,None)
        for rid,(t,b) in chosen.items():raw_towns[t].append((rid,b))
        for t,rows in raw_towns.items():
            if t in spatial or t in dedicated:continue
            if len(rows)<2:continue
            source_geo[t].extend(b for _,b in rows)
        for code,polys in source_geo.items():
            city=owner[code[:6]]
            if code in base[city] or code in sources[city]:continue
            coarse=len(code)==9 and i!=44
            gg=shp.from_wkb(polys)
            if len(gg)>1:
                try:g=shp.union_all(gg,grid_size=.000025 if coarse else .000005)
                except shp.errors.GEOSException:continue
            else:g=gg[0]
            if g.area<=0:continue
            if len(code)==12 and len(gg)>1:
                # A name appearing in two far-apart historical records is ambiguous.
                c=shp.centroid(gg)
                if np.ptp(shp.get_x(c))>.28 or np.ptp(shp.get_y(c))>.22:continue
            result=graphic(g,GRIDS[city],coarse)
            if not result:continue
            result['s']=i+(100 if coarse else 0)
            if len(code)==9:dedicated.add(code)
            sources[city][code]=result
            data_count[len(code)]+=1
    for city in base:write_file(city,sources[city])
    print(prov,data_count[9],data_count[12],len(villages),flush=True)
def taiwan(folder):
    import runpy
    source=folder/'villages-atlas.json'
    if hashlib.sha256(source.read_bytes()).hexdigest()!='9d8aa6b9c4b98c50543d332c8b5426d4d45050f88676403a54e48571daefd4b5':
        raise ValueError(source)
    region=runpy.run_path(str(Path(__file__).with_name('build-regions.py')))
    norm=lambda x:region['SIMPLIFY'].convert(x.translate(region['GLYPHS']))
    refs={}
    rows=csv.reader(io.StringIO(region['read_file'](folder,'twcurrent.csv')))
    next(rows)
    for row in rows:
        refs[row[1]]=(norm(row[2]),norm(row[3]))
    cat={(norm(dn+tn),norm(vn)):v for _,dn,ts in load_directory('7100') for _,tn,us in ts for v,vn in us}
    obj=json.loads(source.read_bytes())
    sx,sy=obj['transform']['scale']
    ox,oy=obj['transform']['translate']
    arcs=[np.cumsum(r,axis=0)*[sx,sy]+[ox,oy] for r in obj['arcs']]
    def decode(indexes):
        parts=[arcs[i] if i>=0 else arcs[~i][::-1] for i in indexes]
        return np.vstack([p[:-1] for p in parts])
    areas={}
    for row in obj['objects']['villages']['geometries']:
        r=row['properties']
        pair=(norm(r['COUNTYNAME']+r['TOWNNAME']),norm(r['VILLNAME']))
        if pair!=refs.get(r['VILLCODE']) or pair not in cat:continue
        parts=row['arcs'] if row['type']=='MultiPolygon' else [row['arcs']]
        polygons=[shp.Polygon(decode(p[0]),[decode(h) for h in p[1:]]) for p in parts]
        rec=graphic(shp.MultiPolygon(polygons),GRIDS['7100'])
        if rec:areas[cat[pair]]=dict(rec,s=80)
    write_file('7100',areas)
    print('71',len(areas),flush=True)

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('folder',type=Path)
    ap.add_argument('provinces',nargs='*')
    args=ap.parse_args()
    OUT.mkdir(exist_ok=True)
    keys=args.provinces or list(PROVINCES)
    with ProcessPoolExecutor(4) as pool:
        list(pool.map(build,[(args.folder,p) for p in keys if p!='71']))
    if '71' in keys or not args.provinces:taiwan(args.folder.parent/'regions')
