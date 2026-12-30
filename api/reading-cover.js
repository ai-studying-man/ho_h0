// Same-origin cover bytes for the reading journal's canvas export.
export default async function cover(req,res){
 const src=req.query.src
 if(req.method!=='GET'||typeof src!=='string'||src.length>240||!/^https:\/\/(?:contents\.kyobobook\.co\.kr\/sih\/fit-in\/400x0\/pdt\/\d{13}\.jpg|image\.aladin\.co\.kr\/product\/(?:[\w-]+\/){2,5}[\w-]+\.(?:jpg|png|webp))$/i.test(src))return res.status(400).end()
 try{
  const r=await fetch(src,{redirect:'error',signal:AbortSignal.timeout(6000)})
  const type=r.headers.get('content-type')?.split(';')[0]
  if(!r.ok||!/^image\/(jpeg|png|webp)$/i.test(type)||Number(r.headers.get('content-length'))>3000000)return res.status(404).end()
  const bytes=Buffer.from(await r.arrayBuffer())
  if(bytes.length>3000000)return res.status(413).end()
  res.setHeader('Content-Type',type)
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Cache-Control','public, max-age=86400, s-maxage=604800')
  res.end(bytes)
 }catch{return res.status(502).end()}
}