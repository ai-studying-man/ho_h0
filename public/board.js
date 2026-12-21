const $=id=>document.getElementById(id), form=$('post'), notice=$('notice')
function add(root,tag,text){
  const node=document.createElement(tag)
  node.textContent=text
  root.append(node)
  return node
}
let busy=false,listMode=!/^#(bank|write|post-)/.test(location.hash),current=null,chatVersion='',replyVersion=''
function compose(example){
 if(example)form.elements.title.value=example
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
 if(p.protected){
  const del=add(box,'button','삭제')
  del.onclick=()=>{
   if($('removePin'))return $('removePin').focus()
   const input=add(box,'input','')
   Object.assign(input,{id:'removePin',type:'password',inputMode:'numeric',maxLength:4,placeholder:'삭제용 비밀번호 4자리',autocomplete:'off'})
   input.focus()
   add(box,'button','삭제 확인').onclick=()=>{
    if(!/^[0-9]{4}$/.test(input.value))return $('message').textContent='숫자 4자리를 입력하세요.'
    if(confirm('아이디어와 댓글을 삭제할까요?'))load({action:'delete',id:p.id,pin:input.value})
   }
  }
 }
 if(current!==p.id){$('reply').reset();replyVersion='';current=p.id}
 renderMessages(p.replies||[],true)
 if(!p.protected&&p.mine)add(box,'button','삭제').onclick=()=>confirm('이 아이디어를 삭제할까요?')&&load({action:'delete',id:p.id})
 if(!$('sheet').open){$('sheet').showModal();$('replies').scrollTop=$('replies').scrollHeight}
}
function showView(){
 $('chat').hidden=$('talk').hidden=!listMode
 space.hidden=$('write').hidden=$('total').hidden=listMode
 $('cloud').setAttribute('aria-pressed',!listMode)
 $('list').setAttribute('aria-pressed',listMode)
 $('top').querySelector('h1').textContent=listMode?'커뮤니티':'아이디어 뱅크'
 $('intro').textContent=listMode?'AI로 만들고 싶은 것,\n오늘의 생각이나 응원을 나눠요.':'말풍선을 눌러 아이디어를 읽고 의견을 남겨보세요.'
 if(!listMode)resize()
}
function switchView(list){
 listMode=list
 history.replaceState(null,'',list?'#community':'#bank')
 notice.textContent=''
 showView()
 scrollTo(0,0)
 if(list){chatVersion='';refreshChat()}
 else load()
}
$('list').onclick=()=>switchView(true)
$('cloud').onclick=()=>switchView(false)
function draw(posts){
 items=[...posts,...examples.map(title=>({title}))]
 $('total').textContent='아이디어 '+posts.length+'개 · 예시 '+examples.length+'개'
 showView()
}
function renderMessages(rows,thread,force=false){
 const box=$(thread?'replies':'messages')
 const version=rows.at(-1)?.id||'empty'
 if(!force&&version===(thread?replyVersion:chatVersion))return
 const follow=force||!box.children.length||box.scrollHeight-box.clientHeight-box.scrollTop<55
 const y=box.scrollTop
 if(thread)replyVersion=version
 else chatVersion=version
 box.replaceChildren()
 if(!rows.length)add(box,'small',thread?'첫 의견을 남겨보세요.':'첫 대화를 시작해 보세요. 짧은 인사도 좋아요.')
 for(const m of rows){
  const line=add(box,'div','')
  if(m.mine)line.className='mine'
  const when=new Date(m.time).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})
  add(line,'small',(m.mine?'나':'익명 '+m.alias.slice(0,4))+' · '+when)
  const msg=add(line,'p',m.body)
  msg.style.background='hsl('+parseInt(m.alias,16)%360+' 72% 90%)'
 }
 box.scrollTop=follow?box.scrollHeight:y
}
async function request(data){
 const key=localStorage.hoKey ||= crypto.randomUUID()
 const r=await fetch('/api/board',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,...data})})
 const result=await r.json()
 if(!r.ok)throw Error(result.error||'잠시 후 다시 시도해 주세요.')
 return result
}
let generation=0
async function refreshChat(thread=false,body){
 const seq=++generation,id=current
 const target=thread?$('message'):notice
 try{
  const rows=await request({room:thread?'bank':'community',id,...(body?{action:'send',body}:{})})
  if(seq!==generation)return !!body
  const post=thread&&rows.find(p=>p.id===id)
  if(thread&&!post)throw Error('삭제된 아이디어입니다.')
  if(thread){
    const local=items.find(p=>p.id===id)
    if(local)local.replies=post.replies
  }
  renderMessages(thread?post.replies:rows,thread,!!body)
  if(body)target.textContent=''
 }catch(e){if(seq===generation)target.textContent=e.message;return false}
 return true
}
for(const f of [$('talk'),$('reply')])f.onsubmit=async e=>{
 e.preventDefault()
 const input=f.querySelector('input'),button=f.querySelector('button'),value=input.value.trim()
 if(!value||button.disabled)return
 button.disabled=true
 if(await refreshChat(f.id==='reply',value)&&input.value.trim()===value)input.value=''
 button.disabled=false
}
// Read only on navigation, explicit refresh or submission.
const replyRefresh=add($('thread').querySelector('h3'),'button','댓글 새로고침')
replyRefresh.type='button'
replyRefresh.style.marginLeft='10px'
async function manualRefresh(button,thread){
 if(button.disabled||busy||document.querySelector('.send button:disabled'))return
 button.disabled=true
 const label=button.textContent
 button.textContent='조회 중…'
 try{
  if(thread||listMode){
   const target=thread?$('message'):notice
   target.textContent=''
   await refreshChat(thread)
  }else await load()
 }finally{
  button.textContent=label
  button.disabled=false
 }
}
replyRefresh.onclick=()=>manualRefresh(replyRefresh,true)
async function load(data){
 if(busy)return
 busy=true
 generation++
 $('error').textContent=notice.textContent=''
 if(!items.length)notice.textContent='불러오는 중…'
 try{
   const result=await request(data)
   notice.textContent=""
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
  await load({action:'create',...Object.fromEntries(new FormData(form))})
}
$('refresh').onclick=()=>manualRefresh($('refresh'),false)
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
   if(p.id)add(link,'small',p.body)
   add(link,'small',p.id?'대화 '+(p.replies?.length||0)+' · ♡ '+p.count:'예시 · 제안하기')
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
   if(dialog.id==='editor')form.reset()
   if(dialog.id==='sheet'){current=null;$('content').replaceChildren();resize()}
   history.replaceState(null,'',listMode?'#community':'#bank')
 }
 dialog.onclick=e=>{
   const r=dialog.getBoundingClientRect()
   if(e.target===dialog&&(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right))dialog.close()
 }
}
function route(){
 if(location.hash==='#morning')$('journal').showModal()
 if(location.hash==='#write')compose()
 if(location.hash.startsWith('#post-')){listMode=false;load()}
 else switchView(!['#bank','#write'].includes(location.hash))
}
window.onhashchange=route
route()
