import {get,put,head,del,list as listBlobs} from '@vercel/blob'
import {randomUUID,createHash,randomBytes,scryptSync,timingSafeEqual} from 'node:crypto'
export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store')
  const fail=(status,error)=>res.status(status).json({error})
  if(req.method!=='POST'||req.headers['content-type']!=='application/json')return fail(400,'잘못된 요청입니다.')
  if(!process.env.BLOB_READ_WRITE_TOKEN)return fail(503,'게시판 저장소 연결을 준비하고 있습니다.')
  const {key,action,id,title,body,pin,room}=req.body||{}
  if(typeof key!=='string'||!/^[a-f0-9-]{36}$/.test(key))return fail(400,'브라우저 저장소를 허용해 주세요.')
  const user=createHash('sha256').update(key).digest('hex')
  const chat=room==='community'
  const path=chat?'community.json':'playground.json'
  const line=(v,n)=>typeof v==='string'&&v.trim()&&v.length<=n&&!/[\r\n\x00]/.test(v)
  const validPin=typeof pin==='string'&&/^[0-9]{4}$/.test(pin)
  const clean=v=>!/씨발|시발놈|개새끼|병신새끼|닥쳐|죽어라|미친놈|미친년|좆같|지랄하/.test(v.normalize('NFKC').replace(/[\s\p{P}\p{Cf}]/gu,''))
  const now=Date.now()
  if(chat)return fail(410,'공개 채팅이 종료되었습니다.')
  if(room==='inbox'||room==='notes'){
    const access={access:'private',useCache:false}
    const write={access:'private',addRandomSuffix:false,allowOverwrite:false}
    const digest=v=>createHash('sha256').update(v).digest('hex')
    const config='mail-auth/v1.json'
    const prefix='inbox/'+user+'/'
    const notes=room==='notes'
    let stage='auth'
    try{
      let fileName='reading/v1.json'
      async function library(){
        const file=await get(fileName,access)
        return {books:file?await new Response(file.stream).json():[],version:file?.blob.etag||''}
      }
      if(notes&&action==='read'){
        const [state,settings]=await Promise.all([library(),get('reading/view.json',access)])
        return res.json({...state,view:settings?(await new Response(settings.stream).json()).view:'article'})
      }
      if(!notes&&action==='setup'&&digest(String(req.body.token))==='4e2798541a7eedd27d6d9697fca74f06a48fa7a952d033469254c0b65a858e5e'&&validPin){
        const salt=randomBytes(24).toString('hex')
        await put(config,JSON.stringify({salt,hash:scryptSync(pin,salt,32).toString('hex'),tries:0}),write)
        return res.json({ok:true})
      }
      if(!notes&&action==='send'){
        if(!line(body,200)||!clean(body))return fail(400,'욕설과 비방을 제외하고 200자 이내로 작성해 주세요.')
        const name=String(9999999999999-now)+'-'+randomUUID()+'.txt'
        await put(prefix+name,body.trim(),{...write,contentType:'text/plain; charset=utf-8'})
        return res.json({ok:true,id:name})
      }
      const admin=notes||action==='admin'
      if(admin){
        if(!validPin)return fail(403,'숫자 4자리를 입력하세요.')
        const file=await get(config,access)
        if(!file)return fail(503,'관리자 설정이 필요합니다.')
        const auth=await new Response(file.stream).json()
        if(auth.until>now)return fail(429,'잠시 후 다시 시도하세요.')
        const ok=timingSafeEqual(scryptSync(pin,auth.salt,32),Buffer.from(auth.hash,'hex'))
        if(!ok||auth.tries||auth.until){
          auth.tries=ok?0:auth.tries+1
          auth.until=0
          if(auth.tries>=5){auth.tries=0;auth.until=now+900000}
          await put(config,JSON.stringify(auth),{...write,allowOverwrite:true,ifMatch:file.blob.etag})
        }
        if(!ok)return fail(403,'번호가 일치하지 않습니다. 5회 오류 시 15분간 잠깁니다.')
      }else if(action!=='mine')return fail(403,'조회할 수 없습니다.')
      if(notes){
        if(action==='view'){
          const view=req.body.view
          if(!['article','album','list'].includes(view))return fail(400,'보기 방식을 확인해 주세요.')
          await put('reading/view.json',JSON.stringify({view}),{...write,allowOverwrite:true,contentType:'application/json'})
          return res.json({view})
        }
        if(action==='checkVersion'){
          const copy='diagnostics/'+randomUUID()+'.json'
          const state=await library(),meta=await head(fileName)
          const report={get:state.version,head:meta.etag}
          let created=false
          try{
            const saved=await put(copy,JSON.stringify(state.books),{...write,contentType:'application/json'})
            created=true
            fileName=copy
            const clone=await library()
            report.put=saved.etag;report.copy=clone.version
            const book=clone.books.find(b=>b.id===id)
            book.notes.unshift({id:randomUUID(),quote:'ㅁㄴㅇㄹ',page:'',thought:'ㄴㅇㄹ',time:Date.now()})
            for(const tag of new Set([clone.version,saved.etag])){
              try{
                await put(copy,JSON.stringify(clone.books),{...write,contentType:'application/json',allowOverwrite:true,ifMatch:tag})
                report.success=tag;report.checked=(await library()).books[0].notes.some(n=>n.id===book.notes[0].id)
                break
              }catch(e){report.failure=e.name+' '+String(e.message).slice(0,110)}
            }
            return res.json(report)
          }finally{if(created)await del(copy)}
        }
        if(action==='unlock')return res.json({ok:true})
        const {author='',cover='',item='',isbn='',quote='',thought='',page='',noteId,version}=req.body
        if(action==='search'&&line(title,120)){
          const url='https://search.kyobobook.co.kr/search?keyword='+encodeURIComponent(title.trim())
          const r=await fetch(url,{signal:AbortSignal.timeout(12000)})
          if(!r.ok)return fail(502,'교보문고 검색이 지연됩니다. 직접 입력할 수 있어요.')
          const html=await r.text()
          const plain=s=>s.replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&').replace(/\s+/g,' ').trim()
          const results=[]
          for(const row of html.split(/<input[^>]*class="result_checkbox[^"]*"/i).slice(1)){
            const attr=k=>row.split('>')[0].match(new RegExp('data-'+k+'="([^"]*)"'))?.[1]||''
            const item=attr('pid'),isbn=attr('bid'),name=plain(attr('name'))
            if(!/^S\d{12}$/.test(item)||!/^\d{13}$/.test(isbn)||!name||!['KOR','ENG','POD'].includes(attr('code'))||results.some(x=>x.isbn===isbn))continue
            const by=plain(row.match(/class="author rep"[^>]*>([^<]*)/i)?.[1]||'')
            const pub=row.split('class="prod_publish"')[1]?.slice(0,1800)||''
            const publisher=plain(pub.match(/<a [^>]*>([^<]+)/i)?.[1]||'')
            const date=plain(pub.match(/class="date">([^<]+)/)?.[1]||'')
            results.push({item,isbn,title:name.slice(0,160),author:[by,publisher,date].filter(Boolean).join(' · ').slice(0,240),cover:'https://contents.kyobobook.co.kr/sih/fit-in/400x0/pdt/'+isbn+'.jpg'})
            if(results.length===10)break
          }
          return res.json({results})
        }
        stage='read'
        const state=await library(),books=state.books
        const requestId=req.body.requestId
        const saving=action==='save'
        if(saving&&requestId!==undefined&&(typeof requestId!=='string'||!/^[a-f0-9-]{36}$/.test(requestId)))return fail(400,'저장 번호가 올바르지 않아요.')
        const committed=rows=>saving&&requestId&&rows.find(b=>b.id===id)?.notes.find(n=>n.requestId===requestId)
        const prior=committed(books)
        if(prior){
          if(prior.quote!==quote.trim()||prior.thought!==thought.trim()||prior.page!==page)return fail(409,'이미 저장된 기록입니다. 새로고침 후 수정해 주세요.')
          return res.json({...state,savedId:prior.id})
        }
        if(version!==state.version&&!(saving&&!noteId&&requestId))return fail(409,'다른 창에서 기록이 변경됐어요. 새로고침 후 다시 시도하세요.')
        const book=books.find(b=>b.id===id)
        if(action==='add'){
          const kyobo=typeof item==='string'&&/^S\d{12}$/.test(item)&&typeof isbn==='string'&&/^\d{13}$/.test(isbn)&&cover==='https://contents.kyobobook.co.kr/sih/fit-in/400x0/pdt/'+isbn+'.jpg'
          if(!line(title,160)||typeof author!=='string'||author.length>240||(!kyobo&&(item!==''||cover!==''||isbn!=='')))return fail(400,'책 정보를 확인하세요.')
          if(books.some(b=>isbn&&b.isbn===isbn||item&&b.item===item||b.title===title.trim()&&b.author===author))return fail(409,'이미 책장에 있는 책이에요.')
          books.unshift({id:randomUUID(),title:title.trim(),author,cover,item,isbn,notes:[]})
        }else if(book){
          const idx=book.notes.findIndex(n=>n.id===noteId)
          if(action==='star'&&idx>=0){
            book.notes[idx].star=book.notes[idx].star?0:now
          }else if(action==='save'){
            if(typeof quote!=='string'||quote.length>400||typeof thought!=='string'||thought.length>1600||!(quote.trim()||thought.trim())||typeof page!=='string'||!/^\d{0,5}$/.test(page)||noteId&&idx<0)return fail(400,'문장이나 생각을 입력하세요.')
            const n={requestId,star:book.notes[idx]?.star||0,id:noteId||randomUUID(),quote:quote.trim(),thought:thought.trim(),page,time:book.notes[idx]?.time||now}
            if(idx<0)book.notes.unshift(n)
            else book.notes[idx]=n
            books.splice(books.indexOf(book),1);books.unshift(book)
          }else if(action==='remove'&&idx>=0)book.notes.splice(idx,1)
          else if(action==='empty'&&!book.notes.length)books.splice(books.indexOf(book),1)
          else return fail(400,'기록을 확인하세요.')
        }else return fail(400,'책을 확인하세요.')
        const data=JSON.stringify(books)
        if(Buffer.byteLength(data)>3000000)return fail(409,'저장 용량을 확인하세요.')
        stage='write'
        for(let attempt=0;attempt<3;attempt++){
          try{
            const saved=await put(fileName,data,{...write,contentType:'application/json',...(state.version?{allowOverwrite:true,ifMatch:state.version}:{})})
            return res.json({books,version:saved.etag,savedId:committed(books)?.id})
          }catch(e){
            if(!saving||!requestId)throw e
            await new Promise(resolve=>setTimeout(resolve,400*(attempt+1)))
            const fresh=await library()
            const found=committed(fresh.books)
            if(found)return res.json({...fresh,savedId:found.id})
            if(fresh.version!==state.version)return fail(409,'책장이 변경됐어요. 작성 내용을 확인하고 다시 저장해 주세요.')
            if(attempt===2)throw e
          }
        }
      }
      const scope=admin?'inbox/':prefix
      const paths=[]
      let cursor
      do{
        const page=await listBlobs({prefix:scope,cursor,limit:1000})
        for(const item of page.blobs)if(item.pathname.startsWith(scope)&&item.pathname.endsWith('.txt'))paths.push(item)
        cursor=page.cursor
      }while(cursor)
      paths.sort((a,b)=>+new Date(b.uploadedAt)-+new Date(a.uploadedAt)||a.pathname.localeCompare(b.pathname))
      const offset=Number.isSafeInteger(req.body.offset)&&req.body.offset>0?req.body.offset:0
      const rows=await Promise.all(paths.slice(offset,offset+20).map(async item=>{
        const file=await get(item.pathname,access)
        if(!file)throw Error()
        return {id:item.pathname.split('/').pop(),time:item.uploadedAt,body:await new Response(file.stream).text()}
      }))
      return res.json({rows,more:paths.length>offset+20})
    }catch(e){
      console.error('board',stage,e.name)
      if(notes)return fail(503,action==='search'?'교보문고 검색이 지연되고 있어요.':action==='save'?'저장 여부를 확인하지 못했어요. 잠시 후 다시 저장해 주세요.':stage==='write'?'변경 사항을 저장하지 못했어요. 다시 시도해 주세요.':'독서노트에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.')
      return fail(503,'메시지함 연결을 확인해 주세요.')
    }
  }
  const publicMessage=m=>({id:m.id,body:m.body,time:m.time,mine:m.owner===user,alias:createHash('sha256').update(path+m.owner).digest('hex').slice(0,6)})
  const derive=salt=>scryptSync(pin,salt,32)
  let denied=false
  try{
    const {archive,since,paged}=req.body
    if(archive&&(!chat||action||typeof archive!=='string'||!/^[a-f0-9-]{36}$/.test(archive)))return fail(400,'잘못된 조회입니다.')
    const result=await get(archive?'chat-pages/'+archive+'.json':path,{access:'private',useCache:false})
    const posts=result?await new Response(result.stream).json():[]
    if(archive&&!result)return fail(404,'이전 대화를 찾을 수 없습니다.')
    if(action){
      if(action==='send'){
        if(!line(body,200)||!clean(body))return fail(400,'욕설과 비방을 제외하고 한 줄로 작성해 주세요.')
        const messages=chat?posts:posts.find(p=>p.id===id)
        if(!messages)return fail(404,'아이디어를 찾을 수 없습니다.')
        const list=chat?posts:(messages.replies??=[])
        if(list.some(m=>m.owner===user&&now-m.time<2000))return fail(429,'잠시 후 다시 보내 주세요.')
        list.push({id:randomUUID(),owner:user,body:body.trim(),time:now})
      }else if(chat)return fail(400,'지원하지 않는 요청입니다.')
      else if(action==='create'){
        if(!line(title,48)||!line(body,180)||!validPin)return fail(400,'제목, 아이디어, 숫자 4자리를 확인해 주세요.')
        if(!clean(title)||!clean(body))return fail(400,'욕설과 비방 표현은 삼가 주세요.')
        if(posts.some(p=>p.owner===user&&now-p.time<15000))return fail(429,'글은 15초 간격으로 등록할 수 있습니다.')
        const salt=randomBytes(16).toString('hex')
        posts.unshift({id:randomUUID(),title:title.trim(),body:body.trim(),owner:user,time:now,likes:[],salt,verifier:derive(salt).toString('hex')})
      }else{
        const p=posts.find(p=>p.id===id)
        if(!p)return fail(404,'글을 찾을 수 없습니다.')
        if(action==='delete'){
          if(p.verifier){
            if(!validPin)return fail(400,'숫자 4자리를 입력하세요.')
            if(p.lock>now)return fail(429,'5회 오류로 잠겼습니다. 15분 후 다시 시도하세요.')
            if(!timingSafeEqual(derive(p.salt),Buffer.from(p.verifier,'hex'))){
              denied=true
              p.errors=(p.errors||0)+1
              if(p.errors>=5){p.lock=now+900000;p.errors=0}
            }
          }else if(p.owner!==user)return fail(403,'작성한 브라우저에서만 삭제할 수 있습니다.')
          if(!denied)posts.splice(posts.indexOf(p),1)
        }
        else if(action==='like')p.likes=p.likes.includes(user)?p.likes.filter(x=>x!==user):[...p.likes,user]
        else return fail(403,'권한이 없습니다.')
      }
      // Publish an immutable page before atomically moving the live head.
      if(chat&&posts.length>300){
        const page=randomUUID()
        const older=posts.splice(0,posts.length-100)
        await put('chat-pages/'+page+'.json',JSON.stringify(older),{access:'private',addRandomSuffix:false,allowOverwrite:false,contentType:'application/json'})
        posts[0].previous=page
      }
      const data=JSON.stringify(posts)
      if(Buffer.byteLength(data)>2000000||posts.length>(chat?3000:200))return fail(409,'게시판 저장 공간이 가득 찼습니다.')
      await put(path,data,{access:'private',addRandomSuffix:false,contentType:'application/json',...(result?{allowOverwrite:true,ifMatch:result.blob.etag}:{allowOverwrite:false})})
    }
    if(denied)return fail(403,'비밀번호가 일치하지 않습니다.')
    if(chat&&paged){
      const offset=since?posts.findIndex(m=>m.id===since):-1
      return res.json({previous:posts[0]?.previous||null,rows:posts.slice(offset+1).map(publicMessage)})
    }
    if(chat)return res.json(posts.map(publicMessage))
    res.json(posts.map(p=>({id:p.id,title:p.title,body:p.body,time:p.time,file:p.file,nick:'익명',mine:p.owner===user,protected:!!p.verifier,count:p.likes.length,liked:p.likes.includes(user),replies:(p.replies||[]).map(publicMessage)})))
  }catch(e){console.error(e.name);return fail(503,'저장소를 확인할 수 없습니다. 새로고침 후 다시 시도해 주세요.')}
}
