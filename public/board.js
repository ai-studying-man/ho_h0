const $=id=>document.getElementById(id), form=$('post'), notice=$('notice')
function add(root,tag,text){
  const node=document.createElement(tag)
  node.textContent=text
  root.append(node)
  return node
}
let busy=false
async function load(data){
  if(busy)return
  busy=true
  notice.textContent='불러오는 중…'
  try{
    const key=localStorage.hoKey ||= crypto.randomUUID()
    const r=await fetch('/api/board',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,...data})})
    const result=await r.json()
    if(!r.ok)throw Error(result.error||'잠시 후 다시 시도해 주세요.')
    $('feed').replaceChildren()
    notice.textContent=result.length||!$('top').hidden?'':'첫 아이디어를 남겨 주세요.'
    if(!$('top').hidden){draw(result);return}
    const detail=location.hash.startsWith('#post-')
    if(detail&&!result.some(p=>'#post-'+p.id===location.hash))notice.textContent='게시물을 찾을 수 없습니다.'
    if(detail)add($('feed'),'a','← 목록').href='#community'
    for(const p of result){
      if(detail&&location.hash!=='#post-'+p.id)continue
      const box=add($('feed'),'article','')
      box.className=detail?'reading':'preview'
      const target=detail?box:add(box,'a','')
      if(!detail)target.href='#post-'+p.id
      add(target,'small',p.nick+' · '+new Date(p.time).toLocaleString('ko-KR'))
      add(target,'b',p.title)
      add(target,'p',p.body)
      if(detail&&p.file){
        const a=add(box,'a','↓ 텍스트 자료 다운로드')
        a.href='data:text/plain;charset=utf-8,'+encodeURIComponent(p.file)
        a.download='playground.txt'
      }
      const like=add(box,'button',(p.liked?'♥':'♡')+' 공감 '+p.count)
      like.setAttribute('aria-pressed',p.liked)
      like.onclick=()=>load({action:'like',id:p.id})
      add(box,'button','공유').onclick=()=>share('#post-'+p.id)
      if(p.mine)add(box,'button','삭제').onclick=()=>confirm('이 글을 삭제할까요?')&&load({action:'delete',id:p.id})
    }
    if(data?.action==='create'){form.reset();location.hash=''}
    if(data?.action==='delete')location.hash=''
  }catch(e){notice.textContent=e.message}
  finally{busy=false}
}
form.onsubmit=async e=>{
  e.preventDefault()
  const f=$('file').files[0]
  if(f&&(f.size>16384||!f.name.toLowerCase().endsWith('.txt')))return alert('16KB 이하의 TXT 파일을 선택해 주세요.')
  const fields=Object.fromEntries(new FormData(form))
  fields.nick=fields.nick.trim()||'익명'
  fields.body=fields.body.trim()||fields.title
  await load({action:'create',...fields,file:f?await f.text():''})
}
$('refresh').onclick=()=>load()
async function share(hash){
 const url='https://yeonhojung.vercel.app/playground/'+hash
 try{
   if(navigator.share)return await navigator.share({url})
   await navigator.clipboard.writeText(url)
   notice.textContent='링크를 복사했습니다'
   setTimeout(()=>notice.textContent='',1800)
 }catch(e){if(e.name!=='AbortError')prompt('공유 링크',url)}
}
$('copy').onclick=()=>share('#morning')
$('write').onclick=()=>location.hash='#write'
import {Scene,PerspectiveCamera} from 'three'
import {CSS3DRenderer,CSS3DObject} from '/css3d.js'
const world=new Scene(), camera=new PerspectiveCamera(45,1,1,4000)
const renderer=new CSS3DRenderer(), space=$('space')
space.append(renderer.domElement)
const examples=['퇴근 후 10분 독서 모임','회의록을 할 일로 바꿔 주면?','나만의 산책 지도 만들기','신입을 위한 첫날 가이드','동네의 조용한 작업 공간 찾기','하루 한 줄 감사 일기','책 속 문장을 나누는 모임','여행 경비 자동 정리','내가 만든 도구 서로 써보기']
const colors=['#bcdcff','#ffe6b8','#ccf1e6','#e3d8ff','#ffdbe6','#cbe9ff']
let items=[],page=0,t=0,last=0,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,hold=false
let width,height,cols,capacity,dx=0,dy=0
function draw(posts){
 items=posts.length?posts:examples.map(title=>({title}))
 page=0
 resize()
}
function resize(){
 width=space.clientWidth;height=space.clientHeight
 if(!width||!items.length)return
 cols=width<=650?2:3
 capacity=cols*(height<450?2:3)
 renderer.setSize(width,height)
 camera.aspect=width/height
 camera.position.z=height/(2*Math.tan(Math.PI/8))
 camera.updateProjectionMatrix()
 page=0
 layout()
}
function layout(){
 hold=false
 for(const obj of [...world.children])world.remove(obj)
 $('next').hidden=items.length<=capacity
 const group=items.slice(page,page+capacity)
 group.forEach((p,i)=>{
   const link=document.createElement('a')
   link.className='bubble'
   link.style.setProperty('--t',colors[(page+i)%colors.length])
   add(link,'b',p.title)
   add(link,'small',p.id?p.nick+' · ♡ '+p.count:'예시 · 내 아이디어 쓰기')
   link.href=p.id?'#post-'+p.id:'#write'
   link.onmouseenter=link.onfocus=()=>hold=true
   link.onmouseleave=link.onblur=()=>hold=false
   const object=new CSS3DObject(link)
   const rows=Math.ceil(group.length/cols),row=Math.floor(i/cols)
   const count=Math.min(cols,group.length-row*cols)
   object.userData={x:(i%cols-(count-1)/2)*width/cols,y:((rows-1)/2-row)*height/Math.max(rows,2),seed:i*2.37}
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
   o.position.set((x+Math.sin(a)*width*.019+dx*z*80)*k,(y+Math.cos(a*.88)*height*.026+dy*z*80)*k,z*camera.position.z)
   o.rotation.set(.055*Math.sin(a),.11*Math.cos(a),.032*Math.sin(a*.7))
 }
 renderer.render(world,camera)
}
function tick(now){
 if(!$('top').hidden&&!paused&&!hold&&now-last>=30)frame(Math.min((now-last)/1000,.06))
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
function pauseLabel(){$('pause').textContent=paused?'움직임 재생':'움직임 멈추기'}
$('pause').onclick=()=>{paused=!paused;pauseLabel()}
$('next').onclick=()=>{page=page+capacity>=items.length?0:page+capacity;layout()}
pauseLabel()
new ResizeObserver(resize).observe(space)
requestAnimationFrame(tick)
function route(){
 const h=location.hash,detail=h.startsWith('#post-'),list=h==='#community'
 $('top').hidden=detail||list||h==='#write'||h==='#morning'
 $('listing').hidden=!list
 $('journal').hidden=h!=='#morning'
 $('editor').hidden=h!=='#write'
 $('feed').hidden=$('refresh').hidden=!list&&!detail
 notice.textContent=''
 if(list||detail||!$('top').hidden)load()
 scrollTo(0,0)
}
window.onhashchange=route
route()
