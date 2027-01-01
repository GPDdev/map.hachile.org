"""Build regional directories and small SVG reference layers. See data/REGIONS.md."""
import argparse
import csv
import hashlib
import io
import json
import math
import re
from pathlib import Path
from urllib.request import urlopen

import shapely as shp
from opencc import OpenCC
from pypinyin import lazy_pinyin
from shapely.affinity import affine_transform
from shapely.geometry import Polygon, MultiPolygon, shape


ROOT = Path(__file__).resolve().parents[1] / 'data'
SOURCES = {
    'twcurrent.csv': (
        'https://opdadm.moi.gov.tw/api/v1/no-auth/resource/api/dataset/'
        '2C7688CB-B505-4D00-B11C-66C4D31B024F/resource/84FF98B3-1655-4E89-804F-65936C917782/download',
        '22d0610a20d44c58d9999c1259ce0ae8fde5be95b9452428d546dd4d1b377c3b',
    ),
    'towns.json': (
        'https://cdn.jsdelivr.net/npm/taiwan-atlas@2021.9.20/towns-10t.json',
        '250f63cdef76679b67d2a34633a69355c8f1180ae6b55407e6c87789940feab0',
    ),
    'dcca2019.json': (
        'https://www.eac.hk/datagovhk/dc2019/DCCA2019.json',
        'ccf433611dab35ef112e82c9e8dcba447b6b07a7cf076ebb3445c92b775f621e',
    ),
}

# Names from the Electoral Affairs Commission's 2019 district index.
HK_NAMES = dict(zip(
    'ABCDEFGHJKLMNPQRST',
    '中西區 灣仔區 東區 南區 油尖旺區 深水埗區 九龍城區 黃大仙區 觀塘區 荃灣區 屯門區 元朗區 北區 大埔區 西貢區 沙田區 葵青區 離島區'.split(),
    strict=True,
))
# Separate classifications, transcribed independently from the DSEC yearbook.
MO_PARISHES = '花地瑪堂區 花王堂區（聖安多尼堂區） 望德堂區 風順堂區（聖老楞佐堂區） 大堂區 嘉模堂區 聖方濟各堂區'.split()
MO_ZONES = (
    '青洲區 台山區 黑沙環及祐漢區 黑沙環新填海區 望廈及水塘區 筷子基區 林茂塘區 高士德及雅廉訪區 '
    '新橋區 沙梨頭及大三巴區 荷蘭園區 東望洋區（松山區） 新口岸區 外港及南灣湖新填海區 中區 下環區 '
    '南西灣及主教山區 海洋及小潭山區 氹仔中心區 大學及北安灣區 北安及大潭山區 氹仔舊城及馬場區 '
    '路環區 路氹填海區 新城A區及港珠澳大橋澳門口岸管理區 新城C區'
).split()
# Five private-use glyphs in the released CSV. Matched to the same VILLCODE
# in the NLSC village data via taiwan-atlas@2021.9.20 (see REGIONS.md).
GLYPHS = str.maketrans({
    0xFFFA8: '磘', 0xFFFB5: '獇', 0xFB56F: '塭', 0xFFFC0: '萡', 0xFCC79: '嵵',
    0x2F85A: '殼', 0x2F8EB: '檨',
})
SIMPLIFY = OpenCC('t2s')


def read_file(folder, filename):
    url, sha = SOURCES[filename]
    if folder:
        raw = (folder / filename).read_bytes()
    else:
        with urlopen(url, timeout=120) as response:
            raw = response.read()
    if hashlib.sha256(raw).hexdigest() != sha:
        raise ValueError(f'{filename} changed. Verify the snapshot before rebuilding.')
    return raw.decode('utf-8-sig')


def save(path, payload):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes((json.dumps(payload, separators=(',', ':'), ensure_ascii=False) + '\n').encode())


def location(name, aliases):
    simple = SIMPLIFY.convert(name)
    if simple != name:
        aliases[name] = simple
    roman = ''.join(lazy_pinyin(simple, errors=lambda chars: list(chars)))
    roman = re.sub('[^a-z0-9]', '', roman.lower())
    if not roman:
        raise ValueError(f'Missing pinyin: {name}')
    return [name, roman]


def directory(prefix, when, attribution, url, groups):
    """Index a directory. IDs are for routes only and do not encode official numbers."""
    aliases, districts, ids = {}, [], {}
    for i, (region, places) in enumerate(groups.items(), 1):
        district_id = f'{prefix}{i:04d}'
        ids[(region,)] = district_id
        towns = []
        for j, (place, names) in enumerate(places.items(), 1):
            town_id = f'{district_id}{j:03d}'
            ids[(region, place)] = town_id
            if len(set(names)) != len(names) or len(names) > 999:
                raise ValueError(f'Duplicate or excessive entries: {region} {place}')
            units = [[f'{town_id}{k:03d}', *location(name, aliases), 'other']
                     for k, name in enumerate(names, 1)]
            towns.append([town_id, *location(place, aliases), 'other', units])
        districts.append([district_id, *location(region, aliases), towns])
    payload = dict(asOf=when, source=attribution, url=url, districts=districts, aliases=aliases)
    save(ROOT / 'regions' / (prefix + '00.json'), payload)
    print(prefix, len(groups), len(ids) - len(groups), sum(len(t[4]) for d in districts for t in d[3]))
    return ids


