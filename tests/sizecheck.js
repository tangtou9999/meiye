// 尺寸巡检：每个页面检查 可见按钮高度≥44px、图标(svg)≤48px（插图 .illus 除外）、页面不横向溢出
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');const os=require('os');
(async()=>{const W=+(process.argv[2]||360),H=+(process.argv[3]||640);
const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'sz-')),{executablePath:'/usr/bin/google-chrome',args:['--no-sandbox'],viewport:{width:W,height:H},timezoneId:'Asia/Saigon'});
const p=ctx.pages()[0];const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+(process.env.MEIYE_HTML||'/workspace/meiye-app/meiye.html')+'');await p.waitForFunction('window.__ready===true');
const check=async name=>{await p.waitForTimeout(250);return p.evaluate(name=>{const bad=[];const vis=e=>{const s=getComputedStyle(e);const r=e.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0};
  document.querySelectorAll('button,.btn,[data-act],label.toggle,select.inp,input.inp').forEach(e=>{if(!vis(e)||e.closest('#printArea')||e.classList.contains('qm'))return;const h=e.getBoundingClientRect().height;if(h<43.5)bad.push(name+' 按钮太矮 '+Math.round(h)+'px：'+((e.textContent||e.getAttribute('aria-label')||e.dataset.act||e.tagName).trim().slice(0,12)))});
  document.querySelectorAll('svg').forEach(e=>{if(e.classList.contains('illus')||!vis(e))return;const r=e.getBoundingClientRect();if(r.width>48||r.height>48)bad.push(name+' 图标过大 '+Math.round(r.width)+'×'+Math.round(r.height))});
  if(document.documentElement.scrollWidth>innerWidth+1)bad.push(name+' 页面横向溢出');
  document.querySelectorAll('.nav button, .disclaimer, .stat .s').forEach(e=>{if(vis(e)&&parseFloat(getComputedStyle(e).fontSize)<13)bad.push(name+' 字太小 '+getComputedStyle(e).fontSize)});
  return bad},name)};
let bad=[];
await p.click('[data-act="pickMode"][data-mode="store"]');await p.waitForTimeout(200);
const views=await p.evaluate(()=>Object.keys(VIEWS).filter(v=>!['modeSelect'].includes(v)));
for(const t of ['home','customers','cashier','ledger','mine']){await p.evaluate(t=>setTab(t),t);bad.push(...await check('tab:'+t))}
await p.evaluate(()=>setTab('cashier'));await p.evaluate(()=>{UI.cashierTab='orders';render()});bad.push(...await check('订单列表'));
const cid=await p.evaluate(()=>all('customers')[0].id);
for(const tb of ['ledger','orders','recharges','photos','info']){await p.evaluate(([id,tb])=>{UI.stack=[];go('customer',{id,tab:tb})},[cid,tb]).catch(()=>{});bad.push(...await check('客户详情:'+tb))}
for(const v of views){try{await p.evaluate(v=>{UI.stack=[];go(v,{})},v);bad.push(...await check('view:'+v))}catch(e){}}
await p.evaluate(()=>{UI.stack=[];UI.cashierTab='new';UI.cart=newCart();UI.cart.customerId=all('customers')[0].id;setTab('cashier')});await p.locator('[data-act="addItem"]').first().click();await p.click('[data-act="checkout"]');bad.push(...await check('结账弹层'));
await p.click('.mask [data-act="payCombo"]');bad.push(...await check('组合支付'));
bad=[...new Set(bad)];console.log('[size '+W+'] '+(bad.length?'问题 '+bad.length+'：\n  '+bad.join('\n  '):'通过')+(errs.length?' 错误:'+errs.join('|'):''));await ctx.close();process.exit(bad.length?1:0)})().catch(e=>{console.error(e.message);process.exit(2)});
