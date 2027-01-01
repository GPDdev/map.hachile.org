import osmium as o, collections, json, shapely as s, pickle,sys
f=sys.argv[1];out=sys.argv[2]
fac=o.geom.WKBFactory()
def parse(a):
 try: return s.from_wkb(fac.create_multipolygon(a))
 except Exception:return None
admin=[];water=[];roads=[];coasts=[];places=[];natural=[];rivers=[]
proc=o.FileProcessor(f).with_locations().with_areas()
for a in proc:
 if a.is_area():
  l=a.tags.get('admin_level')
  if a.tags.get('boundary')=='administrative' and l in ['4','6','8','9','10']:
   g=parse(a)
   if g:admin.append((a.orig_id(),dict(a.tags),g))
  if a.tags.get('natural')=='water' or a.tags.get('waterway')=='riverbank':
   g=parse(a)
   if g and g.area>0.000001:water.append(g)
 elif a.is_way():
  h=a.tags.get('highway');coast=a.tags.get('natural')=='coastline'
  rv=a.tags.get('waterway') in ('river','canal')
  if h in ('motorway','trunk','primary','secondary','tertiary') or coast or rv:
   try:g=s.from_wkb(fac.create_linestring(a))
   except Exception:continue
   if coast:coasts.append(g)
   elif rv:rivers.append(g)
   else:roads.append((h,g))
 elif a.is_node():
  place=a.tags.get('place');name=a.tags.get('name:zh') or a.tags.get('name')
  if name and place in ['city','town','village','neighbourhood','hamlet','suburb','quarter','locality','isolated_dwelling']:
   places.append((a.id, name,place,a.location.lon,a.location.lat))
print(collections.Counter(t['admin_level'] for _,t,g in admin),len(water),len(roads),len(coasts),len(rivers),collections.Counter(i[2] for i in places))
with open(out,'wb') as w:pickle.dump([admin,water,roads,coasts,rivers,places],w)
