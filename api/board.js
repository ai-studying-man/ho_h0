import {get,put} from '@vercel/blob'
import {randomUUID,createHash} from 'node:crypto'
export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store')
  const fail=(status,error)=>res.status(status).json({error})
  if(req.method!=='POST'||req.headers['content-type']!=='application/json')return fail(400,'잘못된 요청입니다.')
  if(!process.env.BLOB_READ_WRITE_TOKEN)return fail(503,'게시판 저장소 연결을 준비하고 있습니다.')
  const {key,action,id,nick,title,body,file=''}=req.body||{}
  if(typeof key!=='string'||!/^[a-f0-9-]{36}$/.test(key))return fail(400,'브라우저 저장소를 허용해 주세요.')
  const user=createHash('sha256').update(key).digest('hex')
  const path='playground.json'
  try{
    const result=await get(path,{access:'private',useCache:false})
    const posts=result?await new Response(result.stream).json():[]
    if(action){
      if(action==='create'){
        if([[nick,20],[title,80],[body,1600]].some(([v,n])=>typeof v!=='string'||!v.trim()||v.length>n)||typeof file!=='string'||Buffer.byteLength(file)>16384||/[\x00\ufffd]/.test(file))return fail(400,'글과 UTF-8 텍스트 자료를 확인해 주세요.')
        if(posts.some(p=>p.owner===user&&Date.now()-p.time<15000))return fail(429,'글은 15초 간격으로 등록할 수 있습니다.')
        posts.unshift({id:randomUUID(),nick,title,body,file,owner:user,time:Date.now(),likes:[]})
      }else{
        const p=posts.find(p=>p.id===id)
        if(!p)return fail(404,'글을 찾을 수 없습니다.')
        if(action==='delete'&&p.owner===user)posts.splice(posts.indexOf(p),1)
        else if(action==='like')p.likes=p.likes.includes(user)?p.likes.filter(x=>x!==user):[...p.likes,user]
        else return fail(403,'권한이 없습니다.')
      }
      const data=JSON.stringify(posts)
      if(Buffer.byteLength(data)>2000000||posts.length>200)return fail(409,'게시판 저장 공간이 가득 찼습니다.')
      await put(path,data,{access:'private',addRandomSuffix:false,contentType:'application/json',...(result?{allowOverwrite:true,ifMatch:result.blob.etag}:{allowOverwrite:false})})
    }
    res.json(posts.map(({owner,likes,...p})=>({...p,mine:owner===user,count:likes.length,liked:likes.includes(user)})))
  }catch(e){console.error(e.name);return fail(503,'저장소를 확인할 수 없습니다. 새로고침 후 다시 시도해 주세요.')}
}
