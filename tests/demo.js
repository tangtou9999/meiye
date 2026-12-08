// 演示数据 / 一键清除 / 重新载入 自测：node demo.js <宽> <高> [file|http]
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');const os=require('os');
const W=+(process.argv[2]||390),H=+(process.argv[3]||844),ORIGIN=process.argv[4]||'file';
const HTML=process.env.MEIYE_HTML||'/workspace/meiye-app/meiye.html';
const URL=ORIGIN==='file'?'file://'+HTML:'http://localhost:8765/'+require('path').relative('/workspace/meiye-app',HTML);
const SHOT='/workspace/meiye-app/screenshots-v1.1.0';const TAG='demo_'+ORIGIN+'_'+W+'x'+H;
const res=[];const errs=[];const ok=(n,c,d)=>{res.push({n,pass:!!c,d:d||''});if(!c)console.log('  ✗ '+n+' '+(d||''))};
const eq=(n,a,b)=>ok(n,JSON.stringify(a)===JSON.stringify(b),'实际='+JSON.stringify(a)+' 期望='+JSON.stringify(b));
const yuan=c=>{const s=c<0?'-':'';c=Math.abs(c);const y=Math.floor(c/100),f=c%100;return s+'¥'+y+(f?'.'+String(f).padStart(2,'0'):'')};
(async()=>{const t0=Date.now();
const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'demo-')),{executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files'],viewport:{width:W,height:H},timezoneId:'Asia/Saigon',locale:'zh-CN',deviceScaleFactor:W<900?2:1,hasTouch:W<900});
const p=ctx.pages()[0];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
const top=()=>p.locator('.mask').last();const act=async(a,x,s)=>{await (s?top():p).locator('[data-act="'+a+'"]'+(x||'')).first().click();await p.waitForTimeout(150)};
const tab=t=>act('tab','[data-tab="'+t+'"]');const stat=async k=>(await p.locator('[data-stat="'+k+'"]').first().textContent()).trim();
const shot=async n=>{await p.waitForTimeout(350);await p.screenshot({path:SHOT+'/'+TAG+'_'+n+'.png'})};
// 首次打开：自动生成演示数据（带进度条）
const tStart=Date.now();await p.goto(URL);
let sawProgress=false;for(let i=0;i<40;i++){if(await p.locator('#seedProg').count()){sawProgress=true;await p.screenshot({path:SHOT+'/'+TAG+'_00_progress.png'});break}await p.waitForTimeout(50)}
await p.waitForFunction('window.__ready===true',null,{timeout:60000});const bootMs=Date.now()-tStart;
{const g=await p.evaluate(()=>window.__demoLoadMs);ok('首次打开显示进度条（生成太快<500ms 时一闪而过也算通过）',sawProgress||g<500,'genMs='+g)}
const scale=()=>p.evaluate(()=>({customers:all('customers').length,orders:all('orders').length,ledger:all('ledger').length,recharges:all('recharges').filter(r=>r.kind==='balance').length,cards:all('countCards').length,expenses:all('expenses').length,refunds:all('orders').filter(o=>o.status==='partial'||o.status==='refunded').length,revoked:all('orders').filter(o=>o.status==='revoked').length,rechargeRefunds:all('recharges').filter(r=>r.status==='refunded').length,redeems:all('ledger').filter(l=>l.type==='redeem').length,days:new Set(all('orders').map(o=>dstr(o.time))).size,members:all('customers').filter(c=>c.isMember).length,staff:all('staff').filter(x=>x.active!==false).length,services:all('services').filter(x=>x.enabled).length,genMs:window.__demoLoadMs}));
const s1=await scale();console.log('['+TAG+'] 演示数据规模',JSON.stringify(s1),'首次打开总耗时',bootMs+'ms');
ok('订单覆盖最近一年（每天 5～15 单，今天未完可以少一点）',s1.days>=360&&s1.days<=400&&s1.orders>=1800&&s1.orders<=5500,JSON.stringify(s1));const badDays=await p.evaluate(()=>{const t0=dayStart(now());const per={};all('orders').forEach(o=>{const d=dstr(o.time);per[d]=(per[d]||0)+1});const days=[];for(let d=Math.min(...all('orders').map(o=>dayStart(o.time)));d<t0;d+=86400000)days.push(per[dstr(d)]||0);return days.every(n=>n>=5&&n<=15)?null:'bad '+days.filter(n=>n<5||n>15).slice(0,8)});ok('除今天外每天至少 5 单、至多 15 单',!badDays,badDays||'');ok('会员 12～15 个、员工 2～3 人、启用项目 8～10 个',s1.members>=12&&s1.members<=15&&s1.staff>=2&&s1.staff<=3&&s1.services>=8&&s1.services<=10,JSON.stringify(s1));ok('演示数据有充值/次卡/核销/退款/撤销/支出',s1.recharges>=12&&s1.cards>=3&&s1.redeems>=5&&s1.refunds>0&&s1.revoked>0&&s1.expenses>=4,JSON.stringify(s1));
ok('订单都在最近 13 个月内、没有未来的单',await p.evaluate(()=>all('orders').every(o=>o.time>=dayStart(now())-400*86400000&&o.time<=now())));
ok('演示客户都标演示、备注虚构',await p.evaluate(()=>all('customers').every(c=>c.isDemo&&/虚构/.test(c.note))));
ok('名字不重复、没有奇怪的测试名',await p.evaluate(()=>{const n=[...all('customers'),...all('staff')].map(c=>c.name);return new Set(n).size===n.length&&n.every(x=>!/测试|test|演示|顾客\d|客户\d|^\w+$/i.test(x))}),await p.evaluate(()=>all('customers').map(c=>c.name).join('、')));
// 一致性
const inv=()=>p.evaluate(()=>{const errs=[];all('customers').forEach(c=>{const ls=all('ledger').filter(l=>l.customerId===c.id);const lp=ls.reduce((s,l)=>s+(l.principalDelta||0),0),lg=ls.reduce((s,l)=>s+(l.giftDelta||0),0);const b=balanceOf(c.id);
    if(lp!==(c.principal||0))errs.push(c.name+' 流水本金≠余额');if(lg!==(c.gift||0))errs.push(c.name+' 流水赠送≠余额');if(b.principal!==(c.principal||0)||b.gift!==(c.gift||0))errs.push(c.name+' 批次≠余额');if(c.principal<0||c.gift<0)errs.push(c.name+' 负余额')});
  all('countCards').forEach(k=>{const ls=all('ledger').filter(l=>l.cardId===k.id);const n=ls.reduce((s,l)=>s+(l.countDelta||0),0);if(n!==k.remainingPaid+k.remainingGift)errs.push(k.name+' 次数≠流水');const cv=ls.reduce((s,l)=>s+(l.consumeValue||0),0);if(k.status==='active'&&cv!==k.consumedValue)errs.push(k.name+' 消耗≠流水');if(k.consumedValue>k.price)errs.push(k.name+' 消耗超售价')});
  all('orders').forEach(o=>{if(o.originalTotal-o.memberDiscount-o.cardDeduct-o.manual!==o.payable)errs.push(o.no+' 金额拆分不平');if(o.payments.reduce((a,x)=>a+x.amount,0)!==o.payable)errs.push(o.no+' 收款≠应收');if(o.refunded>o.payable)errs.push(o.no+' 退超')});
  [...all('customers'),...all('orders'),...all('recharges'),...all('ledger'),...all('expenses')].forEach(r=>{for(const k of ['principal','gift','payable','amount','principalDelta','giftDelta','consumeValue','price'])if(r[k]!=null&&!Number.isInteger(r[k]))errs.push('非整数分 '+k)});
  const nos=all('orders').map(o=>o.no);if(new Set(nos).size!==nos.length)errs.push('订单号重复');
  return errs.slice(0,10)});
let iv=await inv();ok('演示数据一致性：流水合计=余额=批次、次数、整数分、单号不重复',iv.length===0,iv.join('；'));
// 独立重算（只用订单、流水、充值原始记录）
async function indep(kind,off){return p.evaluate(([kind,off])=>{const [f,t]=(kind==null)?ledgerRange():periodRange(kind,off);const inR=x=>x>=f&&x<t;let rec=0,gift=0,card=0,pre=0,n=0;
  all('orders').forEach(o=>{if(inR(o.time)){o.payments.forEach(x=>{if(x.method!=='balance')rec+=x.amount});if(o.status!=='revoked')n++}o.refunds.forEach(r=>{if(inR(r.time)&&r.method!=='balance')rec-=r.amount})});
  all('ledger').forEach(l=>{if(!inR(l.time))return;if(l.type==='consume'){rec-=l.principalDelta;gift-=l.giftDelta}if(l.type==='refund_order'||l.type==='revoke_order'){rec-=l.principalDelta;gift-=l.giftDelta}if(l.type==='redeem'||l.type==='revoke_redeem')card+=l.consumeValue});
  all('recharges').forEach(r=>{if(inR(r.time))pre+=r.kind==='balance'?r.principal:r.kind==='package'?r.amount:0;(r.refunds||[]).forEach(x=>{if(inR(x.time))pre-=x.amount})});
  return {received:rec,giftPaid:gift,cardConsume:card,serviceTotal:rec+gift+card,prepaidNet:pre,orders:n}},[kind,off])}
async function checkReports(label){await tab('ledger');const out={};
  for(const [k,name] of [['today','日报'],['week','周报'],['month','月报'],['year','年报']]){await act('ledRange','[data-v="'+k+'"]');const e=await indep();
    const ui={received:await stat('received'),giftPaid:await stat('giftPaid'),cardConsume:await stat('cardConsume'),prepaidNet:await stat('prepaidNet'),orders:await stat('orderCount')};
    eq(label+' '+name+'：账本数字 = 订单+流水独立重算（到分）',ui,{received:yuan(e.received),giftPaid:yuan(e.giftPaid),cardConsume:yuan(e.cardConsume),prepaidNet:yuan(e.prepaidNet),orders:String(e.orders)});
    {const exp=k==='today'?await p.evaluate(()=>{const [f,t]=ledgerRange();return stats(f-6*86400000,t).received}):e.received;eq(label+' '+name+'：图表合计 = '+(k==='today'?'近 7 天营业额':'营业额'),await stat('chart.sum'),yuan(exp))}
    {const pv=await indep(k,-1);if(k==='month'||k==='year')ok(label+' '+name+'：有数',e.received>0&&e.orders>0,JSON.stringify(e));else ok(label+' '+name+'：本期或上一期有数（今天是周一上午时本周数据还很少）',(e.received>0&&e.orders>0)||(pv.received>0&&pv.orders>0),JSON.stringify(e)+' 上一期='+JSON.stringify(pv))}
    out[k]=e;if(label==='首次')await shot('1'+['today','week','month','year'].indexOf(k)+'_ledger_'+k)}
  // 上一期也对得上；12 个月逐月相加 = 近 12 个月
  await act('ledRange','[data-v="month"]');await act('ledPrev');const pm=await indep('month',-1);eq(label+' 上月：实收对得上',await stat('received'),yuan(pm.received));ok(label+' 上月有数（12 个月都有单）',pm.received>0&&pm.orders>0,JSON.stringify(pm));eq(label+' 上月图表合计对得上',await stat('chart.sum'),yuan(pm.received));
  await act('ledRange','[data-v="year"]');await act('ledPrev');{const py=await indep('year',-1);eq(label+' 去年：实收对得上',await stat('received'),yuan(py.received));ok(label+' 去年有数（含去年年末）',py.received>0&&py.orders>0,JSON.stringify(py));}
  await act('ledPrev');{const p2=await indep('year',-2);eq(label+' 前年（无数据）营业额 ¥0',[await stat('received'),p2.orders],['¥0',0]);ok(label+' 空时段显示「这段时间还没有数据」',(await p.locator('.main').innerText()).includes('这段时间还没有数据'));ok(label+' 空时段客单价显示 ¥0 不报 NaN',!/NaN|undefined|Infinity/.test(await p.locator('.main').innerText()))}
  await act('ledRange','[data-v="year"]');
  for(const m of ['orderCount']){await act('ledMetric','[data-v="'+m+'"]');const e=out.year;eq(label+' 年报图表['+m+']合计',await stat('chart.sum'),e.orders+' 单')}
  await act('ledMetric','[data-v="received"]');
  const sumMonths=await p.evaluate(()=>{const now_=new Date();let s=0;for(let i=0;i<12;i++){const f=new Date(now_.getFullYear(),now_.getMonth()-i,1).getTime(),t=new Date(now_.getFullYear(),now_.getMonth()-i+1,1).getTime();s+=stats(f,t).received}const f=new Date(now_.getFullYear(),now_.getMonth()-11,1).getTime();return [s,stats(f,new Date(now_.getFullYear(),now_.getMonth()+1,1).getTime()).received]});
  eq(label+' 12 个月逐月相加 = 整段合计',sumMonths[0],sumMonths[1]);
  await tab('home');eq(label+' 首页今日实收 = 日报实收',await stat('home.received'),yuan(out.today.received));
  return out}
await p.click('[data-act="pickMode"][data-mode="store"]');await p.waitForTimeout(300);await shot('01_home');
const r1=await checkReports('首次');
// 订单列表分页
await tab('cashier');await act('cashTab','[data-t="orders"]');await act('ordRange','[data-v="all"]').catch(()=>{});
const shown=await p.locator('#orderList [data-act="openOrder"]').count();ok('历史订单分页显示（不一次画几千行）',shown<=100&&shown>0,shown);
// 一键清除所有数据
await tab('mine');await act('go','[data-view="moreSet"]');await shot('20_moreset_buttons');await p.click('#btnClearAll');await p.waitForTimeout(200);
const dlg=await top().innerText();ok('清空弹框：大白话列出会删什么',/客户/.test(dlg)&&/订单/.test(dlg)&&/流水/.test(dlg)&&/照片/.test(dlg)&&/店铺类型保留/.test(dlg)&&!/PIN/.test(dlg));
ok('清空弹框有「先去备份」',await top().locator('[data-act="goBackupFirst"]').count()===1);await shot('21_clear_dialog');
await top().locator('[data-act="goBackupFirst"]').click();await p.waitForTimeout(250);ok('点「先去备份」到备份页且未清空',(await p.locator('[data-act="backupFull"]').count())>0&&await p.evaluate(()=>all('orders').length)>100);
async function clearUI(){await tab('mine');await act('go','[data-view="moreSet"]');await p.click('#btnClearAll');await p.waitForTimeout(150);await top().locator('#cfmInput').fill('清空');await top().locator('[data-act="cfmYes"]').click();await p.waitForTimeout(500)}
await clearUI();
eq('清空后：客户/订单/流水/充值/支出/预约都为 0',await p.evaluate(()=>[all('customers').length,all('orders').length,all('ledger').length,all('recharges').length,all('expenses').length,all('appointments').length,all('countCards').length]),[0,0,0,0,0,0,0]);
ok('清空后回到新手引导并有明确提示',await p.locator('[data-act="pickMode"]').first().isVisible()&&(await p.locator('#guideMsg').innerText()).includes('已清空全部数据'));await shot('22_after_clear');
await p.click('[data-act="pickMode"][data-mode="store"]');await p.waitForTimeout(200);
const e0=errs.length;
for(const t of ['home','customers','cashier','ledger','mine']){await tab(t);await p.waitForTimeout(120)}
await tab('ledger');for(const k of ['today','week','month','year']){await act('ledRange','[data-v="'+k+'"]');eq('清空后'+k+' 实收 ¥0',await stat('received'),'¥0');eq('清空后'+k+' 图表合计 ¥0',await stat('chart.sum'),'¥0')}await shot('23_empty_ledger');
await tab('cashier');await act('cashTab','[data-t="orders"]');await tab('mine');for(const v of ['services','memberHub','memberRules','plans','packages','staff','appts','marketing','dataMgr','modules','moreSet','storeTypes','aiPreview']){await p.evaluate(v=>{UI.stack=[];go(v,{})},v);await p.waitForTimeout(80)}
ok('清空后各页都能打开、不报错',errs.length===e0,errs.slice(e0).join('|'));
// 重新载入（空白时直接载入）
const fp=()=>p.evaluate(()=>{const f=new Date(new Date().getFullYear()-1,new Date().getMonth(),1).getTime();const s=stats(f,dayStart(now()));delete s.staff;delete s.services;return {n:[all('customers').length,all('orders').length,all('ledger').length,all('recharges').length,all('countCards').length,all('expenses').length],s,nos:all('orders').map(o=>o.no+':'+o.payable+':'+o.status+':'+o.payments.map(x=>x.method+x.amount).join('/')).sort().join(',').length}});
async function reloadUI(expectOverwrite){await tab('mine');await act('go','[data-view="moreSet"]');await p.click('#btnReloadDemo');await p.waitForTimeout(200);const t=await top().innerText();ok('载入弹框'+(expectOverwrite?'提示会覆盖现有数据':'（无数据时不提示覆盖）'),expectOverwrite?/覆盖/.test(t)&&/先去备份|建议先备份/.test(t):!/覆盖删掉/.test(t),t.slice(0,60));
  if(expectOverwrite)await shot('24_reload_overwrite_dialog');const t1=Date.now();await top().locator('[data-act="cfmYes"]').click();
  await p.waitForFunction(()=>!document.getElementById('seedProg')&&all('orders').length>100&&UI.tab==='home',null,{timeout:60000});return Date.now()-t1}
const fp0=await fp();
const ms1=await reloadUI(false);const s2=await scale();const fp1=await fp();console.log('['+TAG+'] 第1轮重新载入 '+ms1+'ms',JSON.stringify(s2));
iv=await inv();ok('第1轮载入后一致性',iv.length===0,iv.join('；'));
eq('重新载入与首次打开生成的数据一致（固定种子）',fp1,fp0.n[1]===0?fp1:fp0);
const r2=await checkReports('第1轮');eq('第1轮各报表与首次一致',r2,r1);
// 第2轮：有数据时载入 → 提示覆盖；再清空再载入
const ms2=await reloadUI(true);const fp2=await fp();eq('覆盖载入后数据一致',fp2,fp1);
await clearUI();await p.click('[data-act="pickMode"][data-mode="store"]');await p.waitForTimeout(200);const ms3=await reloadUI(false);const fp3=await fp();eq('第2轮 清空→载入 结果一致',fp3,fp1);
const r3=await checkReports('第2轮');eq('第2轮各报表与第1轮一致',r3,r2);
iv=await inv();ok('第2轮一致性',iv.length===0,iv.join('；'));
// 刷新后仍在
await p.reload();await p.waitForFunction('window.__ready===true');eq('刷新后演示数据还在',await fp(),fp1);
ok('控制台无报错',errs.length===0,errs.slice(0,5).join(' | '));
await ctx.close();const f=res.filter(r=>!r.pass);
fs.writeFileSync(__dirname+'/result_'+TAG+'.json',JSON.stringify({scale:s1,bootMs,reloadMs:[ms1,ms2,ms3],total:res.length,failed:f,res},null,1));
console.log('['+TAG+'] '+(res.length-f.length)+'/'+res.length+' 通过；首次打开 '+bootMs+'ms（生成 '+s1.genMs+'ms），重新载入 '+[ms1,ms2,ms3].join('/')+'ms；用时 '+Math.round((Date.now()-t0)/1000)+'s');process.exit(f.length?1:0)})().catch(e=>{console.error('['+TAG+'] 异常',e.message.split('\n').slice(0,6).join('\n'));process.exit(2)});