def polygons(geom):
    if geom.geom_type == 'Polygon':
        if not geom.is_empty:
            yield geom
    elif hasattr(geom, 'geoms'):
        for part in geom.geoms:
            yield from polygons(part)


def map_shape(geom):
    # Quantize to the drawing grid (10 m), keeping all non-collapsed parts.
    if not geom.is_valid:
        geom = shp.make_valid(geom)
    parts = list(polygons(geom))
    if not parts:
        raise ValueError('No valid area')
    geom = shp.set_precision(shp.union_all(parts), 1)
    # Remove nearly collinear points, with a lower tolerance for small precincts.
    tolerance = min(.7, max(.25, math.sqrt(geom.area) / 180))
    geom = geom.simplify(tolerance, preserve_topology=True)
    parts = list(polygons(geom))
    core = max(parts, key=lambda p: p.area)
    center = core.representative_point()
    xy = [round(center.x), round(center.y)]
    if not core.contains(shp.Point(xy)):
        center = shp.maximum_inscribed_circle(core, tolerance=0.5).coords[0]
        xy = list(map(round, center))
    if not core.contains(shp.Point(xy)):
        raise ValueError('Could not place an interior label')
    path = []
    for part in parts:
        for ring in [part.exterior, *part.interiors]:
            path.append('M' + ' '.join(f'{int(x)},{int(y)}' for x, y in ring.coords[:-1]) + 'Z')
    return {'b': list(map(int, geom.bounds)), 'c': xy, 'p': ''.join(path)}


def write_layer(prefix, features, attribution, url):
    areas = {k: map_shape(geom) for k, geom in sorted(features.items())}
    path = ROOT / 'geo' / (prefix + '00.json')
    save(path, dict(areas=areas, source=attribution, url=url))
    if path.stat().st_size > 1_800_000:
        raise ValueError('Layer exceeds the agreed size limit')
    print(path.name, len(areas), path.stat().st_size, 'bytes')


def hong_kong(folder):
    from pyproj import Transformer
    from shapely.ops import transform
    wgs = Transformer.from_crs(2326, 4326, always_xy=True)
    k = math.pi * 6371008.8 / 1800
    kx = k * math.cos(math.radians(22.35))
    entries = json.loads(read_file(folder, 'dcca2019.json'))
    groups = {name: {} for name in HK_NAMES.values()}
    geometry = {}
    for row in sorted(entries, key=lambda x: x['CACODE']):
        district = HK_NAMES[row['CACODE'][0]]
        name = row['CNAME'].strip()
        groups[district][name] = []
        geom = shape(row['json_geometry'])
        # Convert the Hong Kong 1980 Grid into the same geographic frame as tiles.
        geom = transform(wgs.transform, geom)
        geometry[(district, name)] = affine_transform(geom, [kx, 0, 0, -k, -113.8*kx, 22.6*k])
    if len(geometry) != 452:
        raise ValueError('Unexpected 2019 constituency count')
    source = '© 香港特別行政區政府、選舉管理委員會，2019年區議會一般選舉選區分界'
    url = 'https://data.gov.hk/tc-data/dataset/eac-eacpsi01-dcca-boundaries-2019'
    ids = directory('81', '2019', source, url, groups)
    # Merge in the source grid before simplifying. The official areas include water.
    features = {ids[key]: geom for key, geom in geometry.items()}
    for district in groups:
        parts = [geometry[district, name] for name in groups[district]]
        features[ids[(district,)]] = shp.union_all(parts, grid_size=.001)
    write_layer('81', features, source, url)


def macao():
    groups = {
        '堂區': {name: [] for name in MO_PARISHES},
        '統計分區': {name: [] for name in MO_ZONES},
    }
    return directory('82', '2025', '澳門特別行政區政府統計暨普查局《統計年鑑 2025》',
              'https://www.dsec.gov.mo/getAttachment/e5913d24-3c2f-4d0e-8e8e-c78ec4703f36/C_AE_PUB_2025_Y.aspx#page=31',
              groups)



