// 完整流程自测：node e2e.js <file|http> <宽> <高> [ai]
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');const os=require('os');
const [,,ORIGIN='file',W='390',H='844',AIFLAG='']=process.argv;const VW=+W,VH=+H;
const HTML=process.env.MEIYE_HTML||'/workspace/meiye-app/meiye.html';
const URL=ORIGIN==='file'?'file://'+HTML:'http://localhost:8765/'+HTML.split('/').pop();
const SHOT='/workspace/meiye-app/screenshots-v1.0.2';fs.mkdirSync(SHOT,{recursive:true});
const TAG=ORIGIN+'_'+VW+'x'+VH;const PROFILE=fs.mkdtempSync(path.join(os.tmpdir(),'meiye-'));const DL=fs.mkdtempSync(path.join(os.tmpdir(),'dl-'));
const results=[];const issues=[];const consoleErrs=[];
function ok(name,cond,detail){results.push({name,pass:!!cond,detail:detail||''});if(!cond)console.log('  ✗ '+name+' '+(detail||''));}
function eq(name,a,b){ok(name,JSON.stringify(a)===JSON.stringify(b),'实际='+JSON.stringify(a)+' 期望='+JSON.stringify(b))}
const yuan=c=>{const s=c<0?'-':'';c=Math.abs(c);const y=Math.floor(c/100),f=c%100;return s+'¥'+y+(f?'.'+String(f).padStart(2,'0'):'')};
let ctx,p;
async function launch(){ctx=await chromium.launchPersistentContext(PROFILE,{executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files'],viewport:{width:VW,height:VH},timezoneId:'Asia/Saigon',locale:'zh-CN',acceptDownloads:true,deviceScaleFactor:VW<900?2:1,isMobile:false,hasTouch:VW<900});
  p=ctx.pages()[0]||await ctx.newPage();p.on('console',m=>{if(m.type()==='error')consoleErrs.push(m.text())});p.on('pageerror',e=>consoleErrs.push('pageerror: '+e.message));p.on('dialog',d=>d.dismiss());
  await p.goto(URL);await p.waitForFunction('window.__ready===true',null,{timeout:15000});}
const top=()=>p.locator('.mask').last();
async function act(a,extra,inSheet){const sel='[data-act="'+a+'"]'+(extra||'');const loc=inSheet?top().locator(sel).first():p.locator(sel).first();await loc.click();await p.waitForTimeout(120)}
async function tab(t){await act('tab','[data-tab="'+t+'"]')}
async function closeAll(){await p.evaluate(()=>closeAllSheets())}
async function stat(k){return (await p.locator('[data-stat="'+k+'"]').first().textContent()).trim()}
async function layoutCheck(name){const r=await p.evaluate((nominalW)=>{const de=document.documentElement,body=document.body;const sw=Math.max(de.scrollWidth,body.scrollWidth);const cw=de.clientWidth;
    const out={pageOverflow:sw>cw+1||sw>nominalW+1,sw,cw,iw:innerWidth,nominalW,bad:[]};
    const sb=document.querySelector('.mask:last-child .sb');if(sb&&sb.scrollWidth>sb.clientWidth+1)out.bad.push('弹层横向溢出 '+sb.scrollWidth+'>'+sb.clientWidth);
    document.querySelectorAll('.btn,.chip,.quick button,.nav button,.kv span,.t').forEach(e=>{const r=e.getBoundingClientRect();if(r.width>0&&r.right>nominalW+1&&!e.closest('.tabs,.scrollx'))out.bad.push((e.textContent||'').trim().slice(0,12)+' 超出右边界')});
    document.querySelectorAll('svg').forEach(e=>{if(e.classList.contains('illus')||e.closest('.illus'))return;const r=e.getBoundingClientRect();if(r.width>48||r.height>48)out.bad.push('图标过大 '+Math.round(r.width)+'×'+Math.round(r.height)+' 在 '+((e.closest('[data-act],.item,.card')||{}).className||'?'))});
    document.querySelectorAll('button,.btn,[data-act],label.toggle,select.inp,input.inp').forEach(e=>{const st=getComputedStyle(e);if(st.display==='none'||st.visibility==='hidden')return;const r=e.getBoundingClientRect();if(r.width===0||r.height===0)return;if(e.closest('#printArea'))return;if(r.height<43.5)out.bad.push('按钮太矮 '+Math.round(r.height)+'px：'+((e.textContent||e.getAttribute('aria-label')||e.dataset.act||e.tagName).trim().slice(0,10)))});
    return out},VW);
  if(r.pageOverflow)issues.push(name+'：页面横向溢出 '+r.sw+'>'+r.nominalW+'（clientWidth='+r.cw+', innerWidth='+r.iw+'）');[...new Set(r.bad)].slice(0,8).forEach(b=>issues.push(name+'：'+b));}
async function shot(name){await p.waitForTimeout(350);await layoutCheck(name);await p.screenshot({path:SHOT+'/'+TAG+'_'+name+'.png'})}
async function snapshot(){return p.evaluate(async()=>{const f=dayStart(now());const s=stats(f,f+86400000);delete s.staff;return {customers:all('customers').length,orders:all('orders').length,ledger:all('ledger').length,recharges:all('recharges').length,cards:all('countCards').length,photos:(await idbAll('photos')).length,stats:s,store:S().storeName,dbmode:DB.mode}})}
async function pickCust(q){await top().locator('#pcQ').fill(q);await p.waitForTimeout(150);await top().locator('[data-act="pcPick"]').first().click();await p.waitForTimeout(200)}
async function pay(method){await top().locator('[data-act="payPick"][data-m="'+method+'"]').click()}
async function combo(map){await top().locator('[data-act="payCombo"]').click();for(const k in map)await top().locator('input[data-pm="'+k+'"]').fill(map[k]);}
async function confirmYes(){await top().locator('[data-act="cfmYes"]').click();await p.waitForTimeout(250)}
async function customerId(name){return p.evaluate(n=>all('customers').find(c=>c.name===n).id,name)}
async function openCustomer(name){await tab('customers');await p.fill('#custQ',name);await p.waitForTimeout(150);await act('openCustomer');}
async function invariants(){return p.evaluate(()=>{const errs=[];all('customers').forEach(c=>{const ls=all('ledger').filter(l=>l.customerId===c.id);const lp=ls.reduce((s,l)=>s+l.principalDelta,0),lg=ls.reduce((s,l)=>s+l.giftDelta,0);const b=balanceOf(c.id);
    if(lp!==(c.principal||0))errs.push(c.name+' 流水本金合计'+lp+'≠余额'+c.principal);if(lg!==(c.gift||0))errs.push(c.name+' 流水赠送合计'+lg+'≠'+c.gift);if(b.principal!==(c.principal||0)||b.gift!==(c.gift||0))errs.push(c.name+' 批次合计≠余额');if(c.principal<0||c.gift<0)errs.push(c.name+' 负余额')});
  all('countCards').forEach(k=>{const ls=all('ledger').filter(l=>l.cardId===k.id);const n=ls.reduce((s,l)=>s+l.countDelta,0);if(n!==k.remainingPaid+k.remainingGift)errs.push(k.name+' 流水次数'+n+'≠剩余'+(k.remainingPaid+k.remainingGift));const cv=ls.reduce((s,l)=>s+(l.consumeValue||0),0);if(k.status==='active'&&cv!==k.consumedValue)errs.push(k.name+' 流水消耗≠卡上消耗')});
  all('orders').forEach(o=>{const s=o.originalTotal-o.memberDiscount-o.cardDeduct-o.manual;if(s!==o.payable)errs.push(o.no+' 金额拆分不平');if(o.payments.reduce((a,x)=>a+x.amount,0)!==o.payable)errs.push(o.no+' 收款≠应收')});
  [...all('customers'),...all('orders'),...all('recharges'),...all('ledger')].forEach(r=>{for(const k of ['principal','gift','payable','amount','principalDelta','giftDelta','consumeValue','price']){if(r[k]!=null&&!Number.isInteger(r[k]))errs.push('非整数分 '+k)}});
  return errs})}
(async()=>{
const t0=Date.now();
await launch();
console.log('['+TAG+'] start');
// 0. 选择模式 + 演示首页
await shot('00_mode');{const t=await p.locator('#app').innerText();ok('隐私说明：不再写「不会上传到任何服务器」',!t.includes('不会上传到任何服务器')&&t.includes('只有使用 AI 功能时'),t.slice(-80))}
await act('pickMode','[data-mode="store"]');await shot('01_home_demo');
ok('IndexedDB 可用（非内存模式）',(await p.evaluate(()=>DB.mode))==='idb');
// 1. 清除演示数据
await tab('mine');await act('go','[data-view="dataMgr"]');await shot('02_data');await act('clearDemo');await confirmYes();
await p.waitForFunction(()=>all('customers').length+all('orders').length+all('ledger').length===0,null,{timeout:15000}).catch(()=>{});ok('演示数据已清除（含单号计数器）',(await p.evaluate(()=>all('customers').length+all('orders').length+all('ledger').length+all('meta').filter(m=>/^no_/.test(m.id)).length))===0);
await p.fill('#ssName','测试理发店');await act('saveStore');eq('门店名称已保存',await p.evaluate(()=>S().storeName),'测试理发店');
// 员工
await tab('mine');await act('go','[data-view="staff"]');await act('editStaff');await top().locator('#sfN').fill('阿芳');await top().locator('#sfV').fill('10');await act('saveStaff',null,true);
ok('新增员工',(await p.evaluate(()=>all('staff').filter(s=>s.name==='阿芳').length))===1);
// 计次套餐 100元3次送1次（除不尽）
await tab('mine');await act('go','[data-view="packages"]');await p.locator('button[data-act="editPkg"]').click();await p.waitForTimeout(150);
await top().locator('#pkN').fill('测试3次卡');await top().locator('#pkS').selectOption({label:'男士洗剪吹'});await top().locator('#pkP').fill('100');await top().locator('#pkT').fill('3');await top().locator('#pkG').fill('1');await top().locator('#pkV').fill('0');await act('savePkg',null,true);
const pkgId=await p.evaluate(()=>all('packages').find(x=>x.name==='测试3次卡').id);ok('新增套餐',!!pkgId);await shot('03a_packages');
await tab('mine');await act('go','[data-view="memberRules"]');await shot('03b_memberRules');
// 2. 新增客户
await tab('home');await act('newCustomer');await top().locator('#cfName').fill('测试王');await top().locator('#cfPhone').fill('13900001111');await top().locator('label.toggle:has(#cfConsent)').click();await act('saveCustomer',null,true);
const cid=await customerId('测试王');ok('新增客户',!!cid);
// 后4位查找
await tab('home');await p.fill('#homeQ','1111');await p.waitForTimeout(150);ok('后4位查到客户',(await p.locator('#homeRes [data-act="openCustomer"]').count())===1);
await p.fill('#homeQ','');
// 3. 开卡充值 充300送30 微信
await openCustomer('测试王');await act('custRecharge');await act('pickPlan','[data-id="rp1"]',true);await pay('wechat');await act('doRecharge',null,true);
eq('充值后余额显示',await stat('rc.after'),'¥330');await shot('03_recharge_ok');await closeAll();
let c=await p.evaluate(id=>D.customers[id],cid);eq('充值本金(分)',c.principal,30000);eq('赠送(分)',c.gift,3000);ok('首充自动成为会员',c.isMember===true);
// 4. 买次卡 支付宝
await act('custPackage');await top().locator('label.item',{hasText:'测试3次卡'}).locator('input').check();await pay('alipay');await act('doPackage',null,true);
const card=await p.evaluate(id=>all('countCards').find(k=>k.customerId===id),cid);eq('次卡付费/赠送次数',[card.remainingPaid,card.remainingGift],[3,1]);
await shot('04_customer');
{const r=await p.evaluate(()=>{const t=document.querySelector('.tabs.grid3');const bs=[...t.querySelectorAll('button')];return {n:bs.length,over:t.scrollWidth>t.clientWidth+1,out:bs.filter(b=>{const r=b.getBoundingClientRect();return r.left<0||r.right>window.innerWidth}).length,rows:new Set(bs.map(b=>Math.round(b.getBoundingClientRect().top))).size}});ok('客户详情 6 个标签全部可见、不用横滑',r.n===6&&!r.over&&r.out===0&&r.rows<=2,JSON.stringify(r))}
// 5. 价格规则 + 组合支付：女士洗剪吹(会员价45) + 纹理烫(388 会员8.8折=341.44) + 洗头(无优惠25)，手动优惠10.44
await act('custOrder');for(const s of ['s2','s6','s5'])await act('addItem','[data-id="'+s+'"]');
await p.fill('#cartManual','10.44');await p.waitForTimeout(100);eq('购物车应收',await stat('cart.payable'),'应收 ¥401');await shot('05_cashier');
{const r=await p.evaluate(()=>{const t=document.querySelector('.tabs.wrap');return {over:t.scrollWidth>t.clientWidth+1,out:[...t.querySelectorAll('button')].filter(b=>b.getBoundingClientRect().right>window.innerWidth).length}});ok('收银分类标签换行、不超出屏幕',!r.over&&r.out===0,JSON.stringify(r))}
if(VW>=900){const r=await p.evaluate(()=>{const m=document.querySelector('main').getBoundingClientRect();const kids=[...document.querySelector('.cartbar').children].map(e=>e.getBoundingClientRect());return {ml:Math.round(m.left),mr:Math.round(m.right),l:Math.round(Math.min(...kids.map(k=>k.left))),r:Math.round(Math.max(...kids.map(k=>k.right)))}});ok('电脑宽度：底部结账条与内容对齐',Math.abs(r.l-r.ml)<=40&&Math.abs(r.r-r.mr)<=40,JSON.stringify(r))}
await act('checkout');const sum=await top().locator('.card').first().innerText();
ok('小票分行：会员价优惠 -¥13',/会员价优惠\s*-¥13\b/.test(sum),sum.replace(/\n/g,' | '));ok('小票分行：会员折扣优惠 -¥46.56',/会员折扣优惠\s*-¥46\.56/.test(sum));ok('小票分行：手动优惠 -¥10.44',/手动优惠\s*-¥10\.44/.test(sum));ok('原价合计 471',/原价合计\s*¥471/.test(sum));
ok('纹理烫显示 8.8折 341.44',/会员8\.8折 ¥341\.44/.test(sum));ok('洗头按原价25',/洗头 ×1\s*原价 ¥25/.test(sum));
eq('余额不够时默认不选余额',await top().locator('.pay button.on').getAttribute('data-m'),'cash');
ok('余额不够提示「余额不够（剩 ¥330），请用组合支付」',(await top().locator('#balHint').innerText()).includes('余额不够（剩 ¥330），请用组合支付'));await shot('06a_checkout_balance_short');
await top().locator('#balHint').click();await p.waitForTimeout(150);eq('点提示进入组合支付并预填余额',await top().locator('input[data-pm="balance"]').inputValue(),'330');ok('预填后显示还差 ¥71',(await top().locator('[data-combo-left]').innerText()).includes('¥71'));
await top().locator('input[data-pm="balance"]').fill('');await top().locator('input[data-pm="wechat"]').fill('402');await p.waitForTimeout(100);ok('非现金多填 → 「多填了 ¥1」',(await top().locator('[data-combo-left]').innerText()).includes('多填了 ¥1'));await shot('06b_combo_overpay');
{const n0=await p.evaluate(()=>all('orders').length);await top().locator('[data-act="confirmPay"]').click();await p.waitForTimeout(250);eq('多填了时不能确认收款',await p.evaluate(()=>all('orders').length),n0)}
await top().locator('input[data-pm="wechat"]').fill('');
await combo({balance:'200',cash:'100',wechat:'100'});const left=await top().locator('[data-combo-left]').innerText();ok('组合支付提示还差1元',left.includes('¥1'),left);
await top().locator('input[data-pm="wechat"]').fill('101');await shot('06_checkout_combo');await act('confirmPay',null,true);
await shot('07_receipt');await closeAll();
let o1=await p.evaluate(()=>all('orders').sort((a,b)=>b.time-a.time)[0]);
eq('订单应收(分)',o1.payable,40100);eq('订单拆分',[o1.originalTotal,o1.memberDiscount,o1.manual],[47100,5956,1044]);eq('组合支付明细',o1.payments.map(x=>x.method+':'+x.amount).sort(),['balance:20000','cash:10000','wechat:10100']);
c=await p.evaluate(id=>D.customers[id],cid);eq('余额扣本金(先本金)',[c.principal,c.gift],[10000,3000]);
// 价格不叠加：会员价项目即使有全场折扣也只用会员价
const noStack=await p.evaluate(()=>{const d={id:'tmpd',name:'t',type:'all',target:'',rate:500,enabled:true};D.discounts.tmpd=d;const a=priceLine(D.services.s2,1,true),b=priceLine(D.services.s5,1,true);delete D.discounts.tmpd;return [a.mode,a.lineFinal,b.mode,b.lineFinal]});
eq('会员价和折扣不叠加',noStack,['member',4500,'original',2500]);
// 6. 计次核销 ×2（首页入口）
await tab('home');await act('quickRedeem');await pickCust('测试王');await top().locator('#rdQty').fill('2');await act('doRedeem',null,true);await shot('08_redeem');await closeAll();
await tab('home');await act('quickRedeem');await pickCust('测试王');await top().locator('#rdQty').fill('2');await act('doRedeem',null,true);await closeAll();
let k=await p.evaluate(id=>D.countCards[id],card.id);eq('核销4次后：剩余/消耗',[k.remainingPaid,k.remainingGift,k.consumedValue],[0,0,10000]);
let reds=await p.evaluate(()=>all('ledger').filter(l=>l.type==='redeem').sort((a,b)=>a.time-b.time).map(l=>l.consumeValue));eq('核销消耗折算 3333×2 + 补齐3334(含1次赠送0元)',reds,[6666,3334]);
const rdOrders=await p.evaluate(()=>all('orders').filter(o=>o.lines.some(l=>l.cardId)).sort((a,b)=>a.time-b.time).map(o=>({no:o.no,payable:o.payable})));eq('核销单金额为0',rdOrders.map(x=>x.payable),[0,0]);
// 撤销第2次核销，再核销
await tab('cashier');await act('cashTab','[data-t="orders"]');await p.locator('[data-act="openOrder"][data-no="'+rdOrders[1].no+'"]').click();await act('revokeOrder',null,true);await confirmYes();await closeAll();
k=await p.evaluate(id=>D.countCards[id],card.id);eq('撤销核销后次数/消耗回退',[k.remainingPaid,k.remainingGift,k.consumedValue],[1,1,6666]);
await tab('home');await act('quickRedeem');await pickCust('测试王');await top().locator('#rdQty').fill('2');await act('doRedeem',null,true);await closeAll();
k=await p.evaluate(id=>D.countCards[id],card.id);eq('重新核销后消耗合计=售价',k.consumedValue,10000);
// 7. 部分退款 + 撤销整单
await tab('cashier');await act('cashTab','[data-t="orders"]');await p.locator('[data-act="openOrder"][data-no="'+o1.no+'"]').click();await act('refundOrder',null,true);
await top().locator('#rfM').selectOption('cash');await top().locator('#rfAmt').fill('50');await act('doRefund',null,true);await confirmYes();
o1=await p.evaluate(no=>all('orders').find(o=>o.no===no),o1.no);eq('部分退款后状态',[o1.status,o1.refunded],['partial',5000]);
await act('revokeOrder',null,true);await shot('09_revoke_confirm');await confirmYes();await shot('10_revoked');await closeAll();
o1=await p.evaluate(no=>all('orders').find(o=>o.no===no),o1.no);eq('撤销后状态与退款合计',[o1.status,o1.refunded],['revoked',40100]);
c=await p.evaluate(id=>D.customers[id],cid);eq('撤销后余额原路退回',[c.principal,c.gift],[30000,3000]);
// 8. 改为先扣赠送，再充500送100（现金），余额消费50
await tab('mine');await act('go','[data-view="memberRules"]');await act('setDeduct','[data-v="gift"]');
await openCustomer('测试王');await act('custRecharge');await act('pickPlan','[data-id="rp2"]',true);await pay('cash');await top().locator('#cashGiven').fill('600');await p.waitForTimeout(100);eq('现金单付：顾客给600 找零',await stat('pay.change'),'¥100');await act('doRecharge',null,true);eq('充值凭条显示找零',await stat('rc.change'),'¥100');await closeAll();
await act('custOrder');await act('addItem','[data-id="s4"]');await act('addItem','[data-id="s3"]');await p.fill('#cartManual','5');await act('checkout');eq('余额够时默认选会员余额',await top().locator('.pay button.on').getAttribute('data-m'),'balance');await act('confirmPay',null,true);await closeAll();
c=await p.evaluate(id=>D.customers[id],cid);eq('先扣赠送：余额',[c.principal,c.gift],[80000,8000]);
// 9. 充值退款（扣回已用赠送）
await openCustomer('测试王');await act('custTab','[data-tab="recharges"]');await p.locator('[data-act="rechargeDetail"]',{hasText:'充500送100'}).click();await act('refundRecharge',null,true);
eq('充500送100 实退=500−20',await stat('rr.refund'),'¥480');const rrText=await top().locator('.card').first().innerText();ok('退款框写明算式',rrText.includes('X − Y = 500 − 20'),rrText.replace(/\n/g,' '));await shot('11_recharge_refund');
await top().locator('#rrM').selectOption('cash');await act('doRefundRecharge',null,true);
await p.locator('[data-act="rechargeDetail"]',{hasText:'充300送30'}).click();await act('refundRecharge',null,true);eq('充300送30 实退=300−30',await stat('rr.refund'),'¥270');await top().locator('#rrM').selectOption('wechat');await act('doRefundRecharge',null,true);
c=await p.evaluate(id=>D.customers[id],cid);eq('两笔退完余额为0',[c.principal,c.gift],[0,0]);
const edge=await p.evaluate(()=>[rechargeRefundCalc({principalLeft:1000,gift:3000,giftLeft:0}).refund,rechargeRefundCalc({principalLeft:30000,gift:3000,giftLeft:3000}).refund]);eq('退款额不为负/未用赠送不扣',edge,[0,30000]);
await shot('12_customer_ledger');
// 10. 散客组合支付 + 支出
await tab('cashier');await act('cashTab','[data-t="new"]');await act('addItem','[data-id="s3"]');await act('checkout');await combo({cash:'',alipay:'30'});await p.waitForTimeout(100);ok('支付宝多填 → 多填了 ¥2',(await top().locator('[data-combo-left]').innerText()).includes('多填了 ¥2'));
await combo({cash:'30',alipay:'18'});await p.waitForTimeout(100);eq('现金多收算找零',await stat('combo.change'),'¥20');await shot('06c_combo_change');await act('confirmPay',null,true);eq('小票显示找零',await stat('rcpt.change'),'¥20');await closeAll();
{const g=await p.evaluate(()=>all('orders').sort((a,b)=>b.time-a.time)[0]);eq('找零不算收入：账上现金记 ¥10',g.payments.map(x=>x.method+':'+x.amount).sort(),['alipay:1800','cash:1000']);eq('订单记下顾客给的现金/找零',[g.cashGiven,g.change],[3000,2000])}
await tab('ledger');await act('addExpense');await top().locator('#exA').fill('50');await act('saveExpense',null,true);
// 11. 经营账本核对
const expect={received:2800,'m.cash':1000,'m.wechat':0,'m.alipay':1800,'m.balP':0,salesRefund:40100,giftPaid:5000,cardConsume:10000,serviceTotal:17800,avgTicket:1400,prepaidNet:15000,rechargeIn:80000,rechargeGift:13000,packageIn:10000,prepaidRefund:75000,cashIn:112900,cashOut:95100,expense:5000,netCash:12800,balPrincipal:0,balGift:0,cardRemainValue:0};
for(const kk in expect)eq('账本 '+kk,await stat(kk),yuan(expect[kk]));
eq('账本 客户数/订单数/新增会员',[await stat('customerCount'),await stat('orderCount'),await stat('newMembers')],['2','4','1']);
await p.evaluate(()=>window.scrollTo(0,0));await shot('13_ledger');await p.evaluate(()=>window.scrollTo(0,99999));await shot('14_ledger_bottom');
const ledgerReceived=await stat('received');
await tab('home');eq('首页「今日实收」= 账本「实收」',await stat('home.received'),ledgerReceived);eq('首页今日实收(分)',await stat('home.received'),yuan(2800));await shot('13a_home');eq('首页预收',await stat('home.prepaidNet'),yuan(15000));
const inv=await invariants();ok('一致性：流水合计=余额、批次合计=余额、次数、整数分',inv.length===0,inv.join('；'));
// 12. 查订单
await tab('cashier');await act('cashTab','[data-t="orders"]');eq('订单列表「合计实收」= 账本实收',await stat('orders.received'),ledgerReceived);await shot('15a_orders_total');
await p.locator('#ordQ').pressSequentially('测试王',{delay:30});await p.waitForTimeout(200);ok('边输入边筛选（不按回车）且光标保持',await p.evaluate(()=>document.activeElement.id==='ordQ'));
eq('按姓名查订单',await p.locator('#orderList [data-act="openOrder"]').count(),5);
await p.fill('#ordQ',o1.no);await p.waitForTimeout(150);eq('按单号查订单',await p.locator('#orderList [data-act="openOrder"]').count(),1);
await p.fill('#ordQ','');await p.waitForTimeout(150);await act('ordStatus','[data-v="revoked"]');eq('已撤销筛选',await p.locator('#orderList [data-act="openOrder"]').count(),2);eq('已撤销筛选：合计实收 ¥0',await stat('orders.received'),'¥0');eq('已撤销金额 ¥401',await stat('orders.revoked'),'¥401');await shot('15_orders');await act('ordStatus','[data-v="all"]');
// 13. 客户照片
await openCustomer('测试王');await act('custTab','[data-tab="photos"]');await p.waitForTimeout(200);await p.locator('input[data-change="addPhoto"]').setInputFiles('/workspace/meiye-app/tests/fixture.png');await p.waitForTimeout(400);await act('phAng','[data-v="front"]',true);await p.waitForTimeout(300);
eq('照片已保存',await p.locator('#photoBox .ph').count(),1);await shot('16_photos');
// 14. AI 未配置
await tab('home');await act('aiDesign');ok('显示「AI 未配置」',await p.locator('#aiNotConfigured').isVisible()&&(await p.locator('#aiState').innerText()).includes('未配置'));
await p.locator('input[data-change="aiPhoto"][data-a="front"]').first().setInputFiles('/workspace/meiye-app/tests/fixture.png');await p.waitForTimeout(400);
await act('aiPref','[data-k="length"][data-v="短发"]');await p.waitForTimeout(500);await p.reload();await p.waitForFunction('window.__ready===true');await tab('home');await act('aiDesign');ok('AI 设计草稿：刷新后照片和偏好还在',(await p.locator('img.pv').count())===1&&await p.evaluate(()=>AID.prefs.length==='短发'));await shot('17a_ai_draft_after_reload');
await act('aiAnalyze');ok('点分析弹出未配置说明',(await top().locator('h2').innerText())==='AI 未配置');await shot('17_ai_unconfigured');await closeAll();
ok('未配置时无任何 AI 结果',(await p.locator('#aiOut img').count())===0&&!(await p.locator('#aiOut').innerText()).includes('脸型'));
await p.evaluate(()=>window.scrollTo(0,0));await shot('18_ai_center');
// 15. 备份（完整/轻量）
const before=await snapshot();
await tab('mine');await act('go','[data-view="dataMgr"]');await act('backupFull');const fullSize=await stat('bk.size');
let [dl]=await Promise.all([p.waitForEvent('download'),act('doBackup',null,true)]);const fullPath=path.join(DL,'full.json');await dl.saveAs(fullPath);
const fullJ=JSON.parse(fs.readFileSync(fullPath,'utf8'));ok('备份不含本机密码和草稿',!('secure' in fullJ.data)&&!('drafts' in fullJ.data));ok('完整备份含照片 base64',fullJ.type==='full'&&fullJ.data.photos.length===1&&fullJ.data.photos[0].img.startsWith('data:image/jpeg;base64,'));ok('备份不含密钥',!('aiConfig' in fullJ.data));
ok('导出前显示大小 ≈ 实际大小',(()=>{const real=fs.statSync(fullPath).size;const m=/([\d.]+) (KB|MB|字节)/.exec(fullSize);if(!m)return false;const v=+m[1]*(m[2]==='MB'?1048576:m[2]==='KB'?1024:1);return Math.abs(v-real)/real<0.05})(),fullSize+' vs '+fs.statSync(fullPath).size);
await act('backupLight');await shot('19_backup_sheet');[dl]=await Promise.all([p.waitForEvent('download'),act('doBackup',null,true)]);const lightPath=path.join(DL,'light.json');await dl.saveAs(lightPath);
const lightJ=JSON.parse(fs.readFileSync(lightPath,'utf8'));ok('轻量备份不含照片',lightJ.type==='light'&&!('photos' in lightJ.data)&&!('designs' in lightJ.data));
ok('轻量备份更小',fs.statSync(lightPath).size<fs.statSync(fullPath).size);
// 坏文件检查
const badPath=path.join(DL,'bad.json');fs.writeFileSync(badPath,JSON.stringify({app:'x',data:{}}));await p.locator('#restoreInput').setInputFiles(badPath);await p.waitForTimeout(300);
ok('恢复前格式检查拦截坏文件',(await top().locator('h2').innerText()).includes('检查未通过'));await closeAll();
// 16. 清空 → 从轻量备份恢复 → 清空 → 从完整备份恢复
async function clearAllUI(){await tab('mine');await act('go','[data-view="dataMgr"]');await act('clearAllData');await top().locator('#cfmInput').fill('清空');await confirmYes();await p.waitForTimeout(300)}
async function restoreUI(file){await act('pickMode','[data-mode="store"]');await tab('mine');await act('go','[data-view="dataMgr"]');await p.locator('#restoreInput').setInputFiles(file);await p.waitForTimeout(400);await shot('20_restore_confirm');await act('doRestore',null,true);await p.waitForTimeout(500)}
await clearAllUI();ok('清空后回到选择模式且无客户',(await p.evaluate(()=>all('customers').length))===0&&await p.locator('[data-act="pickMode"]').first().isVisible());
await restoreUI(lightPath);let after=await snapshot();eq('轻量恢复：经营数据一致',{...after,photos:0},{...before,photos:0});eq('轻量恢复：照片不在备份里',after.photos,0);
await clearAllUI();await restoreUI(fullPath);after=await snapshot();eq('完整恢复：全部一致(含照片)',after,before);
// 17. 刷新 & 关闭重开
await p.reload();await p.waitForFunction('window.__ready===true');eq('刷新后数据仍在',await snapshot(),before);
await ctx.close();await launch();eq('关闭浏览器重开后数据仍在',await snapshot(),before);await shot('21_after_reopen');
const inv2=await invariants();ok('恢复后一致性',inv2.length===0,inv2.join('；'));
// 18. 个人模式
await tab('mine');await act('go','[data-view="modules"]');ok('切换密码默认关闭',!(await p.locator('#pinOn').isChecked()));
await p.locator('label.toggle:has(#pinOn)').click();await p.waitForTimeout(200);await top().locator('#cfmInput').fill('1234');await confirmYes();await top().locator('#cfmInput').fill('1234');await confirmYes();await p.waitForTimeout(200);
ok('开启切换密码（存摘要不存原文）',await p.evaluate(()=>{const l=D.secure.lock;return !!l&&l.hash&&!JSON.stringify(l).includes('"1234"')}));await shot('21a_pin_on');
ok('开启密码后备份里也没有 secure',await p.evaluate(async()=>{const b=await buildBackup(true,false);return !('secure' in b.data)&&!('drafts' in b.data)}));
await tab('mine');await act('switchMode');await confirmYes();ok('个人模式无门店数据入口',(await p.locator('[data-tab="customers"],[data-tab="ledger"]').count())===0);await shot('22_personal');
await p.reload();await p.waitForFunction('window.__ready===true');ok('刷新后仍在个人模式',(await p.locator('[data-tab="pdesign"]').count())===1);await shot('22a_personal_after_reload');
await act('tab','[data-tab="psettings"]');await act('switchMode');await shot('22b_pin_prompt');ok('切回门店要输密码，并说明忘记怎么办',(await top().innerText()).includes('忘记密码'));await top().locator('#cfmInput').fill('0000');await confirmYes();
ok('密码错误不能切回门店',await p.evaluate(()=>S().mode)==='personal');
await act('switchMode');await top().locator('#cfmInput').fill('1234');await confirmYes();await p.waitForTimeout(200);ok('密码正确切回门店',await p.evaluate(()=>S().mode)==='store');
await tab('mine');await act('go','[data-view="modules"]');await p.locator('label.toggle:has(#pinOn)').click();await p.waitForTimeout(200);await top().locator('#cfmInput').fill('1234');await confirmYes();await p.waitForTimeout(200);ok('输入密码后关闭切换密码',await p.evaluate(()=>!D.secure.lock));
// 19. AI 接口错误提示（可选）
let aiErrStart=consoleErrs.length;
if(AIFLAG){await tab('mine');await act('go','[data-view="aiSet"]');
  async function tryAI(base,expectText,label){await p.fill('#aiU',base);await p.fill('#aiK','test-key-not-real');await p.fill('#aiV','mock-vision');await p.fill('#aiI','mock-image');await act('aiTestBtn');await p.waitForFunction(()=>!document.querySelector('#aiTestRes').innerText.includes('正在连接'),null,{timeout:40000});const t=await p.locator('#aiTestRes').innerText();ok('AI '+label,t.includes(expectText),t.replace(/\n/g,' '));return t}
  await tryAI('http://127.0.0.1:8791/v1','不允许网页直接调用','跨域被拦→大白话');await shot('23_ai_cors');
  await tryAI('http://127.0.0.1:8792/k401/v1','密钥不对','401→密钥错误');await tryAI('http://127.0.0.1:8792/k404/v1','接口地址或模型名写错','404→地址/模型错');
  if(AIFLAG==='full')await tryAI('http://127.0.0.1:8792/slow/v1','超时','超时');
  await tryAI('http://127.0.0.1:8792/ok/v1','连接成功','成功');await act('aiSave');
  await tab('home');await act('aiDesign');ok('配置后显示已配置',(await p.locator('#aiState').innerText()).includes('已配置'));
  await p.locator('input[data-change="aiPhoto"][data-a="front"]').first().setInputFiles('/workspace/meiye-app/tests/fixture.png');await p.waitForTimeout(400);
  await act('aiAnalyze');await p.waitForSelector('[data-act="aiGen"]',{timeout:20000});ok('模拟接口：分析结果展示',(await p.locator('#aiOut').innerText()).includes('鹅蛋脸'));
  await act('aiGen','[data-i="0"]');await p.waitForSelector('[data-cmp]',{timeout:20000});ok('模拟接口：效果图+对比+模拟参考标注',(await p.locator('#aiOut').innerText()).includes('AI 模拟参考图'));
  await act('aiReport');await p.waitForSelector('.mask img[alt="形象报告"]',{timeout:20000});await shot('24_ai_report_mock');await closeAll();
  await tab('mine');await act('go','[data-view="aiSet"]');await act('aiClear');await confirmYes();ok('清除密钥后回到未配置',(await p.locator('#aiState').innerText()).includes('未配置'));}
const mainErrs=consoleErrs.slice(0,aiErrStart);const aiErrs=consoleErrs.slice(aiErrStart).filter(m=>!/CORS policy|Failed to load resource/.test(m));
ok('控制台无报错（主流程）',mainErrs.length===0,mainErrs.slice(0,5).join(' | '));ok('AI 测试只有预期的网络错误日志',aiErrs.length===0,aiErrs.join(' | '));
await ctx.close();
const fail=results.filter(r=>!r.pass);
fs.writeFileSync('/workspace/meiye-app/tests/result_'+TAG+'.json',JSON.stringify({tag:TAG,pass:fail.length===0,total:results.length,failed:fail,issues,consoleErrs,seconds:Math.round((Date.now()-t0)/1000),results},null,1));
console.log('['+TAG+'] '+(results.length-fail.length)+'/'+results.length+' 通过；布局问题 '+issues.length+(issues.length?'：\n  '+issues.slice(0,10).join('\n  '):'')+'；用时 '+Math.round((Date.now()-t0)/1000)+'s');
process.exit(fail.length||issues.length?1:0);
})().catch(async e=>{console.error('['+TAG+'] 脚本异常：',e.message.split('\n').slice(0,6).join('\n'));try{await p.screenshot({path:SHOT+'/'+TAG+'_ERROR.png'})}catch(x){}process.exit(2)});
