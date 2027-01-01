import {expand,shanghai,regionIds,simple,bucket,nodeByCode,districtOf} from './national.js'
import {createMap, paints} from './map.js'
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const root=new URL('./',import.meta.url), lang=document.documentElement.dataset.locale
const languages={zh:'简体中文',fz:'繁體中文',en:'English',ja:'日本語',ko:'한국어',de:'Deutsch',fr:'Français',it:'Italiano'}
const cn=lang==='zh'||lang==='fz'
const data=async name=>{
  const res=await fetch(new URL(name+'.json',root))
  if(!res.ok)throw Error(res.status)
  return res.json()
}
const repo='https://github.com/GPDdev/map.hachile.org'
const icons={
 map:'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15M15 6v15',
 plan:'M3 21h18M5 21V6l9-3v18M14 10h5v11M9 8h1m-1 4h1m-1 4h1',
 rural:'M3 20V5q5-2 9 1 4-3 9-1v15q-5-2-9 1-4-3-9-1M12 6v15',
 pin:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0ZM14.4 10a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 1 1 4.8 0',
 down:'m6 9 6 6 6-6',next:'m9 6 6 6-6 6',back:'m15 5-7 7 7 7',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.5',
 world:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM3 12h18M12 3q-7 9 0 18 7-9 0-18Z',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
 layers:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 close:'m6 6 12 12M18 6 6 18',minus:'M5 12h14',plus:'M5 12h14M12 5v14',
 expand:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
 exit:'M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4',
 reset:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 2v4m0 12v4M2 12h4m12 0h4m-10 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
 external:'M13 4h7v7m0-7L10 14M9 5H4v15h15v-5',
 copy:'M9 9h11v12H9zM15 6V3H4v12h2',
 link:'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
 calendar:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16',
 list:'M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5',
 globe:'M12 21 4 7l8-4 8 4z'
}
const ico=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[k]}"/></svg>`
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn=(action,icon,title,label='')=>`<button type="button" data-a="${action}" title="${title}" aria-label="${title}">${ico(icon)}${label}</button>`
const external=(url,label)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}${ico('external')}</a>`
const attrs='https://www.openstreetmap.org/copyright'
const areas=new Map()
const places=new Map(),firstLevel=new Map()
const archiveURL='https://github.com/modood/Administrative-divisions-of-China/tree/c49d495b40ac73eb1a66f6eeae5f8fd10696f035'
let cityCode,city,baseText,catalog,grids,regional,isSH,viewCounts=false,routeTask=0
const rawFile=id=>(regionIds.includes(id)?'data/regions/':'data/mainland/')+id
const regionTitles={
  '7100':['twCounty','twTown','twUnit'],
  '8100':['district','hkArea'],
  '8200':['moCat','moArea']
}
const markers=id=>regionTitles[id]||['county','townUnits','units']
function labels(id){
  const [d,s,u]=markers(id).map(k=>baseText[k])
  if(regionIds.includes(id))return {...baseText,district:d,districts:d,streets:s,units:u||s,villages:u||s,dir:d,tdir:s,udir:u||s}
  if(id===shanghai)return baseText
  return {...baseText,district:d,districts:d,dir:baseText.counties}
}
function address(id){return id===shanghai?'geo/310000':'city/'+id}
const official=id=>(['1101','1201','3101','5001'].includes(id)?id.slice(0,2):id).padEnd(6,'0')
function target(page,code){
  if(/^(11|12|31|50)0000$/.test(code))return code.slice(0,2)+'01'
  if(page==='city'&&places.has(code))return code
  if(code?.startsWith('c')&&places.has(code.slice(1)))return code.slice(1)
  const fromDistrict=firstLevel.get(districtOf(code||''))?.id
  if(fromDistrict)return fromDistrict
  if(/^\d{4}00$/.test(code)&&places.has(code.slice(0,4)))return code.slice(0,4)
  return shanghai
}
function catalogIndex(){
  cities.forEach(p=>p.cities.forEach(c=>{
    const meta=catalog[c.code]
    if(!meta)return
    places.set(c.code,{...c,province:p.name,...meta})
    for(const [code,name,py,alias] of meta.places)firstLevel.set(code,{id:c.code,name,py,alias,code})
  }))
}
let t,db,cities,records,plans,qp,atlas,roman,chart,current,mode,level,filter='',district='',count=60,lastToast
const dialog=$('#dialog')
const stats=n=>n.children.filter(c=>c.kind!=='other')
const live=(t,n)=>n.filter(i=>i.kind===t).length
const fmt=n=>n.toLocaleString('en')
const match=(n,q)=>simple(n).includes(q)||roman[n]?.includes(q)
const findPlace=r=>db.districts.find(d=>d.name===r.district)
const rowNode=r=>{
  const d=findPlace(r),town=d?.towns.find(s=>s.name===r.town)
  const unit=town?.units.find(u=>u.name===r.village+'村委会')
  return unit||town||d||areas.get(cityCode)
}
function index(){
  areas.clear()
  const rootNode={name:city.name,code:cityCode,children:db.districts,kind:'city'}
  areas.set(cityCode,rootNode)
  db.districts.forEach((d,i)=>{
    d.children=d.towns;d.parent=rootNode;d.i=i;d.j=0;d.kind='district'
    areas.set(d.code,d)
    d.towns.forEach((n,j)=>{
      Object.assign(n,{children:n.units,parent:d,i,j})
      areas.set(n.code,n)
      n.units.forEach((u,k)=>{
        Object.assign(u,{children:[],parent:n,i,j:k})
        areas.set(u.code,u)
      })
    })
  })
  const all=[...areas.values()].reverse()
  for(const n of all){
    n.unitsBelow=n.code.length===12?[n]:n.children.flatMap(c=>c.unitsBelow)
  }
  for(const n of areas.values()){
    n.title=isSH&&n.code===cityCode?t.city:n.name
    n.py ||= roman[n.name]||''
    n.path=n.parent?[...n.parent.path,n]:[n]
    n.words=simple(n.path.map(i=>i.name).join(''))+' '+n.path.map(i=>i.py).join('')+' '+(regional?'':n.parent?n.code:official(city.code))+' '+simple(n.path.map(i=>i.alias||i.name).join(''))
  }
  for(const group of [plans,records])group.forEach((r,i)=>{
    r.n=rowNode(r);r.id=(group===records?'rural':'plan')+'/'+i
    r.key=simple([r.district,r.town,r.title,r.village,r.note,r.source,r.date,...r.names||[],...r.groupNames||[],...r.naturalNames||[]].join(' '))+
      ' '+r.n.words+' '+[...r.naturalNames||[],...r.groupNames||[],...r.names||[]].map(n=>roman[n]).join(' ')
  })
}
const options={roads:true,labels:true,base:'plain',opacity:100}
const opacityByMap={plain:100,osm:30,sat:18}
const historical='https://github.com/thedavidweng/china-village-boundaries'
const taiwanAtlas='https://github.com/dkaoster/taiwan-atlas'
const satellite='https://cloudless.eox.at/'
const sa='https://creativecommons.org/licenses/by-nc-sa/4.0/'
const eoxCredit=external(satellite,'EOxCloudless')+' by '+external('https://eox.at/','EOX IT Services GmbH')+' (Contains modified Copernicus Sentinel data 2025)'
async function packed(type,id){
  const response=await fetch(new URL('data/'+type+'/'+id+'.bin',root))
  if(!response.ok)throw Error(response.status)
  const blob=await response.blob()
  const gzip=(new Uint8Array(await blob.slice(0,2).arrayBuffer()))[0]===31
  return gzip?await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(await blob.text())
}
async function historyData(id,count){
  const extra=await packed('history',id)
  if(Object.keys(extra).length!==count)throw Error('Incomplete history')
  return extra
}
async function cityAtlas(place,sh){
  const id=place.code
  const [geo,extra]=await Promise.all([
    data(sh?'data/atlas':'data/geo/'+id),
    place.history?historyData(id,place.history).catch(()=>null):{}
  ])
  Object.assign(geo.areas,extra)
  geo.grid=grids[id]
  geo.macau=id==='8200'
  geo.missing=extra===null
  geo.derived=Object.values(geo.areas).filter(a=>a.s>=100).length
  return geo
}
function tileState(state){
  const el=$('#tileState')
  if(el.dataset.state===state)return
  el.dataset.state=state
  el.hidden=!state
  el.textContent=state==='error'?t.tileFailure:state?t.loading:''
}
function syncBase(){
  const {base,opacity}=options
  $$('[data-base]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.base===base))
  $('[data-opt="roads"]').parentNode.hidden=!isSH||base!=='plain'
  $$('[data-opt]').forEach(input=>input.checked=options[input.dataset.opt])
  $('#opacity').value=opacity
  $('#opacityValue').textContent=opacity+'%'
  const osm=external(attrs,'© OpenStreetMap contributors')
  const credits=[]
  if(!regional||city.code==='8200'||base==='osm')credits.push(osm)
  if(regional&&city.code!=='8200')credits.push(external(atlas?.url||db.url,atlas?.source||db.source))
  if((city.survey||city.history)&&!atlas?.missing)credits.push(city.code==='7100'?external(taiwanAtlas,'Taiwan Atlas 2021'):external(historical,t.historical))
  if(base==='sat')credits.push(eoxCredit+' '+external(sa,'CC BY-NC-SA 4.0'))
  $('#atlas').classList.toggle('satellite',base==='sat')
  $('.attribution').innerHTML=`<button data-a="info">${t.reference}</button> | ${credits.join(' | ')}`
}
function setBase(base){
  options.base=base
  options.opacity=opacityByMap[base]
  syncBase()
  chart?.toggle('base',base)
  chart?.toggle('opacity',options.opacity)
}
function originTag(code){
  const s=atlas?.areas[code]?.s
  if(s==null)return ''
  const label=s>=100?t.estimate:s===80?'Taiwan Atlas 2021':t.historical
  return `<button data-a="info" class="originTag">${ico('layers')}${label}</button>`
}
async function loadCity(id,task){
  const place=places.get(id),sh=id===shanghai,region=regionIds.includes(id)
  const main=$('main')
  main.inert=true
  main.classList.add('busy')
  main.dataset.loading=baseText.loading
  const file=sh?'data/divisions':rawFile(id)
  let bundle
  try{
    bundle=await Promise.all([data(file),
      place.mapped.some(Boolean)?cityAtlas(place,sh).catch(()=>null):null,
      ...(sh?['settlements','plans','qingpu'].map(k=>data('data/'+k)):[])])
  }catch(err){
    if(task===routeTask)modal(place.name,`<button data-a="retry" class="primary">${baseText.retry}</button> <button data-a="city">${baseText.choose}</button>`)
    return false
  }finally{
    if(task===routeTask){main.inert=false;main.classList.remove('busy')}
  }
  if(task!==routeTask)return false
  chart?.destroy()
  chart=null
  city=place;isSH=sh;regional=region
  t=labels(id)
  cityCode=isSH?'310000':'c'+id
  const [raw,geo,r=[],p=[],q=[]]=bundle
  db=sh?raw:expand(raw)
  db.url ||= archiveURL
  db.asOf ||= '2023-06-30'
  records=r;plans=p;qp=q;atlas=geo
  index()
  const heading=sh?t.city:city.name
  document.title=heading+' | '+t.title
  $('.city').innerHTML=ico('pin')+'<small>'+t.nation+'</small><span>'+esc(heading)+'</span>'+ico('down')
  $('.city').title=t.choose+' / '+heading
  const old=$('canvas'),canvas=old.cloneNode()
  old.replaceWith(canvas)
  $('#mapTip').hidden=true
  $('#settings').hidden=true
  if(geo?.missing){
    const mapped=[0,0,0]
    for(const code of Object.keys(geo.areas))mapped[code.length/3-2]++
    city={...place,mapped}
  }
  syncBase()
  if(geo)chart=createMap(canvas,geo,areas,t,chooseOnMap,highlight,updateLevel,options,tileState)
  viewCounts=!chart
  return true
}
async function start(){
  [baseText,cities,roman,catalog,grids]=await Promise.all([data('lang/'+lang),data('data/cities'),data('data/roman'),data('data/catalog'),data('data/grids')])
  t=baseText
  catalogIndex()
  $('#app').innerHTML=`
    <header>
      <a class="brand" href="${root.href+(lang==='zh'?'':lang+'/')}"><img src="${root.href}icon.svg" alt=""><b>${t.title}</b></a>
      <button data-a="city" class="city" title="${t.choose}">${ico('pin')}${t.nation}${ico('down')}</button>
      <nav aria-label="${t.nav}">${['geo','plan','rural'].map(k=>`<button data-tab="${k}">${ico(k==="geo"?"map":k)}${t[k]}</button>`).join('')}</nav>
      <div class="options">
      ${btn('info','info',t.about,'<span>'+t.about+'</span>')}
      <div class="lang">${ico('world')}<select aria-label="${t.language}" id="language">${Object.entries(languages).map(([k,v])=>`<option value="${k}" ${lang===k?'selected':''}>${v}</option>`).join('')}</select>${ico('down')}</div>
      </div>
    </header>
    <main>
      <aside>
        <div class="searchBox">${ico('search')}<input type="search" autocomplete="off" id="search"><kbd>/</kbd>${btn('clear','close',t.clear)}</div>
        <div id="panel"></div>
      </aside>
      <section id="atlas" aria-label="${t.geo}">
        <div id="comparison" hidden></div>
        <button id="view" data-a="view"></button>
        <canvas tabindex="0" aria-label="${t.geo}"></canvas>
        <div class="layers" role="group" aria-label="${t.base}">${ico('layers')}${['districts','streets','villages'].map((l,i)=>`<button data-l="${i}">${t[l]}</button>`).join('')}<button hidden data-l="3" title="${t.survey}" aria-label="${t.survey}">${ico('calendar')}<span>${t.survey}</span></button></div>
        <div id="baseTabs" role="group" aria-label="${t.basemap}">${['plain','osm','sat'].map((k,i)=>`<button data-base="${k}">${ico(['layers','map','world'][i])}${t[k]}</button>`).join('')}</div>
        <div id="tileState" role="status" hidden></div>
        <div class="mapTools">${btn('menu','layers',t.menu)}${btn('expand','expand',t.expand)}</div>
        <div id="settings" hidden><b>${t.menu}</b>
          <label for="opacity">${t.opacity}<output id="opacityValue" for="opacity"></output></label>
          <input type="range" id="opacity" min="0" max="100" value="100">
          ${['roads','labels'].map(k=>`<label><input type="checkbox" data-opt="${k}" checked>${t[k]}</label>`).join('')}</div>
        <div id="north" aria-hidden="true">N<svg viewBox="0 0 20 30"><path d="M10 1 2 28 10 23Z" fill="#193e45"/><path d="M10 1 18 28 10 23Z" fill="#fff"/></svg></div>
        <div class="zoom">${btn('reset','reset',t.reset)}<div>${btn('plus','plus',t.in)}${btn('minus','minus',t.out)}</div></div>
        <div id="mapTip" hidden></div>
        <div id="scale"></div>
        <button id="notice" data-a="info" hidden></button>
        <div class="attribution"></div>
      </section>
    </main>`
  $('#language').onchange=e=>{const k=e.target.value;location.href=root.href+(k==='zh'?'':k+'/')+location.hash}
  const input=$('#search')
  input.oninput=()=>{count=60;render()}
  document.addEventListener('keydown',e=>{
    if(dialog.open)return
    if(e.key==='/'&&e.target!==input){e.preventDefault();input.focus()}
    if(e.key==='Escape'){
      if($('#atlas').classList.contains('full'))fullscreen()
      else if(input.value){input.value='';render()}
      else $('#settings').hidden=true
    }
  })
  $('#panel').onpointerover=e=>{
    const row=e.target.closest('[data-hover]')
    if(row && e.pointerType==='mouse')chart?.preview(row.dataset.hover)
  }
  $('#panel').onpointerout=e=>{if(e.target.closest('[data-hover]'))chart?.preview('')}
  $('#opacity').oninput=e=>{
    options.opacity=opacityByMap[options.base]=e.target.valueAsNumber
    $('#opacityValue').textContent=options.opacity+'%'
    chart?.toggle('opacity',options.opacity)
  }
  document.onchange=e=>{
    if(e.target.dataset.opt){
      const key=e.target.dataset.opt
      options[key]=e.target.checked
      chart?.toggle(key,options[key])
    }
    if(e.target.id==='kinds'){
      const wanted=e.target.value
      for(const row of document.querySelectorAll('.scroll .row'))row.hidden=!!wanted&&areas.get(row.dataset.code).kind!==wanted
      const label=$('.scroll .minor')
      if(label)label.hidden=!!wanted&&wanted!=='other'
      $('.scroll').scrollTop=0
    }
    if(e.target.id==='scope'){
      district=e.target.value;current=areas.get(district||cityCode);level=current.parent?1:0
      history.replaceState(null,'','#'+mode+(district?'//'+district:''))
      chart?.set(current.code,level);render()
    }
  }
  document.addEventListener('click',click)
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()})
  window.onhashchange=route
  await route()
  $('#boot').remove()
}
function highlight(c){
  $('.row.hot')?.classList.remove('hot')
  if(c) $('.row[data-hover="'+c+'"]')?.classList.add('hot')
}
function updateLevel(l,focus){
  $$('[data-l]').forEach(b=>{
    const i=+b.dataset.l
    b.disabled=false
    b.hidden=i===3?!city.survey||atlas.missing:!city.mapped[i]
    if(i<3)b.textContent=[t.districts,t.streets,t.villages][i]
    b.setAttribute('aria-pressed',i===l)
  })
  const msg=$('#notice')
  if(l===3){
    msg.hidden=false
    msg.innerHTML=ico('info')+t.survey+' / '+fmt(city.survey)+' / '+t.unlinked
    return
  }
  const macau=city.code==='8200'
  const group=macau&&current.code.startsWith('820002')
  const missing=current.code!==cityCode&&!atlas.areas[current.code]&&!(macau&&current.code.length===6)
  const total=macau?(group?26:7):[city.places.length,city.towns,city.units][l]
  const mapped=macau?(group?(atlas.missing?0:25):7):city.mapped[l]
  const dashed=l===1&&atlas.derived>0
  msg.hidden=!atlas.missing&&!missing&&!dashed&&mapped===total
  const legend=dashed?'<span class="dash"></span>'+t.estimate+' &nbsp; ':''
  msg.innerHTML=ico('info')+(atlas.missing?t.historyError:missing?(focus?t.fallback:t.noMatch):legend+t.mapped+' '+fmt(mapped)+' / '+fmt(total))
}
function showComparison(){
  const panel=$('#comparison'),button=$('#view')
  $('#atlas').classList.toggle('countView',viewCounts)
  button.hidden=!chart
  button.setAttribute('aria-label',viewCounts?t.geo:t.compare)
  button.innerHTML=viewCounts?ico('map')+t.geo:ico('list')+t.compare
  panel.hidden=!viewCounts
  if(!viewCounts)return
  const scope=current.path.findLast(p=>p.children.some(c=>c.children.length))||current
  const rows=scope.children.map(c=>{
    const n=c.unitsBelow.length
    const v=live('village',c.unitsBelow),u=live('community',c.unitsBelow)
    return {c,v,u,n:n||c.children.length}
  }).sort((a,b)=>b.n-a.n)
  const total=rows.reduce((s,x)=>s+x.n,0),max=rows[0]?.n||1
  const split=!regional&&scope.unitsBelow.length
  const subtitle=split?[['community',t.community],['village',t.village],['other',t.other]].map(([k,title])=>`<span><i class="${k}"></i>${title}</span>`).join(''):''
  panel.innerHTML=`<div class="compareTitle"><div><small>${!chart?t.noOutline:t.compare}</small>
    <h2>${esc(scope.title)} <em>${fmt(total)} ${scope.unitsBelow.length?t.units:t.streets}</em></h2></div>
    <div class="countKey">${subtitle}</div></div>
    <div class="bars">${rows.map(({c,n,v,u})=>`<button class="barRow" data-code="${c.code}">
      <span>${esc(c.name)}</span><span class="track"><i class="community" style="width:${100*u/max}%"></i><i class="village" style="width:${100*v/max}%"></i><i class="${split?'other':'community'}" style="width:${100*(n-v-u)/max}%"></i></span><b>${n?fmt(n):"—"}</b></button>`).join('')||empty(t.noChildren)}</div>`
}
function fullscreen(){
  const full=$('#atlas').classList.toggle('full')
  const button=$('[data-a="expand"]')
  button.innerHTML=ico(full?'exit':'expand')
  button.title=full?t.exit:t.expand
  button.setAttribute('aria-label',button.title)
}
function go(s){
  const hash='#'+s
  if(location.hash===hash)route()
  else location.hash=hash
}
let sheetTask=0
async function showSheet(button){
  const task=++sheetTask,previous=chart
  button.disabled=true
  $('#notice').hidden=false
  $('#notice').textContent=t.loading
  button.setAttribute('aria-busy','true')
  try{
    const [source,rows]=atlas.sheet||await packed('survey',city.code)
    if(task!==sheetTask||chart!==previous)return
    if(rows.length!==city.survey)throw Error('Incomplete sheet')
    atlas.sheet=[source,rows]
    chart.showSheet(rows)
  }catch{
    if(chart===previous&&task===sheetTask){
      $('#notice').hidden=false
      $('#notice').textContent=t.historyError
    }
  }finally{
    button.disabled=false
    button.removeAttribute('aria-busy')
  }
}
function chooseOnMap(code){
  if(code.startsWith('h')){
    const i=+code.slice(1)
    const [label,record]=atlas.sheet[1][i]
    const match=typeof record==='string'?areas.get(record):null
    modal(t.survey,`<h3>${esc(label||match?.name||'#'+(i+1))}</h3><p>${t.sheetNote}</p>
      ${match?`<button class="primary" data-code="${match.code}">${esc(match.name)} ${match.code}</button>`:''}
      <p>${t.historyNote}</p><div class="refs">${external(historical,t.sourceMap)}</div>`)
    return
  }
  if(mode==='geo')return pick(code)
  if($('#atlas').classList.contains('full'))fullscreen()
  go(mode+'//'+code)
}
function pick(code){
  if($('#atlas').classList.contains('full'))fullscreen()
  go(code===cityCode?address(city.code):'geo/'+code)
}
async function route(){
  sheetTask++
  const task=++routeTask
  if(dialog.open)dialog.close()
  resultQuery='';results=[];lookupId++;clearTimeout(lookupTimer)
  const [page,id,scope]=location.hash.slice(1).split('/')
  const nextMode=['plan','rural'].includes(page)?page:'geo'
  const dest=target(page,nextMode==='geo'?id:scope)
  if(city?.code!==dest||$('main').classList.contains('busy')){
    if(!await loadCity(dest,task))return
  }
  mode=nextMode
  current=areas.get(page==='city'?cityCode:mode==='geo'?id:scope)||areas.get(cityCode)
  if(mode==='geo'&&current.code===cityCode&&city.places.length===1)current=current.children[0]
  district=mode==='geo'?'':current.parent?current.code.slice(0,6):''
  filter='';count=60
  const input=$('#search')
  input.value='';input.placeholder=mode==='geo'?t.search:t.filter
  input.setAttribute('aria-label',input.placeholder)
  $$('[data-tab]').forEach(b=>b.setAttribute('aria-current',String(b.dataset.tab===mode)))
  const desired=current.code===cityCode?0:current.code.length===6?1:2
  level=desired
  if(chart){
    const available=Object.keys(atlas.areas).filter(code=>current.code===cityCode||code.startsWith(current.code))
    while(level>0&&!available.some(k=>k.length===(level+2)*3))level--
    if(!city.mapped[level])level=city.mapped.findIndex(Boolean)
    if(current.code.length===12&&!atlas.areas[current.code]&&atlas.areas[current.code.slice(0,9)])level=1
    if(current.code.length===9&&atlas.areas[current.code]&&level===0)level=1
  }
  if(mode!=='geo'&&chart)viewCounts=false
  showComparison()
  chart?.set(current.code,level)
  render()
  if(mode!=='geo'&&isSH&&/^\d+$/.test(id))openItem(mode,id)
}
function searchRows(q){
  const score=n=>n.name===q||n.code===q?-1:simple(n.name).startsWith(q)||n.py.startsWith(q)?0:n.name.includes(q)?1:2
  const found=[...areas.values()].filter(n=>(n.parent||city.places.length!==1)&&n.words.includes(q)).sort((a,b)=>score(a)-score(b)||a.code.length-b.code.length)
  const articles=[...records,...plans].filter(r=>r.key.includes(q))
  return {found,articles}
}
let lookupId=0,lookupTimer
const cachedShards=new Map()
function summaryHit(code,name,subtitle,tag){
  const attr=code.startsWith('c')?'data-city="'+code.slice(1)+'"':'data-code="'+code+'"'
  return `<button class="row remote" ${attr}>${ico('pin')}<span>${esc(name)}<small>${esc(subtitle)}</small></span><em>${esc(tag)}</em>${ico('next')}</button>`
}
function globalPlaces(q,includeCurrent=false){
  const output=[]
  for(const c of places.values()){
    if(!includeCurrent&&c===city)continue
    if(match(c.name,q)||c.code===q||(!regionIds.includes(c.code)&&official(c.code)===q))
      output.push(summaryHit('c'+c.code,c.name,c.province,t.national))
  }
  for(const d of firstLevel.values()){
    const c=places.get(d.id)
    if((!includeCurrent&&c===city)||(c.name===d.name&&(d.code!==q||official(c.code)===q)))continue
    if(simple(d.name).includes(q)||d.py.includes(q)||(!regionIds.includes(c.code)&&d.code===q)||(d.alias&&simple(d.alias).includes(q)))
      output.push(summaryHit(d.code,d.name,c.name,t[markers(d.id)[0]]))
  }
  return output
}
async function lookup(q){
  if(/^\d{9}(\d{3})?$/.test(q)){
    const id=firstLevel.get(districtOf(q))?.id
    if(!id||regionIds.includes(id)||id===city.code)return []
    const source=await data(id===shanghai?'data/divisions':rawFile(id))
    if(id!==shanghai){
      const r=nodeByCode(source,q)
      return r?[r]:[]
    }
    const d=source.districts.find(d=>d.code===districtOf(q))
    const n=d?.towns.find(n=>n.code===q.slice(0,9))
    const v=q.length===9?n:n?.units.find(v=>v.code===q)
    return v?[[q,v.name,v===n?'':n.name]]:[]
  }
  const id=bucket(q)
  if(!id)return []
  if(!cachedShards.has(id)){
    const rows=await data('data/search/'+id)
    if(cachedShards.size>=6)cachedShards.delete(cachedShards.keys().next().value)
    cachedShards.set(id,rows)
  }
  const matches=new Map()
  for(const r of cachedShards.get(id)){
    if(firstLevel.get(districtOf(r[0])).id===city.code)continue
    if((r[3]||simple(r[1])).startsWith(q))matches.set(r[0],r)
  }
  return [...matches.values()].sort((a,b)=>Number(simple(b[1])===q)-Number(simple(a[1])===q)||a[0].length-b[0].length)
}
function remoteRow([code,name,parent]){
  const d=firstLevel.get(districtOf(code)),c=places.get(d.id)
  const path=[...new Set([c.name,d.name,parent])].filter(Boolean).join(' / ')
  return summaryHit(code,name,path,t[markers(d.id)[code.length===9?1:2]])
}
let results=[],resultQuery=''
function render(){
  clearTimeout(lookupTimer)
  const generation=++lookupId
  const query=$('#search').value.trim(),q=simple(query)
  $('.searchBox').classList.toggle('filled',!!query)
  let html
  if(mode!=='geo')html=isSH?archive(q):`<div class="archHead"><h1>${t[mode]}</h1><p>${t.noArchive}</p><button class="primary" data-a="visitSH">${t.backSH}</button></div>`
  else if(q){
    const {found,articles}=searchRows(q)
    const hits=[...found.slice(0,6),...articles,...found.slice(6)]
    const nationwide=globalPlaces(q)
    const localRows=hits.slice(0,count).map(r=>r.id?archiveRow(r):row(r,true)).join('')
    const pending=resultQuery!==q&&!!(bucket(q)||/^\d{9}(\d{3})?$/.test(q))
    const remote=resultQuery===q?results:[]
    const total=nationwide.length+remote.length+hits.length
    const cross=[...nationwide.slice(0,count),...remote.slice(0,Math.max(0,count-nationwide.length)).map(remoteRow)]
    html=`<div class="listTitle">${t.results}<em>${fmt(total)}</em></div>
      <div class="scroll">${localRows}${hits.length>count?more():''}
      ${cross.length?'<div class="minor">'+t.otherCities+' ('+fmt(nationwide.length+remote.length)+')</div>'+cross.join(''):''}
      ${pending?'<div class="minor">'+t.loading+'</div>':!total?empty(t.empty):''}
      ${nationwide.length+remote.length>count?more():''}</div>`
    if(pending)lookupTimer=setTimeout(async()=>{
      try{
        const found=await lookup(q)
        if(generation!==lookupId)return
        results=found;resultQuery=q;render()
      }catch{
        if(generation===lookupId)$('#panel .scroll').insertAdjacentHTML('beforeend','<button class="more" data-a="more">'+t.retry+'</button>')
      }
    },210)
  }else html=directory(current)
  $('#panel').innerHTML=html
  $('#panel').scrollTop=0
}
function empty(s){return '<div class="empty">'+ico('search')+s+'</div>'}
function more(){return '<button class="more" data-a="more">'+t.more+'</button>'}
function kindOf(n){
  if(n.code===cityCode)return city.name
  if(regional)return t[markers(city.code)[n.code.length/3-2]]
  if(n.code.length===12&&n.code.endsWith('398'))return t.group
  return n.kind==='other'?(n.code.length===9?t.otherTown:t.otherUnit):t[n.kind]
}
function row(n,search=false){
  const k=n.code.length
  const path=n.path.slice(1,-1).map(p=>p.name).join(' / ')
  const sub=search||!cn||(!regional&&k===12)
  const count=k===6?n.children.length+' '+(regional?t.streets:t.townUnits):n.children.length+' '+t.units
  const mark=n.i!==undefined?paints[(k===6?n.i:n.i*7+n.j*3)%paints.length]:'#0a9678'
  const detail=search?[path,regional?'':n.parent?n.code:official(city.code)].filter(Boolean).join(' / '):k===12&&!regional?n.code:n.py
  return `<button class="row" data-code="${n.code}" data-hover="${n.code}">
    <i style="background:${mark}"></i>
    <span>${esc(n.title)}${sub&&detail?'<small>'+esc(detail)+'</small>':''}</span>
    <em>${esc(search||!n.children.length?kindOf(n):count)}</em>${ico('next')}</button>`
}
function summary(n){
  const units=n.unitsBelow
  const statsList=[]
  if(n.code===cityCode){
    statsList.push([n.children.length,t.district],[city.towns,regional?t.streets:t.townUnits])
    if(city.units)statsList.push([city.units,t.units])
  }else if(regional){
    if(n.code.length===6)statsList.push([n.children.length,t.streets])
    if(units.length)statsList.push([units.length,t.units])
  }else{
    statsList.push(n.code.length===6?[n.children.length,t.townUnits]:[units.length,t.units],
      [live('community',units),t.community],[live('village',units),t.village])
  }
  return '<div class="stats" style="grid-template-columns: repeat('+statsList.length+',1fr)">'+statsList.map(([v,label])=>`<div><strong>${fmt(v)}</strong><span>${label}</span></div>`).join('')+'</div>'
}
function displayCode(){
  if(current.code!==cityCode)return current.code
  return official(city.code)
}
function directory(n){
  const direct=n===areas.get(cityCode).children[0]&&city.places.length===1
  const main=n.code===cityCode||direct,leaf=!n.children.length
  let items=n.children,aux=regional?[]:items.filter(x=>x.kind==='other')
  const normal=regional?items:items.filter(x=>x.kind!=='other')
  const extras=aux.length?`<div class="minor">${n.code.length===6?t.otherTown:t.otherUnit} (${aux.length})</div>`+aux.map(x=>row(x)).join(''):''
  const head=main?'':`<div class="trail">${n.path.slice(city.places.length===1?1:0,-1).map(p=>`<button data-code="${p.code}">${p.title}</button>`).join(ico('next'))}</div>`
  const relevant=group=>group.filter(r=>r.n.code.startsWith(n.code))
  const p=relevant(plans),r=relevant(records)
  const kinds=[...new Set(items.map(x=>x.kind))]
  const selector=regional||kinds.length<=1?'':`<select id="kinds" aria-label="${t.filter}">
    <option value="">${t.all} (${items.length})</option>
    ${kinds.map(k=>`<option value="${k}">${t[k]} (${live(k,items)})</option>`).join('')}</select>`
  const related=main?'':`<div class="related">${[['plan',p],['rural',r]].filter(([,v])=>v.length).map(([key,v])=>`<button data-doc="${v.length===1?v[0].id:key+'//'+n.code}">${ico(key)}${t[key]} (${v.length})</button>`).join('')}</div>`
  return `<div class="intro">
    ${head}
    <div class="heading">${main?'':btn('back','back',t.back)}<h1>${esc(n.title)}</h1>${btn('link','link',t.link)}</div>
    <div class="metadata">
    ${regional?'':`<button class="code" data-a="copy" title="${t.copy}">${n===areas.get(cityCode)?displayCode():n.code}${ico('copy')}</button>`}
    <button class="stamp" data-a="info" title="${t.about}">${ico('calendar')}${esc(db.asOf)}</button></div>
    ${originTag(n.code)}
    ${leaf?'':summary(n)}
    ${related}
    </div>`+(leaf?unitCard(n,r):`
    <div class="listTitle">${ico('list')}${main&&!direct?t.dir:n.code.length===6?t.tdir:t.udir}${selector||'<em>'+items.length+'</em>'}</div>
    <div class="scroll">${normal.map(x=>row(x)).join('')}${extras}${!items.length?empty(t.noChildren):''}</div>`)
}
function cityKinmen(){return places.get('7100').places.find(d=>d[1]==='金門縣')[0]}
function unitCard(n,r){
  const area=atlas?.areas[n.code]
  const address=[...new Set(n.path.map(p=>p.name))]
  const url='https://uri.amap.com/search?keyword='+encodeURIComponent(address.join(''))+'&city='+encodeURIComponent(city.name)+'&callnative=0'
  return `<div class="scroll unitinfo">
    <div class="minor">${kindOf(n)}</div>
    <p>${esc(address.join(' / '))}</p>
    ${r.map(x=>recordBody(x)).join('')}
    ${n.code==='350527'?'<button class="primary" data-code="'+cityKinmen()+'">'+esc(places.get('7100').name)+' / 金門縣</button>':''}
    <div class="noticeBox">${ico('info')}${!area?(n.path.some(p=>atlas?.areas[p.code])?t.fallback:t.noOutline):area.s===80?t.twHistory:area.s!=null?t.historyNote:t.mapNote}</div>
    <div class="links">${external(url,t.lookup)}${area?.s!=null?external(area.s===80?taiwanAtlas:historical,t.sourceMap):area?.id?external('https://www.openstreetmap.org/relation/'+area.id,t.sourceMap):''}${external(db.url,regional?db.source:t.archive)}</div>
    </div>`
}
const recordType=r=>r.village?t.rural:r.type==='plan'?t.planType:t[r.type]
function archiveRow(r){
  return `<button class="entry" data-doc="${r.id}" data-hover="${r.n.code}">
    <span class="suptitle"><span>${esc(r.district||t.areas)} ${esc(r.town)}</span><em>${r.date||t.unknown}</em></span>
    <strong>${esc(r.village||r.title)}</strong>
    <span class="caption">${r.village?ruralCounts(r):esc(r.note)}</span>
    <span class="tag">${ico(r.village?'rural':'plan')}${recordType(r)}</span>${ico('next')}</button>`
}
function ruralCounts(r){
  const totals=['natural','group'].map(k=>r[k+'Count']!=null?t[k]+' '+r[k+'Count']:r[k+'Names'].length?t[k]+' ('+t.listed+' '+r[k+'Names'].length+')':'').filter(Boolean)
  return totals.join('  /  ')||esc(r.note)
}
function archive(q){
  const isPlan=mode==='plan',list=isPlan?plans:records
  const options=isPlan?['centers','settlements','zones','planType']:['natural','group','countOnly']
  const scope=current.code.length>6?current.code:district
  const shown=list.filter(r=>(!scope||r.n.code.startsWith(scope))&&(!q||r.key.includes(q))&&
    (!filter||(isPlan?r.type===(filter==='planType'?'plan':filter):filter==='countOnly'?!r.groupNames.length&&!r.naturalNames.length:r[filter+'Names'].length||r[filter+'Count']!=null)))
  const hasQP=!isPlan&&(!district||district==='310118')&&(!q||simple(t.qp+t.qpNote+qp.map(r=>r.town).join('')).includes(q))
  return `<div class="archHead">
    <h1>${t[mode]} <em>${shown.length} / ${list.length}</em></h1>
    <p>${isPlan?t.planIntro:t.ruralIntro} ${cn?'':t.chinese}</p>
    <div class="filters">
      <select id="scope" aria-label="${t.districtFilter}"><option value="">${t.allArea}</option>${db.districts.map(d=>`<option value="${d.code}" ${district===d.code?'selected':''}>${d.name}</option>`).join('')}</select>
      ${['',...options].map(f=>`<button data-f="${f}" aria-pressed="${filter===f}">${t[f||'all']}</button>`).join('')}
    </div>
    ${current.code.length>6?`<button class="scope" data-a="scope">${current.name}${ico('close')}</button>`:''}
    </div>
    <div class="scroll">
      ${hasQP?`<button class="qp" data-a="qp">${ico('list')}${t.qp}${ico('next')}</button>`:''}
      ${shown.map(archiveRow).join('')||empty(t.noData)}
    </div>`
}
function modal(title,html){
  dialog.innerHTML=`<article><div class="dialogTitle"><h2 id="modalTitle">${esc(title)}</h2>${btn('close','close',t.close)}</div><div class="body">${html}</div></article>`
  dialog.setAttribute('aria-labelledby','modalTitle')
  if(!dialog.open)dialog.showModal()
  $('.body').scrollTop=0
}
function recordBody(r){
  return `<p lang="zh">${esc(r.note)}</p>
    ${['natural','group'].map(k=>{
      const names=r[k+'Names'],num=r[k+'Count']
      if(!names.length&&num==null)return ''
      return `<h3>${t[k]} ${num!=null?'<em>'+t.total+' '+num+'</em>':''}</h3>
        ${tags(names)}${names.length&&(num==null||num>names.length)?'<p class="muted">'+t.partial+'</p>':''}`
    }).join('')}
    ${source(r)}`
}
function tags(names){return '<div class="tags">'+names.map(n=>'<span>'+esc(n)+'</span>').join('')+'</div>'}
function source(r){
  return `<div class="reference"><small>${t.source} / ${r.date||t.unknown}</small>${external(r.url,r.source)}
    ${r.url.includes('d517dd22e94b43939d95e691282c45db')?external('https://finance.sina.cn/2022-04-19/detail-imcwiwst2823511.d.html',cn?'新浪转载':'Sina') : ''}</div>`
}
function openItem(type,id){
  const r=(type==='plan'?plans:records)[id]
  if(!r?.n)return
  const n=r.n
  chart?.set(n.code,n.code.length>6?1:0)
  modal(r.village||r.title,`<div class="subtitle">${esc(r.district||t.areas)} ${esc(r.town)} / ${recordType(r)}</div>
    ${r.period?`<p>${t.period} ${esc(r.period)}</p>`:''}
    ${r.village?recordBody(r):'<p lang="zh">'+esc(r.note)+'</p>'+tags(r.names)+source(r)}
    <div class="dialogActions"><button class="primary" data-code="${n.code}">${ico('map')}${t.placeMap}</button>${btn('link','link',t.link,t.link)}</div>`)
}
function qingpu(){
  modal(t.qp,`<p>${t.qpNote}</p><table><thead><tr><th>${t.place}</th><th>${t.village}</th><th>${t.group}</th></tr></thead>
    <tbody>${qp.map(r=>`<tr><td><button data-code="${rowNode({district:'青浦区',town:r.town}).code}">${r.town}</button></td><td>${r.villages}</td><td>${r.groupCount}</td></tr>`).join('')}</tbody></table>
    ${source({url:'https://www.shqp.gov.cn/water/water/upload/202206/0621_104408_463.pdf#page=19',source:'青浦区农村生活污水治理专项规划（2019年~2025年）',date:'2021-09-15'})}`)
}
function info(){
  const local=atlas?[...areas.values()].filter(n=>n.code.length===9&&n.children.some(u=>atlas.areas[u.code])):[]
  const shapeSource=regional&&city.code!=='8200'
  const totals=[city.places.length,city.towns,city.units]
  const layers=[t.districts,t.streets,t.villages]
  const coverage=totals.map((n,i)=>n?layers[i]+' '+fmt(city.mapped[i])+' / '+fmt(n):'').filter(Boolean)
  modal(t.about,`<h3>${esc(city.name)} <em>${esc(db.asOf)}</em></h3>
    <p>${regional?t.localData:t.codes}</p>
    <div class="refs">${external(db.url,regional?db.source:t.archive)}${regional?'':external('https://www.stats.gov.cn/sj/tjbz/gjtjbz/202302/t20230213_1902741.html',t.rules)}</div>
    <h3>${t.mapped} <em>${shapeSource?'':'OSM 2026-12-31'}${city.code==='5001'?' / 江北区、渝北区 2023-06-30':''}</em></h3>
    <p>${t.mapNote} ${t.coast}</p>
    <p class="numbers">${coverage.join(' &nbsp; ')}</p>
    ${city.survey?`<p><b>${t.survey} ${fmt(city.survey)}</b> ${t.sheetNote}</p>`:''}
    ${city.history||city.survey?`<p>${city.code==='7100'?t.twHistory:t.historyNote}</p>
    <div class="refs">${external(city.code==='7100'?taiwanAtlas:historical,t.sourceMap)}${external(repo+'/blob/main/data/HISTORY.md',t.sources)}</div>`:''}
    <div class="outlineList">${local.map(n=>`<button data-code="${n.code}">${esc(n.name)} ${n.children.filter(u=>atlas.areas[u.code]).length}/${n.children.length}</button>`).join('')}</div>
    <div class="refs">${shapeSource?external(atlas?.url||db.url,atlas?.source||db.source):external(attrs,'© OpenStreetMap contributors (ODbL)')}${isSH?external('https://shanghai.tianditu.gov.cn/map/data/standardMap/上海市标准地图/17-上海市行政区划示意图.pdf',t.official):''}</div>
    <h3>${t.basemap}</h3><p>${t.tileNote}</p>
    <div class="refs">${external(attrs,'© OpenStreetMap contributors')}${eoxCredit}${external(sa,'CC BY-NC-SA 4.0')}</div>
    <h3>${t.plan} / ${t.rural}</h3><p>${isSH?t.limits:t.noArchive} ${t.chinese}</p>
    <div class="refs">${external(repo+'#readme',t.sources)}${external(repo+'/issues',t.feedback)}</div>`)
}
function cityPicker(){
  modal(t.nation,`<div class="searchBox">${ico('search')}<input id="citysearch" type="search" placeholder="${t.findCity}" aria-label="${t.findCity}"></div>
    <div id="cities"></div>`)
  const input=$('#citysearch')
  const host=$('#cities')
  let active=cities.find(p=>p.name===city?.province)||cities[0]
  function drawList(){
    const view=$('#byProvince')
    view.innerHTML=`<h3>${active.name} <em>${active.cities.length}</em></h3>
      <div class="cityGrid">${active.cities.map(({code})=>{
        const c=places.get(code)
        if(!c)return ''
        const key=markers(code)
        const figure=c.units?fmt(c.units)+' '+t[key[2]]:c.towns+' '+t[key[1]]
        return `<button data-city="${code}" class="${code===city?.code?'selected':''}">${esc(c.name)}<small>${figure}</small></button>`
      }).join('')}</div>`
    if(active.cities.length===1){
      const selected=places.get(active.cities[0].code)
      view.insertAdjacentHTML('beforeend',`<h3>${t[markers(selected.code)[0]]} <em>${selected.places.length}</em></h3>
        <div class="cityGrid">${selected.places.map(([code,name])=>`<button data-code="${code}" class="${current?.code.startsWith(code)?'selected':''}">${esc(name)}</button>`).join('')}</div>`)
    }
    view.scrollTop=0
    $$('[data-province]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.province===active.code))
  }
  function show(){
    const q=simple(input.value.trim())
    if(q){
      const results=globalPlaces(q,true)
      const provinces=cities.filter(p=>match(p.name,q)||p.code===q)
      for(const p of provinces){
        for(const c of p.cities){
          if(!match(c.name,q))results.push(summaryHit('c'+c.code,c.name,p.name,t.national))
        }
      }
      host.innerHTML='<div class="cityHits">'+(results.join('')||empty(t.empty))+'</div>'
      return
    }
    host.innerHTML=`<div class="provinceList">${cities.map(p=>`<button data-province="${p.code}">${p.name}${ico('next')}</button>`).join('')}</div><section id="byProvince"></section>`
    drawList()
    const selected=host.querySelector('[aria-pressed=true]')
    selected.parentNode.scrollTop=selected.offsetTop-50
  }
  host.onclick=e=>{
    const b=e.target.closest('[data-province]')
    if(!b)return
    active=cities.find(p=>p.code===b.dataset.province);drawList()
  }
  input.oninput=show;show();input.focus()
}
function copy(value){
  if(!navigator.clipboard)return prompt(t.copy,value)
  navigator.clipboard.writeText(value).then(()=>{
    $('#toast').textContent=t.copied;$('#toast').classList.add('open')
    clearTimeout(lastToast);lastToast=setTimeout(()=>$('#toast').classList.remove('open'),1600)
    if(dialog.open){const b=dialog.querySelector('[data-a="link"]');if(b)b.textContent=t.copied}
  }).catch(()=>prompt(t.copy,value))
}
function click(e){
  const b=e.target.closest('button')
  if(!e.target.closest('#settings,[data-a="menu"]'))$('#settings').hidden=true
  if(!b)return
  const v=b.dataset
  if(v.base)return setBase(v.base)
  if(v.tab)return go(v.tab==='geo'?address(city.code):v.tab+(isSH?'':'//'+cityCode))
  if(v.code)return pick(v.code)
  if(v.city)return go(address(v.city))
  if(v.doc){
    if(v.doc.includes('//'))return go(v.doc)
    if(mode==='geo')return go(v.doc)
    history.pushState(null,'','#'+v.doc)
    openItem(...v.doc.split('/'));return
  }
  if(v.f!=null){filter=v.f;render();return}
  if(v.l==='3')return showSheet(b)
  if(v.l!=null){sheetTask++;level=+v.l;chart?.set(current.code,level,false);return}
  switch(v.a){
    case 'back':pick(current.parent.code);break
    case 'copy':copy(displayCode());break
    case 'retry':route();break
    case 'visitSH':go(mode);break
    case 'view':viewCounts=!viewCounts;showComparison();break
    case 'link':copy(location.href);break
    case 'clear':$('#search').value='';$('#search').focus();render();break
    case 'scope':go(mode+'//'+district);break
    case 'more':{
      const top=$('.scroll').scrollTop,offset=$('#panel').scrollTop
      count+=60;render();$('.scroll').scrollTop=top;$('#panel').scrollTop=offset;break
    }
    case 'menu':$('#settings').hidden=!$('#settings').hidden;break
    case 'reset':chart?.center();break
    case 'expand':fullscreen();break
    case 'plus':chart?.zoom(1.55);break
    case 'minus':chart?.zoom(1/1.55);break
    case 'info':info();break
    case 'qp':qingpu();break
    case 'city':cityPicker();break
    case 'close':dialog.close();break
  }
}
dialog.addEventListener('close',()=>{
  if(dialog.open||mode==='geo'||!location.hash.match(/^#(rural|plan)\/\d+$/))return
  history.replaceState(null,'','#'+mode+(current.parent?'//'+current.code:''))
  chart?.set(current.code,level)
})
start().catch(err=>{
  console.error(err)
  const boot=$('#boot')
  if(boot){boot.innerHTML='<button>'+(t?.retry||'Retry')+'</button>';boot.onclick=()=>location.reload()}
})
