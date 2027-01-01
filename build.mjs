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
import {mkdir} from 'node:fs/promises'
const base='https://yeonhojung.vercel.app/'
const home=await readFile('public/index.html','utf8')
const journal=await readFile('public/playground/index.html','utf8')
const loader=await readFile('templates/keyring.html','utf8')
const sharing=await readFile('templates/share.html','utf8')
const pages=[
 ['', 'home','프로필','정연호 · @ho_h0','AI 프로젝트, 그리고 나만의 생각이 담긴 곳 · 어디에서든 쓸모있는 사람이 되겠습니다','프로필 보기'],
 ['projects/','projects','Projects','정연호의 Projects','AI 도구를 통해 만든 나만의 결과물','프로젝트 보기'],
 ['writing/','books','Writing','정연호의 Writing','소중한 경험을 글로 간직한 책과 SNS','글 보러가기'],
 ['books/','journal','독서노트','나만의 독서노트, 끄적끄적','자투리 시간의 독서 & 좋은 문장들','독서노트 보기']
]
for(const [path,id,name,title,description,button] of pages){
 const url=base+path,image=base+(path?'keyring.jpg':'kakao-collage.jpg')
 const page={name,title,description,button,url,image,size:path?1254:720}
 const meta=`<title>${path?title:'정연호 Jung Yeon Ho · @ho_h0'}</title>
<link rel="canonical" href="${url}">
<link rel="preload" as="image" href="/keyring.jpg" fetchpriority="high">
<link rel="icon" type="image/jpeg" href="/keyring.jpg">
<meta name="description" content="${description}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${path?image:base+'profile-collage.jpg'}">
<meta property="og:image:width" content="${path?1254:1200}">
<meta property="og:image:height" content="${path?1254:630}">
<meta property="og:image:alt" content="${path?'정연호 ㅈㅇㅎ 키링':'정연호 프로필'}">
<meta name="twitter:card" content="${path?'summary':'summary_large_image'}">
<meta name="twitter:image" content="${path?image:base+'profile-collage.jpg'}">`
 const legacy=path?'':`<script>(()=>{function route(){const dest=({'#projects':'/projects/','#books':'/writing/','#playground':'/books/'})[location.hash];if(dest)location.replace(dest+location.search)}route();addEventListener('hashchange',route)})()</script>`
 const script=sharing.replace('__PAGE__',JSON.stringify(page)).replace('__PUBLIC_KAKAO_JS_KEY__',/^[a-f0-9]{32}$/i.test(kakaoKey)?kakaoKey:'')
 let html=id==='journal'?journal:home.replace(/<section id="(home|projects|books)"(?: hidden)?>/g,(_,section)=>'<section id="'+section+'"'+(section===id?'':' hidden')+'>')
 html=html.replace('<!--page-meta-->',meta+legacy).replace('<!--loader-->',loader).replace('<!--share-script-->',script)
 await mkdir('public/'+path,{recursive:true})
 await writeFile('public/'+path+'index.html',html)
}
const manifest=JSON.parse(await readFile('public/playground/app.webmanifest','utf8'))
Object.assign(manifest,{start_url:'/books/',scope:'/books/',icons:[{src:'/keyring.jpg',sizes:'1254x1254',type:'image/jpeg'}]})
await writeFile('public/books/app.webmanifest',JSON.stringify(manifest))
await writeFile('public/playground/index.html','<!doctype html><html lang="ko"><meta charset="utf-8"><title>끄적끄적</title><script>location.replace("/books/"+location.search+location.hash)</script><a href="/books/">독서노트로 이동</a></html>')
