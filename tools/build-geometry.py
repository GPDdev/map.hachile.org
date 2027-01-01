"""Build per-city mainland outlines from OpenStreetMap, licensed under ODbL 1.0.
Run with Python 3.11+, osmium 4.4, Shapely 2 and NumPy. See data/GEOMETRY.md.
"""
from collections import Counter, defaultdict
from pathlib import Path
import argparse
import csv
import hashlib
import json
import math
import re
import sqlite3

import numpy as np
import osmium as osm
import shapely as shp

DATA = Path(__file__).resolve().parents[1] / 'data'
LEVELS = {'4', '5', '6', '7', '8', '9', '10'}
REFS = ('ref:admin:CN:nbs', 'ref:admin:CN', 'division_code', 'adcode')
LABELS = ('name:zh-Hans', 'name:zh', 'name:zh_CN', 'name')


def extract(pbf, cache):
    """Subset with libosmium reference tracking before indexing node locations."""
    cache.mkdir(exist_ok=True, parents=True)
    subset = cache / 'boundaries.osm.pbf'
    db = cache / 'boundaries.sqlite'
    if not subset.is_file():
        levels = Counter()
        relations = osm.FileProcessor(pbf, entities=osm.osm.RELATION).with_filter(
            osm.filter.TagFilter(('boundary', 'administrative')))
        temp = cache / 'extract.osm.pbf'
        with osm.BackReferenceWriter(temp, pbf, overwrite=True) as writer:
            for rel in relations:
                level = rel.tags.get('admin_level')
                if level in LEVELS:
                    writer.add(rel)
                    levels[level] += 1
            print('Relations', levels, flush=True)
        temp.replace(subset)
    if not db.is_file():
        levels = Counter()
        failed = 0
        factory = osm.geom.WKBFactory()
        shapes = osm.FileProcessor(subset).with_locations().with_areas().with_filter(
            osm.filter.EntityFilter(osm.osm.AREA))
        temp = cache / 'extract.sqlite'
        con = sqlite3.connect(temp)
        con.execute('DROP TABLE IF EXISTS osm')
        con.execute('CREATE TABLE osm (level INT, id INT PRIMARY KEY, tags TEXT, geometry BLOB)')
        for area in shapes:
            level = area.tags.get('admin_level')
            if area.from_way() or level not in LEVELS:
                continue
            try:
                geometry = bytes.fromhex(factory.create_multipolygon(area))
            except (RuntimeError, ValueError):
                failed += 1
                continue
            tags = {key: area.tags[key] for key in (*LABELS, *REFS) if key in area.tags}
            con.execute('INSERT INTO osm VALUES (?, ?, ?, ?)', (
                level, area.orig_id(), json.dumps(tags, ensure_ascii=False), geometry))
            levels[level] += 1
        con.commit()
        con.close()
        temp.replace(db)
        print('Areas', levels, 'invalid polygons skipped', failed, flush=True)
    return sqlite3.connect(db)


def registry(directory, level):
    filename = {6: 'areas', 9: 'streets', 12: 'villages'}[level]
    with (directory / (filename + '.csv')).open(encoding='utf-8-sig', newline='') as f:
        return {row['code']: row['name'] for row in csv.DictReader(f)
                if row['name'] and row['provinceCode'] != '31'
                and row['code'] not in ('350527000', '350527000000')}


def name_key(name, level):
    if level == 12:
        name = re.sub('(村民委员会|居民委员会|社区|居委会|村委会)+$', '', name)
        return re.sub('第(?=[一二三四五六七八九十])', '', name)
    if level == 9:
        return re.sub(r'街道办(事处)?$', '街道', name)
    return name


def shapes(db, levels):
    for level, rid, tags, data in db.execute('SELECT * FROM osm WHERE level IN (' +
                                              ','.join('?' * len(levels)) + ') ORDER BY id', levels):
        tags = json.loads(tags)
        label = next((tags[k] for k in LABELS if tags.get(k)), '')
        if label:
            yield level, rid, label, tags, shp.from_wkb(data)


