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
    for(const p of result){
      const box=add($('feed'),'article','')
      add(box,'small',p.nick+' · '+new Date(p.time).toLocaleString('ko-KR'))
      add(box,'b',p.title)
      add(box,'p',p.body)
      if(p.file){
        const a=add(box,'a','↓ 텍스트 자료 다운로드')
        a.href='data:text/plain;charset=utf-8,'+encodeURIComponent(p.file)
        a.download='playground.txt'
      }
      const like=add(box,'button',(p.liked?'♥':'♡')+' 공감 '+p.count)
      like.setAttribute('aria-pressed',p.liked)
      like.onclick=()=>load({action:'like',id:p.id})
      if(p.mine)add(box,'button','삭제').onclick=()=>confirm('이 글을 삭제할까요?')&&load({action:'delete',id:p.id})
    }
    if(data?.action==='create'){form.reset();$('editor').open=false}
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
function route(){
  const sections=[...document.querySelectorAll('section')]
  const current=sections.find(s=>'#'+s.id===location.hash)||sections[0]
  for(const section of sections)section.hidden=section!==current
  for(const a of document.querySelectorAll('nav a'))a.hash==='#'+current.id?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')
  if(current.id==='playground')load()
  window.scrollTo(0,0)
}
window.onhashchange=route
route()
