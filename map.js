// Local projected coordinates, 1 drawing unit ≈ 10 m. Shapes are for reference.
export const paints = ['#f5bfa9','#edcca0','#cadea8','#b7d5ed','#d4c3e4','#9bdbcc','#b6d6b0','#a8d7c9','#a9cde6','#bcd998','#f5d79f','#efc1aa','#c3bce4','#a1d7db','#b8dba9','#9dd5bc']
const districtAnchors = {
  '310151':[14550,4110], '310115':[16300,9010], '310114':[11620,7050],
  '310118':[10350,9630],'310117':[11590,11050],'310120':[14650,11990],
  '310113':[13270,6620], '310112':[13560,10480]
}
const offsets = {'310101':[24,4],'310104':[-20,13],'310105':[-23,3],
 '310106':[-15,-14],'310107':[-37,-5],'310109':[23,-2],'310110':[25,-16]}
const clip=(n,lo,hi)=>Math.min(hi,Math.max(lo,n))
export function createMap(canvas, atlas, nodes, t, onPick, hover, refresh){
  const g=canvas.getContext('2d'), areas=atlas.areas
  const sh=Boolean(atlas.land)
  const path=d=>d?new Path2D(d):new Path2D()
  const extent=Object.values(areas).map(a=>a.b)
  const full=sh?[8100,1420,20100,14660]:[Math.min(...extent.map(b=>b[0])),Math.min(...extent.map(b=>b[1])),Math.max(...extent.map(b=>b[2])),Math.max(...extent.map(b=>b[3]))]
  let disposed=false
  const land=path(atlas.land),rivers=path(atlas.rivers),water=path(atlas.water)
  const shapes=Object.entries(areas).map(([code,a])=>{
    a.node=nodes.get(code);a.path=path(a.p);a.l=code.length/3-2
    a.size=(a.b[2]-a.b[0])*(a.b[3]-a.b[1]);return a
  }).sort((a,b)=>a.l-b.l||b.size-a.size)
  let detail,w,h,dpr,cx,cy,z,minZ,focus,active,level=0,frame,animation=0,hit=[],opt={roads:true,labels:true},hovered=''
  const tooltip=document.querySelector('#mapTip')
  const scale=document.querySelector('#scale')
  const visible=a=>a.b[0]<cx+w/(2*z)&&a.b[2]>cx-w/(2*z)&&a.b[1]<cy+h/(2*z)&&a.b[3]>cy-h/(2*z)
  const screen=([x,y])=>[(x-cx)*z+w/2,(y-cy)*z+h/2]
  const world=([x,y])=>[(x-w/2)/z+cx,(y-h/2)/z+cy]
  const request=()=>{if(!disposed&&!frame)frame=requestAnimationFrame(draw)}
  const fill=(p,color)=>{g.fillStyle=color;g.fill(p,'evenodd')}
  const stroke=(p,color,width)=>{g.strokeStyle=color;g.lineWidth=width/z;g.stroke(p)}
  function draw(){
    frame=0
    if(!w||!h||!z)return
    g.setTransform(dpr,0,0,dpr,0,0)
    g.fillStyle=sh?'#cee6f1':'#f1f5f2';g.fillRect(0,0,w,h)
    if(!sh){
      g.fillStyle='#c3d1c95c'
      for(let i=12;i<w;i+=23)for(let j=12;j<h;j+=23)g.fillRect(i,j,1.3,1.3)
    }
    g.save()
    g.translate(w/2,h/2);g.scale(z,z);g.translate(-cx,-cy)
    g.lineJoin=g.lineCap='round'
    fill(land,'#f1f0e8')
    const shown=shapes.filter(a=>a.l<=level && visible(a))
    const ds=shown.filter(a=>a.l===0)
    const picked=a=>a.node.code===active || a.node.code===hovered
    for(const a of ds){
      fill(a.path,level===0?paints[a.node.i%paints.length]:'#eaeade')
    }
    for(const a of shown){
      if(!a.l || (a.l===1 && level===2))continue
      fill(a.path,paints[(a.node.i*7+a.node.j*3)%paints.length])
    }
    if(level===2)for(const a of shown)if(a.l===1) {
      g.globalAlpha=.17;fill(a.path,paints[a.node.i%paints.length]);g.globalAlpha=1
    }
    if(focus && focus.l<=level){
      g.save()
      const mask=new Path2D(focus.path)
      mask.rect(cx-w/z,cy-h/z,2*w/z,2*h/z)
      fill(mask,'#f8faf67a');g.restore()
    }
    for(const a of shown)if(picked(a)) fill(a.path,a.node.code===hovered?'#04826840':'#03756122')
    if(opt.roads && detail){
      const strength=clip(z/.22,.52,1)
      g.globalAlpha=strength
      for(let i=2;i>=0;i--){
        if(z<[0,.06,.21][i]) continue
        stroke(detail.roads[i],'#b0a99e5e',[2.2,1.5,.95][i])
        stroke(detail.roads[i],'#fffdf5',[1.6,1.1,.66][i])
      }
      g.globalAlpha=1
    }
    g.save();g.clip(land,'evenodd')
    if(opt.roads)fill(water,'#b4dae9')
    if(opt.roads && z>.085 && detail){fill(detail.lakes,'#b4dae9');stroke(detail.streams,'#8fc8dd8c',clip(z*2,.55,3))}
    if(opt.roads)stroke(rivers,'#89c2dbaf',clip(z*4,.75,3))
    g.restore()
    for(const a of shown)if(a.l!==0){
      if(a.l===2){stroke(a.path,'#54857f',1.55);stroke(a.path,'#ffffff',.8)}
      else stroke(a.path,level===1?'#ffffffec':'#76938b',level===1?1.15:.85)
    }
    for(const a of ds){stroke(a.path,'#ffffffed',2.15);stroke(a.path,'#476961b8',.82)}
    for(const a of [focus,areas[hovered]])if(a){
      stroke(a.path,'#fffcf3',3.8)
      stroke(a.path,'#067660',2.3)
    }
    g.restore()
    hit=[]
    if(opt.labels)drawLabels(shown)
    const target=80/z*10,exp=10**Math.floor(Math.log10(target))
    const length=[5,2,1].find(n=>n*exp<=target)*exp
    scale.style.width=length*z/10+'px';scale.textContent=length>=1000?length/1000+' km':length+' m'
  }
  function drawLabels(shown){
    const busy=[]
    g.textAlign='center';g.textBaseline='middle';g.lineJoin='round'
    function label(text,pt,size,color,weight=600,move=[0,0],code='',halo='#fffffff0'){
      let [x,y]=screen(pt)
      const ox=x,oy=y
      x+=move[0];y+=move[1]
      if(x<-8||x>w+8||y<0||y>h)return
      g.font=weight+' '+size+'px "Segoe UI","Microsoft YaHei",sans-serif'
      const width=g.measureText(text).width/2+4, height=size*.67+2
      if(busy.some(([xx,yy,ww,hh])=>Math.abs(x-xx)<ww+width&&Math.abs(y-yy)<hh+height))return
      busy.push([x,y,width,height])
      if(code) hit.push([x,y,width,height,code])
      if(Math.hypot(...move)>9){
        g.strokeStyle='#365857ac';g.lineWidth=1
        g.beginPath();g.moveTo(ox,oy);g.lineTo(x,y);g.stroke()
        g.fillStyle='#355963';g.beginPath();g.arc(ox,oy,2.2,0,Math.PI*2);g.fill()
      }
      g.lineWidth=3.8;g.strokeStyle=halo;g.strokeText(text,x,y)
      g.fillStyle=color;g.fillText(text,x,y)
    }
    const names=shown.filter(a=>a.l===level).sort((a,b)=>Number(b===focus)-Number(a===focus)||b.size-a.size)
    const small=w<590||h<450
    for(const a of names){
      const node=a.node,code=node.code
      const pt=districtAnchors[code]||a.c
      const off=offsets[code]
      const factor=clip((.16-z)/.1,0,1)
      const move=off?off.map(v=>v*factor*(small ? .78 : 1)):[0,0]
      const size=level===0?(off?(small?10.5:12):(small?12:15)):(small?11:13)
      if(level && Math.sqrt(a.size)*z<22)continue
      label(node.name,pt,size,code===active?'#005a49':'#233c46',level===0?650:540,move,code)
    }
    if(focus && !names.some(a=>a.node.code.startsWith(focus.node.code))){
      label(focus.node.name,focus.c,14,'#14544b',600,[0,0],focus.node.code)
    }
    if(level>0&&!focus){
      for(const a of shown.filter(a=>a.l===0)){
        const n=a.node
        label(n.name,districtAnchors[n.code]||a.c,12,'#546663',550,[0,0],n.code)
      }
    }
    if(sh&&z<.18&&!small){
      for(const [name,x,y] of [[t.yangtze,16650,6070],[t.bay,14900,14400],[t.sea,20950,10300]]){
        label(name,[x,y],small?11:15,'#598ba4',500,[0,0],'','#ffffff33')
      }
    }
    if(detail && z>.38) for(const [n,x,y] of detail.places) label(n,[x,y],11,'#53635d',400)
  }
  function center(animate=true){
    if(!w||!h)return
    const [a,b,c,d]=focus?.b||full
    const scaleTo=clip(Math.min((w-46)/(c-a),(h-(h<460?68:94))/(d-b))*(focus ? .88 : 1),minZ,4)
    stop()
    let x=(c+a)/2,y=(b+d)/2
    if(!focus)y-=12/scaleTo
    if(!animate||!z||matchMedia('(prefers-reduced-motion:reduce)').matches){cx=x;cy=y;z=scaleTo;request();return}
    const before=[cx,cy,z],start=performance.now()
    const tick=time=>{
      const norm=clip((time-start)/360,0,1),f=1-Math.pow(1-norm,3)
      cx=before[0]*(1-f)+x*f;cy=before[1]*(1-f)+y*f;z=before[2]*(1-f)+scaleTo*f;request()
      if(norm<1)animation=requestAnimationFrame(tick)
    }
    animation=requestAnimationFrame(tick)
  }
  function stop(){cancelAnimationFrame(animation)}
  function size(){
    w=canvas.clientWidth;h=canvas.clientHeight;dpr=Math.min(devicePixelRatio,2.5)
    canvas.width=w*dpr;canvas.height=h*dpr
    minZ=Math.min(w/(full[2]-full[0]),h/(full[3]-full[1]))*.52
    center(false)
  }
  const observer=new ResizeObserver(size)
  observer.observe(canvas)
  function zoom(n,p=[w/2,h/2]){
    stop()
    const [x,y]=world(p);z=clip(z*n,minZ,8)
    cx=x-(p[0]-w/2)/z;cy=y-(p[1]-h/2)/z;limit()
  }
  function limit(){
    cx=clip(cx,full[0]-300,full[2]+300);cy=clip(cy,full[1]-300,full[3]+300);request()
  }
  function point(e){
    const b=canvas.getBoundingClientRect()
    return [e.clientX-b.left,e.clientY-b.top]
  }
  function locate(p){
    const [px,py]=p,[x,y]=world(p)
    const target=hit.find(([a,b,u,v])=>Math.abs(a-px)<=u&&Math.abs(b-py)<=v)
    if(target)return target[4]
    g.save();g.resetTransform()
    const a=shapes.findLast(a=>a.l<=level&&a.b[0]<=x&&x<=a.b[2]&&a.b[1]<=y&&y<=a.b[3]&&g.isPointInPath(a.path,x,y,'evenodd'))
    g.restore();return a?.node.code||''
  }
  function highlight(code){if(hovered!==code){hovered=code;request();hover(code)}}
  function clear(){highlight('');tooltip.hidden=true}
  const fingers=new Map()
  let start,drag
  function contact(){
    const [p,q]=[...fingers.values()]
    if(!q)return [...p,0]
    return [(p[0]+q[0])/2,(p[1]+q[1])/2,Math.hypot(q[0]-p[0],q[1]-p[1])]
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0)return
    clear();stop();canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId,point(e));start=point(e);drag=fingers.size>1
    canvas.style.cursor='grabbing'
  }
  canvas.onpointermove=e=>{
    const p=point(e)
    if(fingers.has(e.pointerId)){
      const [x,y,r]=contact()
      fingers.set(e.pointerId,p)
      const [nx,ny,s]=contact()
      drag ||= Math.hypot(p[0]-start[0],p[1]-start[1])>4
      if(!drag)return
      cx-=(nx-x)/z;cy-=(ny-y)/z
      if(r>2&&s>2)zoom(s/r,[nx,ny])
      limit();return
    }
    if(e.pointerType==='touch'||fingers.size)return
    const code=locate(p)
    highlight(code);canvas.style.cursor=code?'pointer':'grab'
    tooltip.hidden=!code
    if(!code)return
    const n=nodes.get(code)
    tooltip.textContent=n.name+(n.children.length?'  /  '+n.children.length+' '+(code.length===6?t.streets:t.units):'')
    tooltip.style.left=clip(p[0]+15,8,w-tooltip.offsetWidth-8)+'px'
    tooltip.style.top=(p[1]>60?p[1]-46:p[1]+22)+'px'
  }
  canvas.onpointerup=e=>{
    if(!fingers.delete(e.pointerId))return
    canvas.style.cursor='grab'
    if(!drag){const code=locate(point(e));if(code)onPick(code)}
    clear()
  }
  canvas.onpointerleave=clear
  canvas.onpointercancel=e=>{fingers.delete(e.pointerId);clear()}
  canvas.onwheel=e=>{e.preventDefault();clear();zoom(Math.exp(-clip(e.deltaY,-130,130)*.0028),point(e))}
  canvas.onkeydown=e=>{
    if(['+','=','-','Home','ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(e.key))e.preventDefault()
    else return
    if(e.key==='Home')return center()
    if(!e.key.startsWith('Arrow'))return zoom(e.key==='-'?.65:1.5)
    stop()
    cx+=(e.key==='ArrowRight'?65:e.key==='ArrowLeft'?-65:0)/z
    cy+=(e.key==='ArrowDown'?65:e.key==='ArrowUp'?-65:0)/z;limit()
  }
  if(sh)fetch(new URL('./data/detail.json',import.meta.url)).then(r=>r.json()).then(d=>{
    detail={roads:d.roads.map(path),streams:path(d.streams),lakes:path(d.lakes),places:d.places}
    request()
  }).catch(()=>{})
  return {
    set(code,l,fit=true){
      active=code;level=l;hovered='';tooltip.hidden=true
      while(code&&!areas[code])code=code.slice(0,-3)
      focus=areas[code];if(fit)center()
      request();refresh(level,focus?.node.code)
    },
    destroy(){disposed=true;observer.disconnect();stop();cancelAnimationFrame(frame)},
    preview:highlight, zoom, center, toggle(key,enabled){opt[key]=enabled;request()}
  }
}
