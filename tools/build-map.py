"""Build compact cartographic layers from a Geofabrik Shanghai PBF. See data/MAP.md."""
import json, sys, pickle, re
from pathlib import Path
import shapely as s
from shapely.ops import polylabel

folder = Path(__file__).resolve().parents[1] / 'data'
with open(sys.argv[1],'rb') as f:
    admin, water, roads, coasts, rivers, places = pickle.load(f)
ds = json.loads((folder/'divisions.json').read_text(encoding='utf8'))['districts']
def shapes(levels):
    return {t.get('name:zh',t.get('name')):(i,g.buffer(0)) for i,t,g in admin
            if t.get('admin_level') in levels and t.get('name')}
districts, towns = shapes(['6']), shapes(['8','9'])
# Close the open extract along the outside of the study area to mask marine polygons.
co = sorted(s.get_parts(s.line_merge(s.MultiLineString(coasts))),key=lambda g:-g.length)
import osmium as o
# Complete the estuary coastline using only neighbouring coastal ways.
fac=o.geom.WKBFactory()
proc=o.FileProcessor(sys.argv[2]).with_locations().with_filter(o.filter.TagFilter(('natural','coastline')))
js=[s.from_wkb(fac.create_linestring(a)) for a in proc if a.is_way()]
cj=sorted(s.get_parts(s.line_merge(s.MultiLineString(js))),key=lambda g:-g.length)
border=s.line_merge(s.union_all((co[0],cj[0]))).intersection(s.box(119.5,30,122.7,32.8))
main=s.Polygon([*border.coords,(119.4,32.8),(119.4,29.6),(120.1,29.6)])
ring=s.line_merge(s.union_all((co[1],cj[1])))
assert ring.is_ring
island=s.Polygon(ring)
land = s.union_all([main.buffer(0),island.buffer(0)]+[s.Polygon(g).buffer(0) for g in co[2:] if g.is_ring])
# The OSM coast changes to river polygons upstream of Chongming.
inland=[r for r in water if r.area>.007]
proc=o.FileProcessor(sys.argv[2]).with_locations().with_areas().with_filter(
    o.filter.TagFilter(('natural','water'),('waterway','riverbank'))).with_filter(o.filter.EntityFilter(o.osm.AREA))
for a in proc:
    try: g=s.from_wkb(fac.create_multipolygon(a))
    except (RuntimeError,ValueError): continue
    if g.area>.001 and g.intersects(s.box(120.12,30.91,121.5,32.22)):
        inland.append(g.buffer(0))
def project(g):
    return s.transform(g, lambda a: (a - [120,32])*[9520,-11120])
def xy(g):
    return [round(g.x),round(g.y)]
def line(coords):
    return 'M'+' '.join(f'{round(x)},{round(y)}' for x,y in coords)
def path(g):
    if g.is_empty: return ''
    if g.geom_type=='Polygon':
        return ''.join(line(list(r.coords)[:-1])+'Z' for r in [g.exterior,*g.interiors])
    if g.geom_type=='LineString':
        return line(g.coords)
    if hasattr(g,'geoms'):
        return ''.join(path(p) for p in g.geoms)
    return ''
def largest(g):
    return max((k for k in s.get_parts(g) if k.geom_type=='Polygon'),key=lambda p:p.area)
def norm(v):
    return re.sub('第(?=[一二三四五六七八九十])','',re.sub('(村民委员会|居民委员会|社区|居委会|村委会)+$','',v))
areas={}
def add(code,osm,g,tol):
    g=project(g).simplify(tol)
    p=largest(g)
    areas[code]={'b':list(map(round,g.bounds)),'c':xy(polylabel(p,tolerance=max(.3,tol))),
                 'p':path(g),'id':osm}
    if len(code)==6:print(code,areas[code]['c'],areas[code]['b'],round(g.area/1e4))
covered={}
for d in ds:
    parts=[]
    for t in d['towns']:
        if t['name'] not in towns:
            assert t['kind']=='other'
            continue
        i,g=towns[t['name']]
        parts.append(g)
        g=g.intersection(land)
        add(t['code'],i,g,1.6)
        covered[t['code']]=(t,g)
    if d['name'] in districts: i,g=districts[d['name']]
    else: i,g=None,s.union_all(parts)
    add(d['code'],i,g.intersection(land),2.5)
# Restrict village matches to one unique normalized name within the enclosing township.
for i,tags,g in admin:
    if tags['admin_level']!='10':continue
    n=tags.get('name:zh',tags.get('name',''))
    matches=[u['code'] for t,h in covered.values() if h.contains(g.representative_point())
             for u in t['units'] if norm(n)==norm(u['name'])]
    if len(matches)==1 and matches[0] not in areas:
        add(matches[0],i,g,.45)
def merge(ways,cut,tol):
    lines=s.line_merge(s.MultiLineString(ways))
    return ''.join(path(project(l).simplify(tol)) for l in s.get_parts(lines) if l.length>=cut)
# Hide clipped hydrology fragments outside the atlas area.
study=s.union_all([g for _,g in covered.values()]).buffer(.004)
rivers=[r for r in rivers if study.intersects(r)]
water=[r for r in water if study.intersects(r)]
def write(filename,value):
    f=folder/(filename+'.json')
    f.write_text(json.dumps(value,separators=(',',':'),ensure_ascii=False),encoding='utf8')
    print(filename, f.stat().st_size)
print(len(covered),'towns,',len(areas)-len(covered)-16,'local units')
write('atlas',{'areas':areas,'land':path(project(land.difference(s.union_all(inland))).simplify(3)),
 'water':path(project(s.union_all([g.buffer(0) for g in water if g.area>.00005])).simplify(2.8)),
 'rivers':merge(rivers,.046,3)})
write('detail',{'roads':[merge([g for h,g in roads if h in group],.002,1.5) for group in
         [('motorway','trunk'),('primary','secondary'),('tertiary',)]],
 'streams':merge(rivers,.003,1.4),
 'lakes':path(project(s.union_all([g.buffer(0) for g in water if g.area<=.00005])).simplify(1)),
 'places':[[n,*xy(project(s.Point(x,y)))] for _,n,k,x,y in places if k in ['village','hamlet']]})
