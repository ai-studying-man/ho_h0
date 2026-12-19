import {writeFile} from 'node:fs/promises'
await Promise.all(['9791124130087','9791199161108'].map(async isbn=>{
 const url='https://contents.kyobobook.co.kr/sih/fit-in/400x0/pdt/'+isbn+'.jpg'
 try{
 const r=await fetch(url,{signal:AbortSignal.timeout(12000)})
 if(!r.ok||!r.headers.get('content-type')?.startsWith('image/'))throw Error('cover unavailable')
 await writeFile('public/'+isbn+'.jpg',new Uint8Array(await r.arrayBuffer()))
 }catch{console.warn('Using publisher CDN for',isbn)}
}))
