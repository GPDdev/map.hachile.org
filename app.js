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
const cityCode='310000'
let t,db,cities,records,plans,qp,atlas,roman,chart,current,mode,level,filter='',district='',count=60,lastToast
const dialog=$('#dialog')
const stats=n=>n.children.filter(c=>c.kind!=='other')
const live=(t,n)=>n.filter(i=>i.kind===t).length
const fmt=n=>n.toLocaleString('en')
const simple=s=>s.toLowerCase().replace(/[\s'’\-]/g,'').replaceAll('區','区').replaceAll('鎮','镇').replaceAll('鄉','乡').replaceAll('東','东').replaceAll('灣','湾').replaceAll('閔','闵').replaceAll('楊','杨')
const match=(n,q)=>simple(n).includes(q)||roman[n]?.includes(q)
const findPlace=r=>db.districts.find(d=>d.name===r.district)
const rowNode=r=>{
  const d=findPlace(r),town=d?.towns.find(s=>s.name===r.town)
  const unit=town?.units.find(u=>u.name===r.village+'村委会')
  return unit||town||d||areas.get(cityCode)
}
function index(){
  const city={name:'上海市',code:cityCode,children:db.districts,kind:'city'}
  areas.set(cityCode,city)
  db.districts.forEach((d,i)=>{
    d.children=d.towns;d.parent=city;d.i=i;d.j=0;d.kind='district'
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
    n.title=n.code===cityCode?t.city:n.name
    n.path=n.parent?[...n.parent.path,n]:[n]
    n.words=simple(n.path.map(i=>i.name).join(''))+' '+n.path.map(i=>roman[i.name]).join('')+' '+n.code
  }
  for(const group of [plans,records])group.forEach((r,i)=>{
    r.n=rowNode(r);r.id=(group===records?'rural':'plan')+'/'+i
    r.key=simple([r.district,r.town,r.title,r.village,r.note,r.source,r.date,...r.names||[],...r.groupNames||[],...r.naturalNames||[]].join(' '))+
      ' '+r.n.words+' '+[...r.naturalNames||[],...r.groupNames||[],...r.names||[]].map(n=>roman[n]).join(' ')
  })
}
async function start(){
  [t,db,cities,records,plans,qp,roman,atlas]=await Promise.all([data('lang/'+lang),...['divisions','cities','settlements','plans','qingpu','roman'].map(n=>data('data/'+n)),data('data/atlas').catch(()=>null)])
  index()
  $('#app').innerHTML=`
    <header>
      <a class="brand" href="${root.href+(lang==='zh'?'':lang+'/')}"><img src="${root.href}icon.svg" alt=""><b>${t.title}</b></a>
      <button data-a="city" class="city" title="${t.choose}">${ico('pin')}${t.city}${ico('down')}</button>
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
        <canvas tabindex="0" aria-label="${t.geo}"></canvas>
        <div class="layers" role="group" aria-label="${t.base}">${ico('layers')}${['districts','streets','villages'].map((l,i)=>`<button data-l="${i}">${t[l]}</button>`).join('')}</div>
        <div class="mapTools">${btn('menu','layers',t.menu)}${btn('expand','expand',t.expand)}</div>
        <div id="settings" hidden><b>${t.menu}</b>${['roads','labels'].map(k=>`<label><input type="checkbox" data-opt="${k}" checked>${t[k]}</label>`).join('')}</div>
        <div id="north" aria-hidden="true">N<svg viewBox="0 0 20 30"><path d="M10 1 2 28 10 23Z" fill="#193e45"/><path d="M10 1 18 28 10 23Z" fill="#fff"/></svg></div>
        <div class="zoom">${btn('reset','reset',t.reset)}<div>${btn('plus','plus',t.in)}${btn('minus','minus',t.out)}</div></div>
        <div id="mapTip" hidden></div>
        <div id="scale"></div>
        <button id="notice" data-a="info" hidden></button>
        <div class="attribution"><button data-a="info">${t.reference}</button> &nbsp; © <a href="${attrs}" target="_blank" rel="noopener">OpenStreetMap contributors</a></div>
      </section>
    </main>`
  $('#boot').remove()
  if(atlas) chart=createMap($('canvas'),atlas,areas,t,chooseOnMap,highlight,updateLevel)
  else { $('#notice').hidden=false;$('#notice').textContent=t.mapFail }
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
  document.onchange=e=>{
    if(e.target.dataset.opt)chart?.toggle(e.target.dataset.opt,e.target.checked)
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
  route()
}
function highlight(c){
  $('.row.hot')?.classList.remove('hot')
  if(c) $('.row[data-hover="'+c+'"]')?.classList.add('hot')
}
function updateLevel(l){
  $$('[data-l]').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.l===l))
  const msg=$('#notice')
  const missing=current.code!==cityCode&&!atlas.areas[current.code]
  msg.hidden=l!==2&&!missing
  msg.innerHTML=ico('info')+(missing?t.fallback:t.coverage)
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
function chooseOnMap(code){
  if(mode==='geo')return pick(code)
  if($('#atlas').classList.contains('full'))fullscreen()
  go(mode+'//'+code)
}
function pick(code){
  if($('#atlas').classList.contains('full'))fullscreen()
  go('geo/'+code)
}
function route(){
  if(dialog.open)dialog.close()
  const [page,id,scope]=location.hash.slice(1).split('/')
  mode=['plan','rural'].includes(page)?page:'geo'
  current=areas.get(mode==='geo'?id:scope)||areas.get(cityCode)
  district=mode==='geo'?'':current.parent?current.code.slice(0,6):''
  filter='';count=60
  const input=$('#search')
  input.value='';input.placeholder=mode==='geo'?t.search:t.filter
  input.setAttribute('aria-label',input.placeholder)
  $$('[data-tab]').forEach(b=>b.setAttribute('aria-current',String(b.dataset.tab===mode)))
  level=current.code===cityCode?0:current.code.length===6?1:2
  chart?.set(current.code,level)
  render()
  if(mode!=='geo'&&id!==undefined&&id!=='')openItem(mode,id)
}
function searchRows(q){
  const score=n=>n.name===q||n.code===q?-1:simple(n.name).startsWith(q)||roman[n.name]?.startsWith(q)?0:n.name.includes(q)?1:2
  const found=[...areas.values()].filter(n=>n.words.includes(q)).sort((a,b)=>score(a)-score(b)||a.code.length-b.code.length)
  const articles=[...records,...plans].filter(r=>r.key.includes(q))
  return {found,articles}
}
function render(){
  const query=$('#search').value.trim(),q=simple(query)
  $('.searchBox').classList.toggle('filled',!!query)
  let html
  if(mode!=='geo')html=archive(q)
  else if(q){
    const {found,articles}=searchRows(q)
    const hits=[...found.slice(0,6),...articles,...found.slice(6)]
    html=`<div class="listTitle">${t.results}<em>${fmt(hits.length)}</em></div>
      <div class="scroll">${hits.slice(0,count).map(r=>r.id?archiveRow(r):row(r,true)).join('')||empty(t.empty)}
      ${hits.length>count?more():''}</div>`
  }else html=directory(current)
  $('#panel').innerHTML=html
  $('#panel').scrollTop=0
}
function empty(s){return '<div class="empty">'+ico('search')+s+'</div>'}
function more(){return '<button class="more" data-a="more">'+t.more+'</button>'}
function row(n,search=false){
  const k=n.code.length
  const kind=n.code===cityCode?t.areas:n.kind==='other'?(k===9?t.otherTown:t.otherUnit):t[n.kind]
  const path=n.path.slice(1,-1).map(p=>p.name).join(' / ')
  const info=search?path:k===6?stats(n).length+' '+t.streets:k===9?n.children.length+' '+t.units:n.code
  const mark=n.i!==undefined?paints[k===6?n.i:(n.i*7+n.j*3)%paints.length]:'#0a9678'
  const sub=search||k===12||!cn
  const desc=search||k===12?kind:info
  return `<button class="row" data-code="${n.code}" data-hover="${n.code}">
    <i style="background:${mark}"></i>
    <span>${esc(n.title)}${sub?'<small>'+esc(search?(path?path+' / ':'')+n.code:k===12?n.code:roman[n.name])+'</small>':''}</span>
    <em>${esc(desc)}</em>${ico('next')}</button>`
}
function summary(n){
  const children=stats(n),units=n.unitsBelow
  const statsList=n.code===cityCode?[[16,t.district],[n.children.reduce((s,d)=>s+stats(d).length,0),cn?t.towns:t.streets],[units.length,t.units]]:
    n.code.length===6?[[children.length,cn?t.towns:t.streets],[live('community',units),t.community],[live('village',units),t.village]]:
    [[units.length,t.units],[live('community',units),t.community],[live('village',units),t.village]]
  return '<div class="stats">'+statsList.map(([v,label])=>`<div><strong>${fmt(v)}</strong><span>${label}</span></div>`).join('')+'</div>'
}
function directory(n){
  const main=n.code===cityCode,leaf=n.code.length===12
  let items=n.children,aux=items.filter(x=>x.kind==='other')
  const normal=items.filter(x=>x.kind!=='other')
  const extras=aux.length?`<div class="minor">${n.code.length===6?t.otherTown:t.otherUnit} (${aux.length})</div>`+aux.map(x=>row(x)).join(''):''
  const head=main?'':`<div class="trail">${n.path.slice(0,-1).map(p=>`<button data-code="${p.code}">${p.title}</button>`).join(ico('next'))}</div>`
  const relevant=group=>group.filter(r=>r.n.code.startsWith(n.code))
  const p=relevant(plans),r=relevant(records)
  const kinds=[...new Set(items.map(x=>x.kind))]
  const selector=kinds.length<=1?'':`<select id="kinds" aria-label="${t.filter}">
    <option value="">${t.all} (${items.length})</option>
    ${kinds.map(k=>`<option value="${k}">${t[k]} (${live(k,items)})</option>`).join('')}</select>`
  const related=main?'':`<div class="related">${[['plan',p],['rural',r]].filter(([,v])=>v.length).map(([key,v])=>`<button data-doc="${v.length===1?v[0].id:key+'//'+n.code}">${ico(key)}${t[key]} (${v.length})</button>`).join('')}</div>`
  return `<div class="intro">
    ${head}
    <div class="heading">${main?'':btn('back','back',t.back)}<h1>${esc(n.title)}</h1>${btn('link','link',t.link)}</div>
    <div class="metadata"><button class="code" data-a="copy" title="${t.copy}">${n.code}${ico('copy')}</button><button class="stamp" data-a="info" title="${t.asof}">${ico('calendar')}2023-06-30</button></div>
    ${leaf?'':summary(n)}
    ${related}
    </div>`+(leaf?unitCard(n,r):`
    <div class="listTitle">${ico('list')}${main?t.dir:n.code.length===6?t.tdir:t.udir}${selector||'<em>'+items.length+'</em>'}</div>
    <div class="scroll">${normal.map(x=>row(x)).join('')}${extras}${!items.length?empty(t.noChildren):''}</div>`)
}
function unitCard(n,r){
  const area=atlas?.areas[n.code]
  const url='https://uri.amap.com/search?keyword='+encodeURIComponent(n.path.map(p=>p.name).join(''))+'&city=310000&callnative=0'
  return `<div class="scroll unitinfo">
    <div class="minor">${n.kind==='other'?t.otherUnit:t[n.kind]}</div>
    <p>${n.path.map(p=>p.name).join(' / ')}</p>
    ${r.map(x=>recordBody(x)).join('')}
    <div class="noticeBox">${ico('info')}${area?t.coverage:t.fallback}</div>
    <div class="links">${external(url,t.lookup)}${area?external('https://www.openstreetmap.org/relation/'+area.id,t.sourceMap):''}${external(db.url,t.archive)}</div>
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
  modal(t.about,`<h3>${t.asof}</h3><p>${t.explain}</p>
    <div class="refs">${external(db.url,t.archive)}${external('https://www.stats.gov.cn/sj/tjbz/gjtjbz/202302/t20230213_1902741.html',t.rules)}</div>
    <h3>${t.base} <em>OSM 2026-12-31</em></h3>
    <p>${t.cartography} ${t.coverage}</p>
    <p class="numbers">${t.districts} 16 / 16 &nbsp; ${t.streets} 218 / 234 &nbsp; ${t.villages} 163 / 6,509</p>
    <div class="outlineList">${local.map(n=>`<button data-code="${n.code}">${n.name} ${n.children.filter(u=>atlas.areas[u.code]).length}/${n.children.length}</button>`).join('')}</div>
    <div class="refs">${external(attrs,'© OpenStreetMap contributors (ODbL)')}${external('https://shanghai.tianditu.gov.cn/map/data/standardMap/上海市标准地图/17-上海市行政区划示意图.pdf',t.official)}</div>
    <h3>${t.plan} / ${t.rural}</h3><p>${t.limits} ${t.chinese}</p>
    <div class="refs">${external(repo+'#readme',t.sources)}${external(repo+'/issues',t.feedback)}</div>`)
}
function cityPicker(){
  modal(t.choose,`<div class="searchBox">${ico('search')}<input id="citysearch" type="search" placeholder="${t.findCity}" aria-label="${t.findCity}"></div>
    <div id="cities"></div>`)
  const input=$('#citysearch')
  function show(){
    const q=simple(input.value)
    $('#cities').innerHTML=cities.map(p=>{
      const shown=p.cities.filter(c=>!q||match(p.name,q)||match(c.name,q)||c.code.startsWith(q))
      return shown.length?`<h3>${p.name}</h3><div class="cityGrid">${shown.map(c=>`<button data-city="${c.code}" class="${c.code==='3101'?'selected':''}">${c.name}${c.code==='3101'?'':'<small>'+t.unavailable+'</small>'}</button>`).join('')}</div>`:''
    }).join('')||empty(t.empty)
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
  if(v.tab)return go(v.tab)
  if(v.code)return pick(v.code)
  if(v.city){
    if(v.city==='3101')return pick(cityCode)
    const c=cities.flatMap(p=>p.cities).find(c=>c.code===v.city)
    modal(c.name,`<h3>${t.unavailable}</h3><p>${t.notYet}</p><div class="dialogActions"><button data-a="city">${t.choose}</button><button class="primary" data-code="${cityCode}">${t.backSH}</button></div>`)
    return
  }
  if(v.doc){
    if(v.doc.includes('//'))return go(v.doc)
    if(mode==='geo')return go(v.doc)
    history.pushState(null,'','#'+v.doc)
    openItem(...v.doc.split('/'));return
  }
  if(v.f!=null){filter=v.f;render();return}
  if(v.l!=null){level=+v.l;chart?.set(current.code,level,false);return}
  switch(v.a){
    case 'back':pick(current.parent.code);break
    case 'copy':copy(current.code);break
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
