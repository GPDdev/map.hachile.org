// Node 22+. Run from any directory with node tools/check-data.mjs.
import { readFileSync } from 'node:fs'

function check(ok, message) {
  if (!ok) throw new Error(message)
}
function read(name) {
  const file = new URL('../data/' + name + '.json', import.meta.url)
  try { return JSON.parse(readFileSync(file, 'utf8')) }
  catch (error) { throw new Error(name + '.json: ' + error.message) }
}
const text = value => typeof value === 'string' && value.trim().length > 0
const count = value => Number.isSafeInteger(value) && value >= 0
const sum = (rows, field) => rows.reduce((n, row) => n + row[field], 0)
function list(rows, where, size) {
  check(Array.isArray(rows), where + ' must be an array')
  check(size === undefined ? rows.length > 0 : rows.length === size,
    where + ' expected ' + (size ?? 'nonempty') + ', got ' + rows.length)
  return rows
}
function names(values, where) {
  check(Array.isArray(values) && values.every(text) && new Set(values).size === values.length,
    where + ' must contain unique, nonempty names')
}
function unique(set, key, where) {
  check(!set.has(key), where + ' duplicate ' + key)
  set.add(key)
}

const roman = read('roman')
function spelling(name) {
  check(text(name) && text(roman[name]) && /[a-z]/i.test(roman[name]) && !/\p{Script=Han}/u.test(roman[name]),
    'roman missing or invalid spelling for ' + name)
}
const codes = new Set()
function register(row, parent, lengths) {
  const { name, code } = row
  check(typeof code === 'string' && /^\d+$/.test(code) && code.startsWith(parent) && lengths.includes(code.length),
    name + ' invalid code ' + code + ' under ' + parent)
  unique(codes, code, name)
  spelling(name)
}
const provinces = list(read('cities'), 'cities', 34)
for (const province of provinces) {
  register(province, '', [2])
  for (const city of list(province.cities, province.name)) register(city, province.code, [4, 6])
}
const cities = list(provinces.flatMap(p => p.cities), 'city entries', 372)
check(cities.find(c => c.code === '3101')?.name === '上海市', 'cities missing Shanghai 3101')

// The exact totals below describe the archived 2023 directory, not projected totals.
const districts = list(read('divisions').districts, 'divisions.districts', 16)
const towns = new Map(), required = new Set(), types = new Map()
function classify(row, kind, subtype) {
  check(row.kind === kind && row.subtype === subtype, row.code + ' expected ' + (subtype ?? kind))
  const type = subtype ?? kind
  types.set(type, (types.get(type) ?? 0) + 1)
}
names(districts.map(d => d.name), 'districts')
for (const d of districts) {
  register(d, '3101', [6])
  required.add(d.code)
  for (const t of list(d.towns, d.code)) {
    register(t, d.code, [9])
    const key = d.name + '/' + t.name
    check(!towns.has(key), 'duplicate town ' + key)
    towns.set(key, t)
    const n = Number(t.code.slice(-3))
    check(n > 0 && n < 600 && n !== 198, 'unexpected town code ' + t.code)
    classify(t, n < 100 ? 'street' : n < 200 ? 'town' : n < 400 ? 'township' : 'other')
    if (t.kind !== 'other') required.add(t.code)
    for (const u of list(t.units, t.code)) {
      register(u, t.code, [12])
      const m = Number(u.code.slice(-3))
      check((m > 0 && m < 500 && m !== 398) || m === 598, 'unexpected unit code ' + u.code)
      if (m < 400) classify(u, m < 200 ? 'community' : 'village')
      else classify(u, 'other', m === 498 ? 'virtualCommunity' : m === 598 ? 'virtualArea' : 'communityLike')
    }
  }
}
for (const [kind, total] of Object.entries({ street: 107, town: 106, township: 2, other: 19,
  community: 4917, village: 1555, communityLike: 24, virtualCommunity: 8, virtualArea: 5 })) {
  check(types.get(kind) === total, kind + ' expected ' + total + ', got ' + types.get(kind))
}

