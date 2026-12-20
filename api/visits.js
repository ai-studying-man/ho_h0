import {get,put} from '@vercel/blob'
import {createHash} from 'node:crypto'

const path='profile-visits-v1.json'
const kstDay=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10)

export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store')
  const id=req.body?.id
  if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json')||typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))return res.status(400).end()
  for(let attempt=0;attempt<5;attempt++){
    try{
      const blob=await get(path,{access:'private',useCache:false})
      const data=blob?await new Response(blob.stream).json():{day:'',total:0,seen:[]}
      const day=kstDay()
      if(!Number.isSafeInteger(data.total)||!Array.isArray(data.seen)||data.day>day)throw Error('invalid counter')
      if(day!==data.day){data.day=day;data.seen=[]}
      const visitor=createHash('sha256').update(day+id).digest('hex').slice(0,32)
      if(!data.seen.includes(visitor)){
        data.seen.push(visitor)
        data.total++
        const guard=blob?{allowOverwrite:true,ifMatch:blob.blob.etag}:{allowOverwrite:false}
        if(blob&&!guard.ifMatch)throw Error('missing version')
        await put(path,JSON.stringify(data),{access:'private',addRandomSuffix:false,contentType:'application/json',...guard})
      }
      return res.json({today:data.seen.length,total:data.total})
    }catch{
      if(attempt<4)await new Promise(resolve=>setTimeout(resolve,120*(attempt+1)+Math.random()*120))
    }
  }
  return res.status(503).json({error:'집계 일시 지연'})
}