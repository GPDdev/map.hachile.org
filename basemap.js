// Atlas outlines live in local linear lon/lat grids. Reproject the visible
// XYZ (Web Mercator) tiles into that same grid, including at high latitudes.
const deg=Math.PI/180
const mercator=lat=>(1-Math.asinh(Math.tan(Math.max(-85,Math.min(85,lat))*deg))/Math.PI)/2
const latitude=y=>Math.atan(Math.sinh(Math.PI*(1-2*y)))/deg
export function tileWindow(grid,cx,cy,z,w,h,kind){
  const [lng0,lat0,kx,ky]=grid
  const lng=lng0+cx/kx,lat=lat0+cy/ky
  const zoom=Math.max(1,Math.min(kind==='sat'?14:19,Math.round(Math.log2(360*kx*z/256))))
  const n=2**zoom
  const sx=u=>w/2+((u/n-.5)*360-lng)*kx*z
  const sy=v=>h/2+(latitude(v/n)-lat)*ky*z
  const dx=w/(720*kx*z),dy=h/(2*ky*z)
  const x0=Math.max(0,Math.floor((lng/360+.5-dx)*n)),x1=Math.min(n,Math.ceil((lng/360+.5+dx)*n))
  const y0=Math.max(0,Math.floor(mercator(lat-dy)*n)),y1=Math.min(n,Math.ceil(mercator(lat+dy)*n))
  return {x0,x1,y0,y1,sx,sy,zoom}
}

function url(kind,zoom,x,y){
  if(kind==='sat')return 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/'+zoom+'/'+y+'/'+x+'.jpg'
  return 'https://tile.openstreetmap.org/'+zoom+'/'+x+'/'+y+'.png'
}

// The browser manages HTTP caching. Request only what the visitor can see.
// Debounce motion, drop stale queue entries, and draw loaded tiles progressively.
export function createBasemap(grid,redraw,status){
  const cache=new Map()
  let key='',queue=[],timer,pending=0,stopped=false
  function pump(){
    while(!stopped&&queue.length&&pending<6){
      const src=queue.shift()
      if(cache.has(src))continue
      const image=new Image()
      const item={image,ready:false,failed:false}
      cache.set(src,item)
      pending++
      const settle=ok=>{
        pending--;item.ready=ok;item.failed=!ok
        if(stopped)return
        redraw();pump()
      }
      image.onload=()=>settle(true)
      image.onerror=()=>settle(false)
      image.src=src
    }
  }
  function clear(){
    queue=[];clearTimeout(timer);key=''
    for(const [src,item] of cache)if(item.failed)cache.delete(src)
    status('')
  }
  function draw(g,cx,cy,z,w,h,dpr,kind){
    const {x0,x1,y0,y1,sx,sy,zoom}=tileWindow(grid,cx,cy,z,w,h,kind)
    const next=[kind,x0,x1,y0,y1,zoom].join('/')
    const list=[]
    let failed=0,ready=0
    const pixel=v=>Math.round(v*dpr)/dpr
    const slices=2**Math.max(0,Math.ceil((12-zoom)/2))
    for(let x=x0;x<x1;x++)for(let y=y0;y<y1;y++){
      const src=url(kind,zoom,x,y),item=cache.get(src)
      if(!item){list.push([src,Math.abs(x+.5-(x1+x0)/2)+Math.abs(y+.5-(y1+y0)/2)]);continue}
      cache.delete(src);cache.set(src,item)
      if(item.failed)failed++
      if(!item.ready)continue
      ready++
      const l=pixel(sx(x)),r=pixel(sx(x+1))
      for(let j=0;j<slices;j++){
        const top=pixel(sy(y+j/slices)),bottom=pixel(sy(y+(j+1)/slices))
        g.drawImage(item.image,0,j*256/slices,256,256/slices,l,top,r-l,bottom-top)
      }
    }
    if(next!==key){
      key=next;queue=[];clearTimeout(timer)
      timer=setTimeout(()=>{queue=list.sort((a,b)=>a[1]-b[1]).map(v=>v[0]);pump()},125)
      const capacity=Math.max(100,(x1-x0)*(y1-y0)+24)
      for(const [src,item] of cache){
        if(cache.size<=capacity)break
        if(item.ready||item.failed)cache.delete(src)
      }
    }
    status(failed?'error':ready<(x1-x0)*(y1-y0)?'loading':'')
    return ready
  }
  return {draw,clear,destroy(){stopped=true;clear();cache.clear()}}
}