const seen = new Set()
function source(row, where) {
  check(text(row.note) && text(row.source) && /^https:\/\/[^/]+\//.test(row.url), where + ' invalid source')
  const date = row.date
  check(date === null || /^\d{4}$/.test(date) || (/^\d{4}-\d\d-\d\d$/.test(date) &&
    Number.isFinite(Date.parse(date)) && new Date(date).toISOString().startsWith(date)), where + ' invalid date')
}
const plans = list(read('plans'), 'plans')
for (const [i, p] of plans.entries()) {
  const key = p.district + '/' + p.town
  const at = 'plans[' + i + '] ' + key + '/' + p.title
  unique(seen, key + '/' + p.title + '/' + p.period, 'plans')
  check(p.district === '' || districts.some(d => d.name === p.district), at + ' unknown district')
  check(p.town === '' || towns.has(key), at + ' unknown town')
  check(text(p.title) && ['centers', 'settlements', 'zones', 'plan'].includes(p.type) &&
    (p.period === '' || /^\d{4}—\d{4}$/.test(p.period)), at + ' invalid plan fields')
  source(p, at)
  names(p.names, at)
}
check(plans.length >= 94 && districts.every(d => plans.some(p => p.district === d.name)),
  'plans expected at least 94 records covering all 16 districts')
const settlements = list(read('settlements'), 'settlements')
for (const row of settlements) {
  const key = row.district + '/' + row.town
  const at = 'settlements ' + key + '/' + row.village
  unique(seen, at, 'settlements')
  check(towns.get(key)?.units.filter(u => u.kind === 'village' && u.name === row.village + '村委会').length === 1,
    at + ' must match one village committee')
  source(row, at)
  spelling(row.village)
  for (const field of ['natural', 'group']) {
    const total = row[field + 'Count'], entries = row[field + 'Names']
    names(entries, at + ' ' + field)
    check(total === null || (count(total) && entries.length <= total), at + ' invalid ' + field + 'Count')
    entries.forEach(spelling)
  }
}
check(settlements.length >= 57 && settlements.flatMap(r => r.naturalNames).length >= 25 &&
  settlements.flatMap(r => r.groupNames).length >= 88,
  'settlements expected at least 57 villages, 25 natural village names and 88 group names')
const qingpu = list(read('qingpu'), 'qingpu', 11)
names(qingpu.map(q => q.town), 'qingpu')
for (const q of qingpu) {
  check(towns.has('青浦区/' + q.town) && count(q.villages) && count(q.groupCount) && q.naturalCount === null,
    'qingpu invalid historical row for ' + q.town)
}
check(sum(qingpu, 'villages') === 184 && sum(qingpu, 'groupCount') === 2508, 'qingpu historical totals changed')

// The map builder emits absolute Mx,y paths. Polygon rings close with Z.
function path(value, polygon, where, bounds) {
  check(text(value) && value.startsWith('M'), where + ' missing SVG path')
  const extent = [Infinity, Infinity, -Infinity, -Infinity]
  for (const part of value.slice(1).split('M')) {
    const points = (polygon ? part.slice(0, -1) : part).split(' ')
    check((!polygon || part.endsWith('Z')) && points.length >= (polygon ? 3 : 2) &&
      points.every(p => /^-?\d+,-?\d+$/.test(p)), where + ' malformed path near ' + part.slice(0, 35))
    if (bounds) for (const point of points) {
      const [x, y] = point.split(',').map(Number)
      extent[0] = Math.min(extent[0], x)
      extent[1] = Math.min(extent[1], y)
      extent[2] = Math.max(extent[2], x)
      extent[3] = Math.max(extent[3], y)
    }
  }
  if (bounds) check(extent.every((v, i) => bounds[i] === v), where + ' path does not match bounds')
}
const atlas = read('atlas'), detail = read('detail')
for (const code of required) check(atlas.areas[code], 'atlas missing required outline ' + code)
const ids = new Set()
for (const [code, { b, c, p, id }] of Object.entries(atlas.areas)) {
  const at = 'atlas.areas.' + code
  check(codes.has(code) && code.startsWith('3101') && code.length >= 6, at + ' unknown division')
  check(code.length === 6 || atlas.areas[code.slice(0, -3)], at + ' missing parent outline')
  if (id !== null || code.length !== 6) {
    check(count(id) && id > 0, at + ' invalid OSM ID')
    unique(ids, id, at)
  }
  check(list(b, at + '.b', 4).every(Number.isFinite) && list(c, at + '.c', 2).every(Number.isFinite) &&
    c.every((v, i) => b[i] < b[i + 2] && b[i] <= v && v <= b[i + 2]), at + ' invalid bounds or center')
  path(p, true, at, b)
}
path(atlas.land, true, 'atlas.land')
path(atlas.water, true, 'atlas.water')
path(atlas.rivers, false, 'atlas.rivers')
path(detail.lakes, true, 'detail.lakes')
path(detail.streams, false, 'detail.streams')
list(detail.roads, 'detail.roads', 3).forEach((p, i) => path(p, false, 'detail.roads[' + i + ']'))
list(detail.places, 'detail.places').forEach((v, i) => {
  check(Array.isArray(v) && v.length === 3 && text(v[0]) && v.slice(1).every(Number.isFinite),
    'invalid detail.places[' + i + ']')
})
console.log('OK: 34 provinces, 372 city entries, 16 districts, 234 township entries, 6509 local units')
console.log('OK:', plans.length, 'plan records,', settlements.length, 'village records, 11 Qingpu summaries')
console.log('OK: 16 districts and 215 townships mapped,', Object.keys(atlas.areas).length - required.size,
  'optional outlines,', detail.places.length, 'place labels and romanization')