def macao_layer(pbf, ids):
    """Only map confirmed OSM parishes. Statistical areas have no linked geometries."""
    import osmium
    relations = {
        5758865: '嘉模堂區', 5758866: '聖方濟各堂區', 9506156: '花地瑪堂區',
        9506168: '花王堂區', 12107627: '大堂區', 12107628: '望德堂區', 12107629: '風順堂區',
    }
    pbf_hash = 'e188e635dd86a5ccedcfb5001fd54508f61f34f9d27659779651049227956367'
    with pbf.open('rb') as fp:
        if hashlib.file_digest(fp, 'sha256').hexdigest() != pbf_hash:
            raise ValueError('Expected the 2026-12-31 boundary extract specified in REGIONS.md')
    regions = {name.split('（')[0]: ids[('堂區', name)] for name in MO_PARISHES}
    processor = (osmium.FileProcessor(str(pbf)).with_locations('sparse_mem_array')
                 .with_areas(osmium.filter.IdFilter(set(relations)))
                 .with_filter(osmium.filter.EntityFilter(osmium.osm.AREA)))
    wkb = osmium.geom.WKBFactory()
    k = math.pi * 6371008.8 / 1800
    kx = k * math.cos(math.radians(22.16))
    features = {}
    for area in processor:
        if area.from_way() or area.orig_id() not in relations:
            continue
        name = relations[area.orig_id()]
        if area.tags.get('name:zh-Hant') != name or area.tags.get('admin_level') != '6':
            raise ValueError(f'OSM tag mismatch for {name}')
        geom = shp.from_wkb(wkb.create_multipolygon(area))
        features[regions[name]] = affine_transform(geom, [kx, 0, 0, -k, -113.5*kx, 22.25*k])
    if set(features) != set(regions.values()):
        raise ValueError('Missing Macao parish geometry')
    write_layer('82', features, '© OpenStreetMap contributors, ODbL 1.0 / Geofabrik 2026-12-31',
                'https://www.openstreetmap.org/copyright')


def decode_towns(topo):
    """Decode the shared arcs of the unprojected Taiwan Atlas topology."""
    sx, sy = topo['transform']['scale']
    tx, ty = topo['transform']['translate']
    # Local equirectangular projection at 24 degrees N (10 m units).
    k = math.pi * 6371008.8 / 1800
    kx = k * math.cos(math.radians(24))
    arcs = []
    for seq in topo['arcs']:
        x = y = 0
        coords = []
        for dx, dy in seq:
            x += dx
            y += dy
            coords.append(((x * sx + tx - 118) * kx, (27 - y * sy - ty) * k))
        arcs.append(list(shp.LineString(coords).simplify(3).coords))

    def ring(refs):
        path = []
        for ref in refs:
            points = arcs[ref] if ref >= 0 else arcs[~ref][::-1]
            if path and points[0] != path[-1]:
                raise ValueError('Broken arc sequence')
            path.extend(points[1:] if path else points)
        if path[0] != path[-1]:
            raise ValueError('Unclosed ring')
        return path

    for layer in ('towns', 'counties'):
        for item in topo['objects'][layer]['geometries']:
            props = item['properties']
            keys = [props['COUNTYCODE']]
            names = [props['COUNTYNAME']]
            if layer == 'towns':
                keys.append(props['TOWNCODE'])
                names.append(props['TOWNNAME'])
            polygons_data = [item['arcs']] if item['type'] == 'Polygon' else item['arcs']
            geom = MultiPolygon([Polygon(ring(poly[0]), [ring(hole) for hole in poly[1:]])
                                 for poly in polygons_data])
            yield tuple(keys), tuple(names), geom


def taiwan(folder):
    rows = csv.reader(io.StringIO(read_file(folder, 'twcurrent.csv')))
    if next(rows)[:4] != ['統計年月', '區域別代碼', '區域別', '村里']:
        raise ValueError('Unexpected CSV header')
    groups, keys, codes = {}, {}, set()
    for row in rows:
        date, code, place, name = row[:4]
        if date != '11511' or not re.fullmatch(r'\d{11}', code) or code in codes:
            raise ValueError(f'Unexpected row {date}: {code}')
        codes.add(code)
        county, town = place[:3], place[3:]
        if not county.endswith(('市', '縣')) or not town.endswith(('市', '鎮', '區', '鄉')):
            raise ValueError(f'Unexpected place name: {place}')
        keys[(code[:5],)] = (county,)
        keys[(code[:5], code[:8])] = (county, town)
        groups.setdefault(county, {}).setdefault(town, []).append(name.translate(GLYPHS))
    if (len(groups), len(keys), len(codes)) != (22, 390, 7781):
        raise ValueError('Unexpected Taiwan coverage')
    source = '內政部戶政司，2026年11月《村里戶數、單一年齡人口（新增區域代碼）》'
    ids = directory('71', '2026-11', source, 'https://data.gov.tw/dataset/77132', groups)
    shapes = {}
    for codes, names, geom in decode_towns(json.loads(read_file(folder, 'towns.json'))):
        expected = keys[codes]
        if tuple(map(SIMPLIFY.convert, names)) != tuple(map(SIMPLIFY.convert, expected)):
            raise ValueError(f'Name mismatch: {names} vs. {expected}')
        shapes[ids[expected]] = geom
    if set(shapes) != set(ids.values()):
        raise ValueError('Unmatched Taiwan geometry')
    write_layer('71', shapes, '內政部國土測繪中心《鄉鎮市區界線》 / Taiwan Atlas 2021.9.20 © Daniel Kao',
                'https://data.gov.tw/dataset/7441')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--input', type=Path, help='Directory with the three pinned source files')
    parser.add_argument('--macao-pbf', type=Path, help='Build seven OSM parish outlines from the filtered PBF')
    args = parser.parse_args()
    taiwan(args.input)
    hong_kong(args.input)
    macao_ids = macao()
    if args.macao_pbf:
        macao_layer(args.macao_pbf, macao_ids)
