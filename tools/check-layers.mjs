// Check the projected basemap at every city origin without fetching tiles.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {tileWindow,createBasemap} from '../basemap.js'
const grids=JSON.parse(readFileSync(new URL('../data/grids.json',import.meta.url)))
const close=(actual,expected)=>assert(Math.abs(actual-expected)<1e-5,`${actual} vs ${expected}`)
let checks=0
for(const [lng,lat,kx,ky] of Object.values(grids)){
  for(const [width,height,zoom] of [[360,300,.015],[1100,900,.3],[820,480,8]]){
    for(const layer of ['osm','sat']){
      const cx=1150,cy=1160
      const t=tileWindow([lng,lat,kx,ky],cx,cy,zoom,width,height,layer)
      assert(t.zoom>=1 && t.zoom<=(layer==='sat'?14:19))
      const n=2**t.zoom
      const x=((lng+cx/kx)/360+.5)*n
      const y=(1-Math.log(Math.tan(Math.PI/4+(lat+cy/ky)*Math.PI/360))/Math.PI)*n/2
      close(t.sx(x),width/2)
      close(t.sy(y),height/2)
      assert(t.sx(t.x0)<=.001 && t.sx(t.x1)>=width-.001)
      assert(t.sy(t.y0)<=.001 && t.sy(t.y1)>=height-.001)
      checks++
    }
  }
}
const wait=()=>new Promise(resolve=>setTimeout(resolve,180))
let urls=[],state
globalThis.Image=class{
  set src(value){
    urls.push(value)
    if(urls.length===1)this.onerror()
    else this.onload()
  }
}
const basemap=createBasemap(grids['3101'],()=>{},s=>{state=s})
const draw=kind=>basemap.draw({drawImage(){}},13500,8100,.25,390,340,1,kind)
draw('sat');draw('osm')
assert.equal(state,'loading')
await wait()
draw('osm')
assert.equal(state,'error')
assert(urls.every(s=>s.startsWith('https://tile.openstreetmap.org/')))
const n=urls.length
basemap.clear();draw('osm');await wait();draw('osm')
assert.equal(urls.length,n+1)
assert.equal(state,'')
draw('sat');await wait()
assert(urls.at(-1).includes('/s2cloudless-2025_3857/default/g/'))
basemap.destroy()
console.log('OK:',checks,'projection checks, tile scheduling, reuse and retry')
