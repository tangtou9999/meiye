// 模拟浏览器不让用 IndexedDB（比如某些浏览器 file:// 或隐私模式），检查页面提示且不崩溃
const {chromium}=require('playwright-core');const fs=require('fs');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});const out={};
for(const [name,script] of [['无indexedDB对象',()=>{Object.defineProperty(window,'indexedDB',{value:undefined,configurable:true})}],['indexedDB.open报错',()=>{const f=window.indexedDB;Object.defineProperty(window,'indexedDB',{configurable:true,value:{open(){throw new DOMException('The user denied permission to access the database.','SecurityError')}}})}]]){
  const ctx=await b.newContext({viewport:{width:390,height:844},timezoneId:'Asia/Saigon'});await ctx.addInitScript(script);const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+(process.env.MEIYE_HTML||'/workspace/meiye-app/meiye.html')+'');await p.waitForFunction('window.__ready===true',null,{timeout:15000});
  const modeTxt=await p.locator('.banner.bad').first().innerText();await p.screenshot({path:'/workspace/meiye-app/screenshots-v1.0.2/noidb_'+(out.length||Object.keys(out).length)+'_mode.png'});
  await p.click('[data-mode="store"]');await p.waitForTimeout(200);const ban=await p.locator('#memBanner').innerText();
  await p.click('[data-act="quickOrder"]');await p.click('[data-act="addItem"][data-id="s3"]');await p.click('[data-act="checkout"]');await p.click('.mask [data-act="confirmPay"]');await p.waitForTimeout(300);
  const orders=await p.evaluate(()=>all('orders').filter(o=>!o.isDemo).length);await p.screenshot({path:'/workspace/meiye-app/screenshots-v1.0.2/noidb_'+Object.keys(out).length+'_banner.png'});
  out[name]={pass:modeTxt.includes('不能保存数据')&&ban.includes('关掉页面后数据会丢失')&&orders===1&&errs.length===0,mode:modeTxt.slice(0,40),banner:ban.slice(0,60),ordersInMemory:orders,errs};await ctx.close()}
await b.close();fs.writeFileSync(__dirname+'/result_noidb.json',JSON.stringify(out,null,1));console.log('[noidb] '+Object.entries(out).map(([k,v])=>k+':'+(v.pass?'通过':'失败 '+JSON.stringify(v))).join('；'))})();