def match(db, size, labels, parents):
    levels = {6: (5, 6, 7), 9: (8, 9), 12: (10,)}[size]
    parent_codes = list(parents)
    tree = shp.STRtree(list(parents.values()))
    by_name = defaultdict(list)
    for code, label in labels.items():
        by_name[name_key(label, size)].append(code)
    matches, methods, failures = {}, {}, Counter()
    for level, rid, label, tags, g in shapes(db, levels):
        # Remove a second language written after the Chinese name.
        label = re.split(r'\s+(?=[^\u3400-\u9fff])', label)[0]
        if size == 6 and rid == 2773814:
            label = tags['name']  # 恭城瑶族自治县 uses an abbreviated name:zh.
        if size == 6 and rid == 3076294:
            label = label.split('（')[-1].removesuffix('）')  # 汉南区
        if size == 6 and rid == 3263967:
            tags['division_code'] = '350102'  # Fuzhou, misspelled divison_code in OSM.
        if size == 9:
            ref = tags.get('ref:admin:CN:nbs')
            if ref in labels and labels[ref].endswith('地区') and label in (
                    labels[ref][:-2] + '乡', labels[ref][:-2] + '镇'):
                label = labels[ref]
        key = name_key(label, size)
        options = by_name.get(key, [])
        if not key or not options or g.is_empty:
            continue
        if level == 5:
            options = [c for c in options if c in {'441900', '442000', '460400', '620201'}]
            if not options:
                continue
        if not g.is_valid:
            g = g.buffer(0)
        if g.is_empty:
            continue
        refs = {tags[k] for k in REFS if k in tags and re.fullmatch(r'\d{' + str(size) + '}', tags[k])}
        coded = [c for c in options if c in refs]
        if len(coded) == 1:
            code = coded[0]
            method = 'code'
        else:
            center = max(shp.get_parts(g), key=lambda p: p.area).representative_point()
            containing = {parent_codes[i] for i in tree.query(center, predicate='within')}
            local = [c for c in options if c[:(4 if size == 6 else size - 3)] in containing]
            if len(local) == 1:
                code = local[0]
                method = 'parent'
            elif size == 6 and level == 6 and len(options) == 1 and not refs and (not containing or options[0][:4] not in parents):
                code = options[0]
                method = 'unique'
            else:
                failures[label] += 1
                continue
        if code in matches:
            if methods[code] == 'code' or method != 'code':
                failures[label] += 1
                continue
        matches[code] = g
        methods[code] = method
    print(size, 'matched', len(matches), Counter(methods.values()), flush=True)
    return matches


def city_layers(db):
    menu = json.loads((DATA / 'cities.json').read_text(encoding='utf8'))
    cities = {c['name']: c['code'] for p in menu if p['code'] not in ('31', '71', '81', '82')
              for c in p['cities']}
    parent = {}
    for _, _, label, _, g in shapes(db, (4, 5)):
        code = cities.get(label)
        if code and len(code) == 4:
            parent[code] = g if g.is_valid else g.buffer(0)
            if code == '5001':
                parent['5002'] = parent[code]
    return set(cities.values()), parent


def city_code(code, cities):
    if code.startswith('5002'):
        return '5001'
    return code[:6] if code[:6] in cities else code[:4]

# OSM relation snapshots for clipped coast/border ways and old Chongqing districts.
SOURCES = {
    'coastal': ('2026-12-31T21:24:20Z', {
        3263965: '350112', 3242114: '350604', 3243087: '350213', 3263969: '350122',
        3263974: '350128', 3276847: '350305', 3277232: '350921', 4430444: '350521',
        4430445: '350582', 4430448: '350581', 2744888: '540233',
    }),
    'chongqing': ('2023-06-30T23:59:59Z', {2693314: '500105', 2693405: '500112'}),
}


def supplement(cache, labels):
    from urllib.parse import urlencode
    from urllib.request import Request, urlopen
    result = {}
    for name, (date, codes) in SOURCES.items():
        file = cache / (name + '.json')
        if not file.is_file():
            ids = ','.join(map(str, codes))
            query = f'[out:json][timeout:60][date:"{date}"];rel(id:{ids});out geom;'
            url = 'https://overpass-api.de/api/interpreter?' + urlencode({'data': query})
            req = Request(url, headers={'User-Agent': 'HachileMap/1.0 (+https://map.hachile.org/)'})
            with urlopen(req, timeout=90) as response:
                data = response.read()
            if {r['id'] for r in json.loads(data)['elements']} != codes.keys():
                raise ValueError('Incomplete Overpass response for ' + name)
            file.write_bytes(data)
        for rel in json.loads(file.read_bytes())['elements']:
            code = codes[rel['id']]
            if labels[code] != rel['tags']['name:zh']:
                raise ValueError('Unexpected name for ' + code)
            lines = shp.MultiLineString([[(pt['lon'], pt['lat']) for pt in m['geometry']]
                                         for m in rel['members'] if m['type'] == 'way'])
            if any(not line.is_closed for line in shp.get_parts(shp.line_merge(lines))):
                raise ValueError('Incomplete ring for ' + code)
            result[code] = shp.build_area(lines)
    return result


