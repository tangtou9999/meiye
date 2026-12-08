// V1.1.0 专项检查：遮挡、禁用词、AI 入口、无「每小时」图、CSS 无渐变/发光/大圆角、三件事点击步数
// 用法：MEIYE_HTML=... node v110_checks.js <宽> <高> [file|http]
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');const os=require('os');
const W=+(process.argv[2]||390),H=+(process.argv[3]||844),ORIGIN=process.argv[4]||'file';
const HTML=process.env.MEIYE_HTML||'/workspace/meiye-app/meiye.html';
const URL=ORIGIN==='file'?'file://'+HTML:'http://localhost:8765/'+path.relative('/workspace/meiye-app',HTML);
const SHOT='/workspace/meiye-app/screenshots-v1.1.0';const TAG='v110_'+ORIGIN+'_'+W+'x'+H;
const res=[];const ok=(n,c,d)=>{res.push({n,pass:!!c,d:d||''});if(!c)console.log('  ✗ ['+TAG+'] '+n+' '+(d||''))};
(async()=>{const t0=Date.now();
const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'v110-')),{executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files'],viewport:{width:W,height:H},timezoneId:'Asia/Saigon',locale:'zh-CN',deviceScaleFactor:W<900?2:1,isMobile:W<900,hasTouch:W<900});
const p=ctx.pages()[0];const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(URL);await p.waitForFunction('window.__ready===true',null,{timeout:60000});
// ---------- CSS 规则 ----------
const css=await p.evaluate(()=>[...document.querySelectorAll('style')].map(s=>s.textContent).join('\n'));
ok('CSS 没有渐变（gradient）',!/gradient\s*\(/i.test(css),(css.match(/.{40}gradient.{20}/i)||[''])[0]);
const shadows=[...css.matchAll(/box-shadow\s*:\s*([^;}]+)/g)].map(m=>m[1].trim());
const glow=shadows.filter(v=>{if(/^none|^var\(/.test(v))return false;return v.split(/,(?![^(]*\))/).some(s=>{const n=s.replace(/rgba?\([^)]*\)|#[0-9a-f]+|var\([^)]*\)|inset/gi,'').trim().split(/\s+/).filter(Boolean);return n.length>=3&&parseFloat(n[2])>0})});
ok('CSS 没有发光/模糊阴影（只允许 0 模糊的描边线）',glow.length===0,glow.join(' | '));
const radii=[...css.matchAll(/border-radius\s*:\s*([^;}]+)/g)].map(m=>m[1].trim()).filter(v=>!/var\(--r\)|50%|999px|^0$|^0 /.test(v)).filter(v=>v.split(/\s+/).some(x=>parseFloat(x)>12));
ok('圆角统一（除圆形/胶囊外不超过 12px，卡片用 --r=8px）',radii.length===0,radii.join(' | '));
ok('主题色和 logo 集中（:root --p 和 BRAND）',/--p:\s*#E8456F/i.test(css)&&await p.evaluate(()=>typeof BRAND==='object'&&/^data:image\/svg/.test(BRAND.logo)&&BRAND.name==='美掌柜'));
ok('favicon / 苹果桌面图标 / 标题用品牌',await p.evaluate(()=>!!document.querySelector('link[rel="icon"][href^="data:image/svg"]')&&!!document.querySelector('link[rel="apple-touch-icon"][href^="data:image/png"]')&&/美掌柜/.test(document.title)));
// ---------- 进门店 ----------
await p.click('[data-act="pickMode"][data-mode="store"]');await p.waitForTimeout(300);
const tab=async t=>{await p.evaluate(t=>{closeAllSheets();UI.stack=[];setTab(t)},t);await p.waitForTimeout(150)};
const views=await p.evaluate(()=>{const reach=['customers','services','memberHub','memberRules','plans','packages','staff','appts','marketing','dataMgr','modules','moreSet','storeTypes','storeSet','help','aiPreview'];return reach.filter(v=>VIEWS[v])});
const cid=await p.evaluate(()=>all('customers').find(c=>c.isMember).id);
const pages=[];for(const t of ['home','customers','cashier','ledger','mine'])pages.push(['tab:'+t,async()=>tab(t)]);
pages.push(['历史订单',async()=>{await tab('cashier');await p.evaluate(()=>{UI.cashierTab='orders';render()})}]);
for(const tb of ['ledger','orders','recharges','photos','info'])pages.push(['客户:'+tb,async()=>{await p.evaluate(([id,tb])=>{closeAllSheets();UI.stack=[];go('customer',{id,tab:tb})},[cid,tb])}]);
for(const v of views)pages.push(['view:'+v,async()=>{await p.evaluate(v=>{closeAllSheets();UI.stack=[];go(v,{})},v)}]);
pages.push(['收银(购物车有项目)',async()=>{await tab('cashier');await p.evaluate(()=>{UI.cashierTab='new';render()});await p.locator('[data-act="addItem"]').first().click();await p.locator('[data-act="addItem"]').nth(1).click()}]);
pages.push(['账本(全部展开)',async()=>{await tab('ledger');await p.evaluate(()=>{document.querySelectorAll('details.fold').forEach(d=>d.open=true)})}]);
for(const k of ['week','month','year'])pages.push(['账本:'+k,async()=>{await tab('ledger');await p.click('[data-act="ledRange"][data-v="'+k+'"]')}]);
// ---------- 遮挡 + 禁用词 + AI ----------
let allText='',hairText='';const occl=[];
for(const [name,open] of pages){await open();await p.waitForTimeout(200);
  const txt=await p.locator('#app').innerText();allText+='\n'+txt;if(name!=='view:aiPreview')hairText+='\n'+txt;
  if(name.startsWith('tab:')&&name!=='tab:mine')ok(name+' 没有 AI 入口',!/AI/.test(txt),(txt.match(/.{10}AI.{10}/)||[''])[0]);
  await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await p.waitForTimeout(150);
  const r=await p.evaluate(()=>{const main=document.querySelector('.main');if(!main)return {err:'no main'};
    const obs=[];const nav=document.querySelector('.nav');if(nav){const nr=nav.getBoundingClientRect();if(nr.top>innerHeight/2&&nr.width>innerWidth/2)obs.push(['导航栏',nr.top])}
    const bub=document.querySelector('.nav .bub');if(bub){const b=bub.getBoundingClientRect();if(b.top>innerHeight/2)obs.push(['收银按钮',b.top])}
    const cb=document.querySelector('.cartbar');if(cb){const c=cb.getBoundingClientRect();if(c.height>0&&c.top>innerHeight/3)obs.push(['结账栏',c.top])}
    if(!obs.length)return {skip:true};const lim=Math.min(...obs.map(o=>o[1]));
    let maxB=-1,last='';const walk=e=>{if(e.closest('details:not([open])')&&!e.closest('summary'))return;const st=getComputedStyle(e);if(st.display==='none'||st.visibility==='hidden'||st.position==='fixed')return;
      const kids=[...e.children];const rr=e.getBoundingClientRect();if(rr.width<=0||rr.height<=0){kids.forEach(walk);return}
      const vk=kids.filter(c=>{const s=getComputedStyle(c);const q=c.getBoundingClientRect();return s.display!=='none'&&q.width>0&&q.height>0});
      if(!vk.length){if(rr.bottom>maxB){maxB=rr.bottom;last=(e.innerText||e.getAttribute('aria-label')||e.tagName).trim().slice(0,30)}}else vk.forEach(walk)};
    [...main.children].forEach(walk);return {ok:maxB<=lim-0.5,maxB:Math.round(maxB),lim:Math.round(lim),by:obs.find(o=>o[1]===lim)[0],last}});
  if(!r.skip){if(!r.ok)occl.push(name+'：「'+r.last+'」底 '+r.maxB+' > '+r.by+' 顶 '+r.lim)}
}
ok('所有页面滚到底，最后一行都不被导航栏/收银按钮/结账栏挡住（'+pages.length+' 个页面）',occl.length===0,occl.join('；'));
ok('界面没有 座位/工位/床位',!/座位|工位|床位/.test(allText),(allText.match(/.{8}(座位|工位|床位).{8}/)||[''])[0]);
ok('界面没有「未配置」字样（改为敬请期待）',!/未配置/.test(allText));
ok('界面没有写死「发型」字样（AI 预览的类型名除外）',!/发型(?!师)/.test(hairText),(hairText.match(/.{8}发型(?!师).{8}/)||[''])[0]);
// AI 只在「我的」
await tab('mine');const mine=await p.locator('#app').innerText();ok('「我的」页有 AI 效果预览且标「敬请期待」',/AI 效果预览/.test(mine)&&/敬请期待/.test(mine));
await p.click('[data-act="aiPreview"],[data-view="aiPreview"]').catch(async()=>{await p.evaluate(()=>go('aiPreview',{}))});await p.waitForTimeout(250);
const ai=await p.evaluate(()=>({t:document.querySelector('#app').innerText,btn:[...document.querySelectorAll('.main button')].filter(b=>/生成/.test(b.textContent)).map(b=>b.disabled),imgs:document.querySelectorAll('.main img').length}));
ok('AI 预览页：显示敬请期待、生成按钮不可点、没有假效果图',/敬请期待/.test(ai.t)&&ai.btn.length>0&&ai.btn.every(Boolean)&&ai.imgs===0,JSON.stringify({btn:ai.btn,imgs:ai.imgs}));
await p.screenshot({path:SHOT+'/'+TAG+'_aipreview.png'});
const aiActs=await p.evaluate(()=>{const n=[];for(const t of ['home','customers','cashier','ledger']){UI.stack=[];setTab(t);n.push(...[...document.querySelectorAll('[data-act]')].map(e=>e.dataset.act).filter(a=>/^ai|design/i.test(a)))}return n});
ok('其它页面没有 AI 相关按钮',aiActs.length===0,aiActs.join(','));
// 无每小时图
await tab('ledger');await p.click('[data-act="ledRange"][data-v="today"]');await p.waitForTimeout(200);
const ch=await p.evaluate(()=>{const s=document.querySelector('svg.chart');const xt=[...document.querySelectorAll('svg.chart .xtick')].map(t=>t.textContent);return {n:s?s.querySelectorAll('rect').length:0,xt,txt:document.querySelector('.main').innerText}});
ok('「今天」图表是近 7 天走势，不是每小时',ch.xt.length>0&&ch.xt.length<=7&&!ch.xt.some(x=>/时|:|点/.test(x))&&!/每小时|小时/.test(ch.txt),JSON.stringify(ch.xt));
ok('源码里没有每小时分桶',!/每小时|hourly|getHours\(\)\s*[<>]=?\s*\d/.test(await p.evaluate(()=>[...document.scripts].map(s=>s.textContent).join('').match(/function chartBuckets[\s\S]{0,800}/)[0])));
// ---------- 三件事点击步数（真实点击计数）----------
let clicks=0;const C=async sel=>{await p.locator(sel).first().click();clicks++;await p.waitForTimeout(200)};
await tab('home');const o0=await p.evaluate(()=>all('orders').length);clicks=0;
await C('[data-act="quickOrder"]');await C('[data-act="addItem"]');await C('[data-act="checkout"]');await C('.mask [data-act="confirmPay"]');
const o1=await p.evaluate(()=>all('orders').length);const stepOrder=clicks;ok('开单（散客现金）'+stepOrder+' 步完成并生成订单',o1===o0+1&&stepOrder<=4,'步数='+stepOrder);
await tab('home');const r0=await p.evaluate(()=>all('recharges').length);clicks=0;
await C('[data-act="quickRecharge"]');await C('.mask [data-act="pcPick"]');await C('.mask [data-act="pickPlan"][data-id]:not([data-id=""])');
const needPay=await p.evaluate(()=>{const m=[...document.querySelectorAll('.mask')].pop();return !m.querySelector('.payw .on,[data-act="payM"].on')});if(needPay&&await p.locator('.mask [data-act="payM"]').count())await C('.mask [data-act="payM"]');
await C('.mask [data-act="doRecharge"]');const r1=await p.evaluate(()=>all('recharges').length);const stepRc=clicks;ok('会员充值 '+stepRc+' 步完成并有充值记录（不含搜索打字）',r1===r0+1&&stepRc<=5,'步数='+stepRc);
await tab('home');const homeRec=await p.locator('[data-stat="home.received"]').first().isVisible();const bb=await p.locator('[data-stat="home.received"]').first().boundingBox();
ok('看今天赚多少：0 步，打开工作台首屏就能看到「今日营业额」',homeRec&&bb.y+bb.height<=H-60,JSON.stringify(bb));
clicks=0;await C('.bizcard');const toLedger=await p.evaluate(()=>UI.tab==='ledger'&&!!document.querySelector('[data-stat="received"]'));ok('点营业额卡 1 步进账本明细',toLedger);
const steps={开单:stepOrder,充值:stepRc,看今天赚多少:0,看明细:1};
ok('控制台无报错',errs.length===0,errs.slice(0,5).join(' | '));
await ctx.close();const f=res.filter(r=>!r.pass);
fs.writeFileSync(__dirname+'/result_'+TAG+'.json',JSON.stringify({steps,pages:pages.length,total:res.length,failed:f,res},null,1));
console.log('['+TAG+'] '+(res.length-f.length)+'/'+res.length+' 通过；步数 '+JSON.stringify(steps)+'；用时 '+Math.round((Date.now()-t0)/1000)+'s');process.exit(f.length?1:0)})().catch(e=>{console.error('['+TAG+'] 异常',e.message.split('\n').slice(0,6).join('\n'));process.exit(2)});
