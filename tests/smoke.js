const {chromium}=require('playwright-core');
(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const ctx=await b.newContext({viewport:{width:390,height:844}});const p=await ctx.newPage();
const errs=[];p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push(m.type()+': '+m.text())});p.on('pageerror',e=>errs.push('pageerror: '+e.message));
await p.goto('file://'+(process.env.MEIYE_HTML||'/workspace/meiye-app/meiye.html')+'');await p.waitForFunction('window.__ready',null,{timeout:15000});
await p.screenshot({path:'/tmp/s1.png'});
await p.click('[data-mode=store]');await p.waitForTimeout(300);await p.screenshot({path:'/tmp/s2.png',fullPage:true});
for(const t of ['customers','cashier','ledger','mine']){await p.click('[data-tab='+t+']');await p.waitForTimeout(200);await p.screenshot({path:'/tmp/t_'+t+'.png',fullPage:true});}
console.log(errs.join('\n')||'no errors');await b.close();})();
