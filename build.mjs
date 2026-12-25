import {readFile,writeFile} from 'node:fs/promises'
await Promise.all(['9791124130087','9791199161108'].map(async isbn=>{
 const url='https://contents.kyobobook.co.kr/sih/fit-in/400x0/pdt/'+isbn+'.jpg'
 try{
 const r=await fetch(url,{signal:AbortSignal.timeout(12000)})
 if(!r.ok||!r.headers.get('content-type')?.startsWith('image/'))throw Error('cover unavailable')
 await writeFile('public/'+isbn+'.jpg',new Uint8Array(await r.arrayBuffer()))
 }catch{console.warn('Using publisher CDN for',isbn)}
}))
import {copyFile} from 'node:fs/promises'
await copyFile('node_modules/three/build/three.module.js','public/three.js')
await copyFile('node_modules/three/examples/jsm/renderers/CSS3DRenderer.js','public/css3d.js')
await copyFile('node_modules/three/LICENSE','public/three-license.txt')
await copyFile('node_modules/gsap/dist/gsap.min.js','public/gsap.min.js')

const kakaoKey=process.env.KAKAO_JAVASCRIPT_KEY?.trim()
if(kakaoKey && /^[a-f0-9]{32}$/i.test(kakaoKey)){
 const html=await readFile('public/index.html','utf8')
 await writeFile('public/index.html',html.replace('__PUBLIC_KAKAO_JS_KEY__',kakaoKey))
}
