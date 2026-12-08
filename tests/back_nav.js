// 手机返回键 / 浏览器后退：node back_nav.js [file|http] [宽] [高]
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');const os=require('os');
const ORIGIN=process.argv[2]||'file';const W=+(process.argv[3]||390),H=+(process.argv[4]||844);
const HTML=process.env.MEIYE_HTML||'/workspace/meiye-app/meiye.html';
const URL=ORIGIN==='file'?'file://'+HTML:'http://localhost:8765/'+path.relative('/workspace/meiye-app',HTML);
const SHOT='/workspace/meiye-app/screenshots-v1.1.1';fs.mkdirSync(SHOT,{recursive:true});
const res=[];const ok=(n,c,d)=>{res.push({n,pass:!!c,d:d||''});if(!c)console.log('  ✗ ['+ORIGIN+' '+W+'] '+n+' '+(d||''))};
(async()=>{
const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'bk-')),{executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files'],viewport:{width:W,height:H},timezoneId:'Asia/Saigon',locale:'zh-CN',hasTouch:W<900});
// 前一页：模拟从别的页面进入
const pre=ctx.pages()[0];await pre.goto('data:text/html,<h1>previous page</h1>');
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(URL);await p.waitForFunction('window.__ready===true',null,{timeout:60000});
await p.click('[data-act="pickMode"][data-mode="store"]');await p.waitForTimeout(300);
const alive=async()=>{try{return await p.evaluate(()=>window.__ready===true&&!!document.querySelector('.nav'))}catch(e){return false}};
const st=()=>p.evaluate(()=>({tab:UI.tab,stack:UI.stack.map(s=>s.name),sheets:SHEETS.length,cart:UI.cart?UI.cart.items.reduce((a,i)=>a+i.qty,0):0,pushed:NAVH.pushed,layers:navLayers().length,hash:NAVH.hash,href:location.href.slice(-12)}));
const back=async()=>{await p.goBack({timeout:5000}).catch(()=>{});await p.waitForTimeout(350)};
// 1 二级页
await p.evaluate(()=>{UI.stack=[];setTab('mine');go('moreSet',{})});await p.waitForTimeout(200);
let s=await st();ok('进入二级页后历史多了对应条数（我的标签 + 二级页 = 2）',s.pushed===2&&s.layers===2,JSON.stringify(s));
await back();s=await st();ok('二级页按返回 → 回到上一页（我的），没退出',await alive()&&s.stack.length===0&&s.tab==='mine',JSON.stringify(s));
// 2 弹窗
await p.evaluate(()=>{UI.stack=[];setTab('home')});await p.click('[data-act="quickRecharge"]');await p.waitForTimeout(300);
s=await st();ok('打开充值选客户弹窗后历史多一条',s.sheets===1&&s.pushed===1,JSON.stringify(s));
await back();s=await st();ok('弹窗打开时按返回 → 只关弹窗，页面还在',await alive()&&s.sheets===0&&s.tab==='home',JSON.stringify(s));
// 3 用 × 关弹窗后再返回不应误关别的
await p.click('[data-act="quickRecharge"]');await p.waitForTimeout(300);
await p.locator('.mask .x').last().click();await p.waitForTimeout(300);
s=await st();ok('用 × 关弹窗后历史条目同步退掉',s.sheets===0&&s.pushed===0,JSON.stringify(s));
// 4 二级页 + 弹窗 连续返回
await p.evaluate(()=>{UI.stack=[];setTab('customers')});await p.waitForTimeout(150);
const cid=await p.evaluate(()=>all('customers').find(c=>c.isMember).id);
await p.evaluate(id=>go('customer',{id}),cid);await p.waitForTimeout(200);
await p.evaluate(id=>{const b=document.querySelector('[data-act="custRecharge"]');if(b)b.click()},cid);await p.waitForTimeout(300);
s=await st();ok('客户标签 + 客户详情 + 充值弹窗 = 3 层',s.layers===3&&s.pushed===3,JSON.stringify(s));
await back();s=await st();ok('连续返回 1：关充值弹窗，仍在客户详情',await alive()&&s.sheets===0&&s.stack.join()==='customer',JSON.stringify(s));
await back();s=await st();ok('连续返回 2：回客户列表',await alive()&&s.stack.length===0&&s.tab==='customers',JSON.stringify(s));
await back();s=await st();ok('连续返回 3：回工作台',await alive()&&s.tab==='home',JSON.stringify(s));
// 5 开单到一半
await p.click('[data-act="quickOrder"]');await p.waitForTimeout(200);
await p.locator('[data-act="addItem"]').first().click();await p.locator('[data-act="addItem"]').first().click();await p.waitForTimeout(200);
s=await st();const cart0=s.cart;ok('收银页开了 2 个项目',cart0===2,JSON.stringify(s));
await p.click('[data-act="checkout"]');await p.waitForTimeout(300);
s=await st();ok('结账弹窗打开',s.sheets===1,JSON.stringify(s));
await back();s=await st();ok('结账弹窗按返回 → 关弹窗，购物车 2 个项目还在',await alive()&&s.sheets===0&&s.cart===cart0&&s.tab==='cashier',JSON.stringify(s));
await back();s=await st();ok('收银页按返回 → 回工作台，购物车还在',await alive()&&s.tab==='home'&&s.cart===cart0,JSON.stringify(s));
await p.screenshot({path:SHOT+'/back_home_after_'+ORIGIN+'_'+W+'.png'});
await p.click('[data-act="quickOrder"]');await p.waitForTimeout(200);s=await st();ok('再进收银，开到一半的单还在',s.cart===cart0,JSON.stringify(s));
// 6 工作台按返回 → 回到前一页（离开）
await p.evaluate(()=>{UI.stack=[];setTab('home')});await p.waitForTimeout(200);
await back();const left=!(await alive());ok('工作台（没有弹窗/二级页）按返回 → 离开本页回到前一页',left&&/previous page/.test(await pre.evaluate(()=>document.body.innerText).catch(()=>'')),p.url().slice(0,40));
ok('无报错',errs.length===0,errs.join('|'));
await ctx.close();const f=res.filter(r=>!r.pass);console.log('[back '+ORIGIN+' '+W+'x'+H+'] '+(res.length-f.length)+'/'+res.length+' 通过');process.exit(f.length?1:0)})().catch(e=>{console.error(e);process.exit(2)});
