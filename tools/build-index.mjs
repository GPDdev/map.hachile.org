// Generate the small cross-city directory and prefix shards. No runtime database.
import {gunzipSync} from 'node:zlib'
import {mkdirSync, readFileSync, writeFileSync, existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {bucket, simple, regionIds, shanghai} from '../national.js'
process.chdir(fileURLToPath(new URL('../data/',import.meta.url)))
const read=s=>JSON.parse(readFileSync(s+'.json','utf8'))
const write=(s,x)=>writeFileSync(s+'.json',JSON.stringify(x)+'\n')
const roman=read('roman'),regions=read('cities'),catalog={},shards=new Map()
const partial=process.argv.includes('--partial')
const districts=new Set()
const index=(code,name,parent,aliases,py)=>{
  const keys=new Set([simple(name),simple(aliases[name]||''),simple(py||'')])
  for(const token of keys){
    const key=bucket(token)
    if(!key)continue
    const row=[code,name,parent]
    if(token!==simple(name))row.push(token)
    if(!shards.has(key))shards.set(key,[])
    shards.get(key).push(row)
  }
}
for(const province of regions)for(const city of province.cities){
  const id=city.code, sh=id===shanghai, region=regionIds.includes(id)
  const source=sh?'divisions':(region?'regions/':'mainland/')+id
  if(!existsSync(source+'.json')&&partial)continue
  const raw=read(source)
  const atlas=sh?'atlas':'geo/'+id
  const geo=existsSync(atlas+'.json')?read(atlas).areas:{}
  const history='history/'+id+'.bin'
  const extra=existsSync(history)?JSON.parse(gunzipSync(readFileSync(history))):{}
  for(const code of Object.keys(extra)){
    if(geo[code])throw Error('Duplicate outline '+id+' '+code)
    geo[code]=extra[code]
  }
  const places=[],codes=new Set()
  let towns=0,units=0
  const aliases=raw.aliases||{}
  for(const d of raw.districts){
    const [code,name,py,ts]=sh?[d.code,d.name,roman[d.name],d.towns]:d
    if(districts.has(code))throw Error('Duplicate district '+code)
    districts.add(code);codes.add(code)
    places.push([code,name,py,aliases[name]||''])
    towns+=ts.length
    for(const town of ts){
      const [tid,tn,tp,,us]=sh?[town.code,town.name,roman[town.name],town.kind,town.units]:town
      index(tid,tn,'',aliases,tp)
      codes.add(tid);units+=us.length
      for(const unit of us){
        const [uid,un,up]=sh?[unit.code,unit.name,roman[unit.name]]:unit
        index(uid,un,tn,aliases,up);codes.add(uid)
      }
    }
  }
  const mapped=[0,0,0]
  for(const code of Object.keys(geo)){
    if(!codes.has(code))throw Error('Unknown outline '+id+' '+code)
    mapped[code.length/3-2]++
  }
  const sheet='survey/'+id+'.bin'
  const survey=existsSync(sheet)?JSON.parse(gunzipSync(readFileSync(sheet)))[1].length:0
  catalog[id]={places,towns,units,mapped,history:Object.keys(extra).length,survey}
}
mkdirSync('search',{recursive:true})
for(const [key,rows] of shards)write('search/'+key,rows)
write('catalog',catalog)
console.log('Cities',Object.keys(catalog).length,'first-level entries',districts.size,'search shards',shards.size,
  'largest shard',Math.max(...[...shards.values()].map(a=>a.length)))
