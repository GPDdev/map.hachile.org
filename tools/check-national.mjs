// Node 22+. Read-only checks for the distributed files, independent of the current directory.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { bucket, expand, regionIds, shanghai, simple } from '../national.js'

const file = path => new URL('../' + path, import.meta.url)
const read = path => JSON.parse(readFileSync(file(path + '.json'), 'utf8'))
const data = name => read('data/' + name)
const files = dir => readdirSync(file('data/' + dir + '/')).filter(x => x.endsWith('.json')).map(x => x.slice(0, -5))
const text = value => typeof value === 'string' && value.trim().length > 0
const unique = (set, key) => {
  assert(!set.has(key), 'Duplicate code ' + key)
  set.add(key)
}

const langKeys = Object.keys(read('lang/zh')).sort()
assert(langKeys.length, 'Empty Chinese translation file')
for (const language of ['zh', 'fz', 'en', 'ja', 'ko', 'de', 'fr', 'it']) {
  const page = read('lang/' + language)
  assert.deepEqual(Object.keys(page).sort(), langKeys, language + ' translation keys')
  for (const key of langKeys) assert(text(page[key]), language + ' missing ' + key)
}

const provinces = data('cities'), catalog = data('catalog'), roman = data('roman')
const provinceIds = new Set(), cityIds = new Set()
assert.equal(provinces.length, 34)
for (const province of provinces) {
  unique(provinceIds, province.code)
  assert(/^\d{2}$/.test(province.code) && province.cities.length && text(roman[province.name]), province.code)
  for (const {code, name} of province.cities) {
    unique(cityIds, code)
    assert(/^\d{4}(?:\d{2})?$/.test(code) && code.startsWith(province.code) && text(roman[name]), code)
  }
}
assert.equal(cityIds.size, 372)
assert.deepEqual(new Set(Object.keys(catalog)), cityIds, 'City picker and catalog disagree')
const mainland = [...cityIds].filter(id => id !== shanghai && !regionIds.includes(id))
assert.equal(mainland.length, 368)
assert.deepEqual(files('mainland').sort(), mainland.sort(), 'Mainland files')
assert.deepEqual(files('regions').sort(), [...regionIds].sort(), 'Regional files')
const layers = new Set(files('geo'))
for (const id of layers) assert(id !== shanghai && cityIds.has(id), 'Unexpected map ' + id)

// A missing layer is allowed. A present outline must belong to that city's directory.
function coverage(id, codes) {
  const mapped = [0, 0, 0]
  if (id !== shanghai && !layers.has(id)) return mapped
  const {areas} = data(id === shanghai ? 'atlas' : 'geo/' + id)
  for (const [code, {b, c, p}] of Object.entries(areas)) {
    assert(codes.has(code), 'Unknown outline ' + id + '/' + code)
    if (id === '8200') assert(/^820001\d{3}$/.test(code), 'Expected a Macao parish ' + code)
    assert(Array.isArray(b) && b.length === 4 && b.every(Number.isFinite) &&
      Array.isArray(c) && c.length === 2 && c.every((v, i) =>
        Number.isFinite(v) && b[i] < b[i + 2] && v >= b[i] && v <= b[i + 2]), 'Invalid bounds ' + code)
    assert(text(p) && p.startsWith('M') && p.endsWith('Z'), 'Invalid outline ' + code)
    mapped[code.length / 3 - 2]++
  }
  return mapped
}

function category(code, regional) {
  if (regional) return 'other'
  const n = Number(code.slice(-3))
  assert(n > 0 && n <= 599, 'Unrecognized suffix ' + code)
  if (code.length === 9) {
    if (n === 198 || n >= 400) return 'other'
    return n < 100 ? 'street' : n < 200 ? 'town' : 'township'
  }
  if (n === 398 || n >= 400) return 'other'
  return n < 200 ? 'community' : 'village'
}

