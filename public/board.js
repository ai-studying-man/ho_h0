const $=id=>document.getElementById(id), form=$('post'), notice=$('notice')
function add(root,tag,text){
  const node=document.createElement(tag)
  node.textContent=text
  root.append(node)
  return node
}
let busy=false,listMode=location.hash==='#community'
function compose(example){
 $('hint').textContent=example?'예시 · '+example:''
 $('error').textContent=''
 $('editor').showModal()
}
function detail(p){
 if(!p.id)return compose(p.title)
 const root=$('content')
 root.replaceChildren()
 $('message').textContent=''
 const box=add(root,'article','')
 add(box,'small',p.nick+' · '+new Date(p.time).toLocaleString('ko-KR'))
 add(box,'b',p.title)
 if(p.body!==p.title)add(box,'p',p.body)
 if(p.file){
   const a=add(box,'a','↓ 텍스트 자료 다운로드')
   a.href='data:text/plain;charset=utf-8,'+encodeURIComponent(p.file)
   a.download='playground.txt'
 }
 const like=add(box,'button',(p.liked?'♥':'♡')+' 공감 '+p.count)
 like.setAttribute('aria-pressed',p.liked)
 like.onclick=()=>load({action:'like',id:p.id})
 add(box,'button','공유').onclick=()=>share('#post-'+p.id)
 if(p.mine)add(box,'button','삭제').onclick=()=>confirm('이 아이디어를 삭제할까요?')&&load({action:'delete',id:p.id})
 if(!$('sheet').open)$('sheet').showModal()
}
function showView(){
 $('feed').hidden=!listMode
 space.hidden=listMode
 $('cloud').setAttribute('aria-pressed',!listMode)
 $('list').setAttribute('aria-pressed',listMode)
 if(!listMode)resize()
}
function switchView(list){
 if(list===listMode)return
 const nodes=list?space.querySelectorAll('.bubble'):$('feed').children
 const index=scrollY<100?0:Array.from(nodes).findIndex(n=>n.getBoundingClientRect().top>=110)
 listMode=list
 showView()
 if(index>0){
   const node=list?$('feed').children[index]:space.querySelectorAll('.bubble')[index]
   if(node)scrollBy(0,node.getBoundingClientRect().top-130)
 }else scrollTo(0,0)
}
$('list').onclick=()=>switchView(true)
$('cloud').onclick=()=>switchView(false)
function draw(posts){
 items=[...posts,...examples.map(title=>({title}))]
 $('total').textContent='익명 글 '+posts.length+'개 · 예시 '+examples.length+'개'
 const feed=$('feed')
 feed.replaceChildren()
 items.forEach((p,i)=>{
   const row=add(feed,'button','')
   row.className='row'
   row.style.setProperty('--t',colors[i%colors.length])
   add(row,'i','')
   const text=add(row,'span','')
   add(text,'b',p.title)
   add(text,'small',p.id?p.nick+' · ♡ '+p.count:'예시 · 제안하기')
   row.onclick=()=>detail(p)
 })
 showView()
}
async function load(data){
 if(busy)return
 busy=true
 $('error').textContent=notice.textContent=''
 if(!items.length)notice.textContent='불러오는 중…'
 try{
   const key=localStorage.hoKey ||= crypto.randomUUID()
   const r=await fetch('/api/board',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,...data})})
   const result=await r.json()
   if(!r.ok)throw Error(result.error||'잠시 후 다시 시도해 주세요.')
   if(data?.action==='create')listMode=false
   draw(result)
   if(data?.action==='create'){
     const first=space.querySelector('.bubble')
     if(first){
       first.classList.add('fresh')

     }
     form.reset()
     $('editor').close()
     first?.focus({preventScroll:true})
     scrollTo(0,0)
   }else if(data?.action==='delete')$('sheet').close()
   else if(data?.action==='like'&&$('sheet').open)detail(result.find(p=>p.id===data.id))
   else if(location.hash.startsWith('#post-')){
     const p=result.find(p=>'#post-'+p.id===location.hash)
     if(p)detail(p)
     else notice.textContent='아이디어를 찾을 수 없습니다.'
   }
 }catch(e){
   if(!items.length)draw([])
   const target=$('editor').open?$('error'):$('sheet').open?$('message'):notice
   target.textContent=e.message
 }finally{busy=false}
}
form.onsubmit=async e=>{
  e.preventDefault()
  const f=$('file').files[0]
  if(f&&(f.size>16384||!f.name.toLowerCase().endsWith('.txt')))return alert('16KB 이하의 TXT 파일을 선택해 주세요.')
  const fields=Object.fromEntries(new FormData(form))
  fields.title=fields.title.trim()
  if(!fields.title)return $('error').textContent='한 줄을 입력해 주세요.'
  fields.body=fields.body.trim()||fields.title
  await load({action:'create',...fields,file:f?await f.text():''})
}
$('refresh').onclick=()=>load()
async function share(hash){
 const url='https://yeonhojung.vercel.app/playground/'+hash
 try{
   if(navigator.share)return await navigator.share({url})
   await navigator.clipboard.writeText(url)
   const label=$('sheet').open?$('message'):notice
   label.textContent='링크를 복사했습니다'
   setTimeout(()=>label.textContent='',1800)
 }catch(e){if(e.name!=='AbortError')prompt('공유 링크',url)}
}
$('copy').onclick=()=>share('#morning')
$('write').onclick=()=>compose()
import {Scene,PerspectiveCamera} from 'three'
import {CSS3DRenderer,CSS3DObject} from '/css3d.js'
const world=new Scene(), camera=new PerspectiveCamera(45,1,1,4000)
const renderer=new CSS3DRenderer(), space=$('space')
space.append(renderer.domElement)
const examples=['점심시간 10분 AI 모임','신규직원을 위한 첫날 가이드','책 속 1문장 남기기']
const colors=['#bcdcff','#ffe6b8','#ccf1e6','#e3d8ff','#ffdbe6','#cbe9ff']
let items=[],t=0,last=0,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,hold=false
let width,height,cols,dx=0,dy=0
function resize(){
 width=space.clientWidth
 if(!width||!items.length)return
 cols=width<=650?2:3
 const rows=Math.ceil(items.length/cols),spacing=cols===2?165:194
 height=rows*spacing+24
 space.style.height=height+'px'
 renderer.setSize(width,height)
 camera.aspect=width/height
 camera.position.z=height/(2*Math.tan(Math.PI/8))
 camera.far=camera.position.z*2
 camera.updateProjectionMatrix()
 hold=false
 for(const obj of [...world.children])world.remove(obj)
 items.forEach((p,i)=>{
   const link=document.createElement('button')
   link.className='bubble'
   link.style.setProperty('--t',colors[i%colors.length])
   add(link,'b',p.title)
   add(link,'small',p.id?p.nick+' · ♡ '+p.count:'예시 · 제안하기')
   link.onclick=()=>detail(p)
   link.onpointerenter=e=>{if(e.pointerType==='mouse')hold=true}
   link.onpointerleave=()=>hold=false
   const object=new CSS3DObject(link)
   const row=Math.floor(i/cols),count=Math.min(cols,items.length-row*cols)
   object.userData={x:(i%cols-(count-1)/2)*width/cols,y:((rows-1)/2-row)*spacing,seed:i*2.37}
   world.add(object)
 })
 frame(0)
}
function frame(delta){
 if(!paused&&!hold)t+=delta
 for(const o of world.children){
   const {x,y,seed}=o.userData
   const a=t*.65+seed
   const z=Math.sin(a*.71)*.055
   const k=1-z
   o.position.set((x+Math.sin(a)*width*.012+dx*z*80)*k,(y+Math.cos(a*.88)*10+dy*z*80)*k,z*camera.position.z)
   o.rotation.set(.055*Math.sin(a),.11*Math.cos(a),.032*Math.sin(a*.7))
 }
 renderer.render(world,camera)
}
function tick(now){
 if(!listMode&&!document.querySelector('dialog[open]')&&!paused&&!hold&&now-last>=30)frame(Math.min((now-last)/1000,.06))
 else if(now-last<30){requestAnimationFrame(tick);return}
 last=now
 requestAnimationFrame(tick)
}
space.onpointermove=e=>{
 if(hold||paused)return
 const box=space.getBoundingClientRect()
 dx=(e.clientX-box.left)/width-.5
 dy=(e.clientY-box.top)/height-.5
}
new ResizeObserver(()=>{if(width!==space.clientWidth)resize()}).observe(space)
requestAnimationFrame(tick)
for(const dialog of document.querySelectorAll('dialog')){
 dialog.querySelector('.close').onclick=()=>dialog.close()
 dialog.onclose=()=>{
   hold=false
   if(location.hash)history.replaceState(null,'',location.pathname)
 }
 dialog.onclick=e=>{
   const r=dialog.getBoundingClientRect()
   if(e.target===dialog&&(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right))dialog.close()
 }
}
function route(){
 if(location.hash==='#morning')$('journal').showModal()
 if(location.hash==='#write')compose()
 if(location.hash.startsWith('#post-')&&items.length)load()
}
window.onhashchange=route
route()
load()
