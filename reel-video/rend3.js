// node rend.js <calque> <n0> <n1> : rendu image par image de la timeline
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
(async()=>{const [l,a,b]=process.argv.slice(2),out=path.join(__dirname,'work/LF');fs.mkdirSync(out,{recursive:true});
const br=await chromium.launch(),p=await br.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:1});p.on('pageerror',e=>{console.error('ERREUR',l,e.message);process.exit(1)});p.on('requestfailed',r=>console.error('manque',r.url()));
await p.goto('file://'+path.join(__dirname,'src/full.html'));await p.evaluate(([x,y])=>init(x,y),[JSON.parse(fs.readFileSync(path.join(__dirname,'full_plan.json'))),l]);
for(const n of (a.includes(',')?a.split(',').filter(Boolean).map(Number):Array.from({length:b-a},(_,i)=>+a+i))){await p.evaluate(n=>new Promise(r=>{const b=document.body;b.style.display='none';b.offsetHeight;requestAnimationFrame(()=>requestAnimationFrame(()=>{b.style.display='';seek(n);requestAnimationFrame(()=>requestAnimationFrame(r))}))}),n);await p.screenshot({path:`${out}/${l}_${n}.png`,omitBackground:true})}
await br.close()})()
