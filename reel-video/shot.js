// node shot.js <wall|front> <dossier> <image...>
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
(async()=>{const [layer,out,...fr]=process.argv.slice(2),b=await chromium.launch(),p=await b.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:1});
p.on('pageerror',e=>{console.error(e);process.exit(1)});p.on('requestfailed',r=>console.error('manque',r.url()));
await p.goto('file://'+path.join(__dirname,'src/index.html'));
await p.evaluate(([a,l])=>init(a,l),[JSON.parse(fs.readFileSync(path.join(__dirname,'plan.json'))),layer]);
fs.mkdirSync(out,{recursive:true});
for(const f of fr){await p.evaluate(f=>new Promise(r=>{seek(f);requestAnimationFrame(()=>r())}),+f);await p.screenshot({path:`${out}/${layer}_${f}.png`,omitBackground:true})}
await b.close()})()