// Six-digit entries are looked up in the catalog. Longer codes also need both search keys.
const districts = new Set(), pending = new Map()
const regionalCounts = {'7100': [22, 368, 7781], '8100': [18, 452, 0], '8200': [2, 33, 0]}
const totals = [0, 0, 0], mappedTotals = [0, 0, 0]
const kinds = {street: 0, town: 0, township: 0, community: 0, village: 0, other: 0}
for (const id of cityIds) {
  const regional = regionIds.includes(id), sh = id === shanghai
  const raw = sh ? data('divisions') : expand(data((regional ? 'regions/' : 'mainland/') + id))
  const codes = new Set(), places = []
  let towns = 0, units = 0
  function register(row, length, parent, parentName = '') {
    const {code, name, alias, kind} = row, py = sh ? roman[name] : row.py
    assert(typeof code === 'string' && code.length === length && /^\d+$/.test(code) &&
      code.startsWith(parent), 'Invalid code ' + code + ' under ' + parent)
    assert(text(name) && text(py) && /[a-z]/i.test(py) && !/\p{Script=Han}/u.test(py), 'Missing name or pinyin ' + code)
    unique(codes, code)
    if (length === 6) {
      unique(districts, code)
      places.push([code, name, py, alias || ''])
      return
    }
    assert.equal(kind, category(code, regional), 'Incorrect type ' + code)
    if (!regional) kinds[kind]++
    const keys = [simple(name), simple(py)]
    if (alias && !keys.includes(simple(alias))) keys.push(simple(alias))
    assert(keys.every(bucket), 'Unsearchable key ' + code)
    pending.set(code, {name, parentName, keys})
  }
  assert(raw.districts.length, 'Empty directory ' + id)
  for (const d of raw.districts) {
    register(d, 6, id === '5001' && d.code.startsWith('5002') ? '5002' : id)
    assert.equal(d.towns.length === 0, d.code === '350527', 'Unexpected empty district ' + d.code)
    towns += d.towns.length
    for (const t of d.towns) {
      register(t, 9, d.code)
      assert.equal(t.units.length === 0, id === '8100' || id === '8200', 'Unexpected leaf ' + t.code)
      units += t.units.length
      for (const u of t.units) register(u, 12, t.code, t.name)
    }
  }
  const counts = [places.length, towns, units]
  if (regional) assert.deepEqual(counts, regionalCounts[id], 'Region ' + id)
  else counts.forEach((n, i) => { totals[i] += n })
  const mapped = coverage(id, codes)
  if (id === '7100' || id === '8100') assert.deepEqual(mapped, [places.length, towns, 0], 'Coverage ' + id)
  if (id === '8200') {
    assert.deepEqual(raw.districts.map(d => d.towns.length), [7, 26], 'Macao parishes and statistical zones')
    assert.deepEqual(mapped, [0, 7, 0], 'Macao parish outlines')
  }
  mapped.forEach((n, i) => { mappedTotals[i] += n })
  assert.deepEqual(catalog[id], {places, towns, units, mapped}, 'Catalog mismatch ' + id)
}
assert.deepEqual(totals, [2978, 41351, 620572], 'Mainland directory totals including Shanghai')
assert.deepEqual(kinds, {street: 9066, town: 21366, township: 8198, community: 124649, village: 487141, other: 11503})
assert.equal(districts.size, 3020)
assert.equal(pending.size, 670557)

// Consume each expected token once. This catches holes, stale rows, wrong buckets and duplicates.
const shards = files('search')
let indexed = 0
for (const shard of shards) {
  const rows = data('search/' + shard)
  assert(Array.isArray(rows) && rows.length, 'Empty search file ' + shard)
  for (const row of rows) {
    const [code, name, parent, token = simple(name)] = row
    const entry = pending.get(code)
    assert(entry && entry.name === name && entry.parentName === parent, 'Unexpected search result ' + code)
    assert.equal(row.length, token === simple(name) ? 3 : 4, 'Search row width ' + code)
    assert.equal(bucket(token), shard, 'Misplaced search result ' + code)
    const i = entry.keys.indexOf(token)
    assert(i !== -1, 'Duplicate or wrong search token ' + code + ' ' + token)
    entry.keys.splice(i, 1)
    if (!entry.keys.length) pending.delete(code)
    indexed++
  }
}
if (pending.size) {
  const [code, {keys}] = pending.entries().next().value
  throw Error(pending.size + ' incomplete codes, e.g. ' + code + ' missing ' + keys.join(', '))
}
console.log('OK: 372 entries, 3020 first-level records, 42204 second-level records, 628353 local records')
console.log('OK:', mappedTotals.join('/'), 'outlines by level,', shards.length, 'search shards,', indexed, 'search rows')
console.log('OK: 8 languages with', langKeys.length, 'matching keys')