def graphic(g, origin, scale, tolerance):
    g = shp.transform(g, lambda xy: (xy - origin) * scale).simplify(tolerance)
    g = shp.set_precision(g, grid_size=1)
    if g.is_empty:
        return None
    polygons = [p for p in shp.get_parts(g) if p.geom_type == 'Polygon' and p.area > 0]
    if not polygons:
        return None
    point = max(polygons, key=lambda p: p.area).representative_point()
    def ring(r):
        return 'M' + ' '.join(f'{int(x)},{int(y)}' for x, y in r.coords[:-1]) + 'Z'
    return {'b': list(map(int, g.bounds)), 'c': [round(point.x), round(point.y)],
            'p': ''.join(ring(r) for p in polygons for r in (p.exterior, *p.interiors))}


def write(cities, matched, dest, factor=0.7):
    dest.mkdir(exist_ok=True, parents=True)
    groups = defaultdict(dict)
    for layer in matched:
        for code, polygon in layer.items():
            city = city_code(code, cities)
            if city not in cities:
                raise ValueError(f'No selector entry for {code}')
            groups[city][code] = polygon
    counts, lengths = Counter(), Counter()
    unit = math.pi * 6371008.8 / 1800
    grids = {'3101': [120, 32, 9520, -11120]}
    for key, lon, lat, mid in [('7100',118,27,24),('8100',113.8,22.6,22.35),('8200',113.5,22.25,22.16)]:
        grids[key] = [lon, lat, unit * math.cos(math.radians(mid)), -unit]
    for city, group in sorted(groups.items()):
        west, south, east, north = shp.total_bounds(list(group.values()))
        origin = np.array([west, north])
        scale = np.array([11132 * math.cos(math.radians((north + south) / 2)), -11132])
        grids[city] = [*origin, *scale]
        areas = {}
        for code, g in sorted(group.items()):
            # Local metric grid units of ten metres.
            tolerance = {6: 12, 9: 5, 12: 1.8}[len(code)] * factor
            item = graphic(g, origin, scale, tolerance)
            if item:
                areas[code] = item
                counts[len(code)] += 1
                lengths[len(code)] += len(item['p'])
        (dest / (city + '.json')).write_text(
            json.dumps({'areas': areas}, separators=(',', ':')), encoding='utf8')
    (dest.parent / 'grids.json').write_text(json.dumps(grids, sort_keys=True, separators=(',', ':')) + '\n', encoding='utf8')
    print('Cities', len(groups), 'polygons', counts, 'path bytes', lengths,
          'missing cities', sorted(cities - groups.keys()), flush=True)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pbf', type=Path)
    parser.add_argument('directory', type=Path, help='modood dist/ containing areas.csv, streets.csv, villages.csv')
    parser.add_argument('cache', type=Path)
    parser.add_argument('--output', type=Path, default=DATA / 'geo')
    args = parser.parse_args()
    with args.pbf.open('rb') as f:
        digest = hashlib.file_digest(f, 'sha256').hexdigest()
    if digest != '20d98eb26d0409da2cd1596987a12444b67f2ff2351ffda61a5c571b6dfe7eaa':
        raise ValueError('Expected the Geofabrik 2026-12-31 China extract')
    db = extract(args.pbf, args.cache)
    cities, parents = city_layers(db)
    layers = []
    for size in (6, 9, 12):
        labels = registry(args.directory, size)
        layer = match(db, size, labels, parents)
        if size == 6:
            layer.update(supplement(args.cache, labels))
        layers.append(layer)
        parents = layer
    db.close()
    write(cities, layers, args.output)


if __name__ == '__main__':
    main()
