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
    notice.textContent=result.length?'':'아직 글이 없습니다. 첫 이야기를 남겨 주세요.'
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
    if(data?.action==='create'){form.reset();location.hash='#community'}
    if(data?.action==='delete')location.hash='#community'
  }catch(e){notice.textContent=e.message}
  finally{busy=false}
}
form.onsubmit=async e=>{
  e.preventDefault()
  const f=$('file').files[0]
  if(f&&(f.size>16384||!f.name.toLowerCase().endsWith('.txt')))return alert('16KB 이하의 TXT 파일을 선택해 주세요.')
  await load({action:'create',...Object.fromEntries(new FormData(form)),file:f?await f.text():''})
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
function route(){
 const h=location.hash, detail=h.startsWith('#post-'), community=h==='#community'||detail
 $('top').hidden=detail||h==='#write'||h==='#morning'
 $('featured').hidden=community||$('top').hidden
 $('journal').hidden=h!=='#morning'
 $('editor').hidden=h!=='#write'
 $('feed').hidden=$('refresh').hidden=!community
 notice.textContent=''
 for(const a of document.querySelectorAll('nav a'))a.classList.toggle('active',a.hash===(community?'#community':'#journal'))
 if(community)load()
 scrollTo(0,0)
}
window.onhashchange=route
route()
