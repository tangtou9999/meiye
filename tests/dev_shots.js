// 开发用：快速截各页长图 + 打印演示数据规模和报错。MEIYE_HTML=... node dev_shots.js [宽] [高] [前缀]
const {chromium}=require('playwright-core');
const W=+(process.argv[2]||390),H=+(process.argv[3]||844),PRE=process.argv[4]||'/tmp/dv';
(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const ctx=await b.newContext({viewport:{width:W,height:H},timezoneId:'Asia/Saigon',locale:'zh-CN',deviceScaleFactor:1,isMobile:W<900,hasTouch:W<900});const p=await ctx.newPage();
const errs=[];p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push(m.type()+': '+m.text())});p.on('pageerror',e=>errs.push('pageerror: '+e.message));
await p.goto('file://'+(process.env.MEIYE_HTML||'/workspace/meiye-app/meiye.html'));await p.waitForFunction('window.__ready',null,{timeout:30000});
const full=async n=>{const h=await p.evaluate(()=>document.documentElement.scrollHeight);await p.setViewportSize({width:W,height:Math.max(H,h)});await p.waitForTimeout(150);await p.screenshot({path:PRE+'_'+n+'.png'});await p.setViewportSize({width:W,height:H})};
await full('guide1');
console.log(JSON.stringify(await p.evaluate(()=>({cust:all('customers').length,members:all('customers').filter(c=>c.isMember).length,orders:all('orders').length,days:new Set(all('orders').map(o=>dstr(o.time))).size,staff:all('staff').length,svcs:all('services').filter(s=>s.enabled).length,bal:all('customers').filter(c=>c.isMember).map(c=>c.name+':'+yuan(c.principal)+'+'+yuan(c.gift)).join(' '),today:stats(dayStart(now()),dayStart(now())+86400000)}))));
await p.click('[data-act=pickMode]');await p.waitForTimeout(300);await full('home');
for(const t of ['customers','cashier','ledger','mine']){await p.click('[data-tab='+t+']');await p.waitForTimeout(250);await full(t)}
await p.click('[data-tab=cashier]');await p.waitForTimeout(200);await p.locator('[data-act="addItem"]').first().click();await p.locator('[data-act="addItem"]').first().click();await p.locator('[data-act="addItem"]').nth(2).click();await p.waitForTimeout(200);await p.screenshot({path:PRE+'_cart.png'});
for(const v of ['moreSet','memberHub','aiPreview','storeTypes','dataMgr']){await p.evaluate(v=>{UI.stack=[];go(v,{})},v);await p.waitForTimeout(200);await full(v)}
const cid=await p.evaluate(()=>all('customers').find(c=>c.isMember).id);await p.evaluate(id=>{UI.stack=[];go('customer',{id})},cid);await p.waitForTimeout(250);await full('customer');
await p.evaluate(()=>{UI.stack=[];setTab('mine')});await p.click('[data-act=showGuide]');for(let i=1;i<=4;i++){await p.waitForTimeout(250);await p.screenshot({path:PRE+'_g'+i+'.png'});const n=p.locator('[data-act=guideStep]').last();if(await n.count())await n.click().catch(()=>{})}
console.log(errs.join('\n')||'no errors');await b.close();})();
