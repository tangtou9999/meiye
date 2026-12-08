// 老数据升级自测：V1.0.3 的 IndexedDB 数据 / V1.0.3 备份文件 → V1.1.0 打开，数字必须完全一致
// 用法：MEIYE_HTML=... node upgrade.js [file|http]
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');const os=require('os');
const ORIGIN=process.argv[2]||'file';const ROOT='/workspace/meiye-app';
const NEW=process.env.MEIYE_HTML||ROOT+'/meiye.html';const OLD=ROOT+'/meiye_v1.0.3.html';
const url=f=>ORIGIN==='file'?'file://'+f:'http://localhost:8765/'+path.relative(ROOT,f);
const SHOT=ROOT+'/screenshots-v1.1.0';fs.mkdirSync(SHOT,{recursive:true});const TAG='upgrade_'+ORIGIN;
const res=[];const ok=(n,c,d)=>{res.push({n,pass:!!c,d:d||''});if(!c)console.log('  ✗ '+n+' '+(d||''))};
const eq=(n,a,b)=>ok(n,JSON.stringify(a)===JSON.stringify(b),'实际='+JSON.stringify(a).slice(0,400)+' 期望='+JSON.stringify(b).slice(0,400));
const launch=dir=>chromium.launchPersistentContext(dir,{executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files'],viewport:{width:390,height:844},timezoneId:'Asia/Saigon',locale:'zh-CN'});
// 只用两个版本都有的函数算数字
const SNAP=()=>{const d0=dayStart(now());const Y=new Date(d0);const rng={
  today:[d0,d0+86400000],yesterday:[d0-86400000,d0],last7:[d0-6*86400000,d0+86400000],
  month:[new Date(Y.getFullYear(),Y.getMonth(),1).getTime(),new Date(Y.getFullYear(),Y.getMonth()+1,1).getTime()],
  prevMonth:[new Date(Y.getFullYear(),Y.getMonth()-1,1).getTime(),new Date(Y.getFullYear(),Y.getMonth(),1).getTime()],
  year:[new Date(Y.getFullYear(),0,1).getTime(),new Date(Y.getFullYear()+1,0,1).getTime()],
  all:[0,d0+86400000]};
  const KEYS=['received','giftPaid','cardConsume','prepaidNet','orderCount','paidOrderCount','avgTicket','customerCount','newMembers','salesRefund','rechargeIn','rechargeGift','packageIn','prepaidRefund','netCash','cashIn','cashOut','expense','balPrincipal','balGift','cardRemainCount','cardRemainValue'];
  const st={};for(const k in rng){const r=stats(rng[k][0],rng[k][1]);st[k]={};KEYS.forEach(x=>{if(r[x]!==undefined)st[k][x]=r[x]});st[k].byMethod=r.byMethod;st[k].staff=(r.staff||[]).map(s=>[s.name,s.revenue,s.commission,s.count].join(':')).join('|')}
  return {counts:['customers','orders','ledger','recharges','countCards','expenses','appointments','services','staff'].map(s=>s+'='+(D[s]?all(s).length:'无')).join(' '),
    cust:all('customers').map(c=>{const b=balanceOf(c.id);return c.id+':'+c.name+':'+c.principal+':'+c.gift+':'+b.principal+':'+b.gift}).sort().join(','),
    cards:all('countCards').map(k=>k.id+':'+k.status+':'+k.remainingPaid+':'+k.remainingGift+':'+k.consumedValue).sort().join(','),
    orders:all('orders').map(o=>o.no+':'+o.payable+':'+o.status+':'+o.refunded+':'+o.payments.map(x=>x.method+x.amount).join('/')).sort().join(',').length+'/'+all('orders').reduce((s,o)=>s+o.payable-o.refunded,0),
    ledgerSum:all('ledger').reduce((a,l)=>[a[0]+(l.principalDelta||0),a[1]+(l.giftDelta||0),a[2]+(l.countDelta||0),a[3]+(l.consumeValue||0)],[0,0,0,0]),
    st}};
async function uiNums(p){const out={};await p.click('[data-act="tab"][data-tab="ledger"]');await p.waitForTimeout(200);
  for(const k of ['week','month','year']){await p.click('[data-act="ledRange"][data-v="'+k+'"]');await p.waitForTimeout(200);out[k]={};
    for(const s of ['received','giftPaid','cardConsume','prepaidNet','orderCount','avgTicket','netCash']){const l=p.locator('[data-stat="'+s+'"]').first();out[k][s]=(await l.count())?(await l.textContent()).trim():null}}
  return out}
(async()=>{const t0=Date.now();const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'upg-'));
// ===== A：V1.0.3 正常使用（门店模式 + 演示数据 + 一些真实操作）=====
const dirA=path.join(tmp,'A');let ctx=await launch(dirA);let p=ctx.pages()[0];let errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(url(OLD));await p.waitForFunction('window.__ready===true',null,{timeout:60000});
ok('旧版是 1.0.3',await p.evaluate(()=>APP_VERSION)==='1.0.3');
await p.click('[data-act="pickMode"][data-mode="store"]');await p.waitForTimeout(300);
// 真实操作：新客户、充值、带座位的消费、预约带座位
await p.evaluate(async()=>{const c={id:uid(),name:'老版本真实客户',phone:'13912345678',isMember:true,principal:0,gift:0,created:now(),tags:[],note:''};await commit({put:{customers:[c]}});await loadAll();
  try{await opRecharge(c.id,50000,8000,[{method:'cash',amount:50000}],{})}catch(e){window.__upgErr='recharge:'+e.message}});
const oldUiA=await uiNums(p);const snapA=await p.evaluate(SNAP);
const seatsInOld=await p.evaluate(()=>({seats:D.seats?Object.keys(D.seats).length:0,ordersWithSeat:all('orders').filter(o=>o.seat).length,apptWithSeat:all('appointments').filter(a=>a.seat).length}));
console.log('['+TAG+'] 旧版数据',snapA.counts,JSON.stringify(seatsInOld),await p.evaluate(()=>window.__upgErr||''));
const backup=await p.evaluate(async()=>JSON.stringify(await buildBackup(true,false)));const bkPath=path.join(tmp,'v103_backup.json');fs.writeFileSync(bkPath,backup);
ok('旧版无报错',errs.length===0,errs.join('|'));await ctx.close();
// ===== A2：同一个浏览器资料夹，用 V1.1.0 打开 =====
ctx=await launch(dirA);p=ctx.pages()[0];errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(url(NEW));await p.waitForFunction('window.__ready===true',null,{timeout:60000});
ok('新版是 1.1.1',await p.evaluate(()=>APP_VERSION)==='1.1.1');
ok('升级后直接进工作台（不弹引导、不丢数据）',await p.evaluate(()=>UI.tab==='home'&&!!document.querySelector('[data-stat="home.received"]')));
await p.screenshot({path:SHOT+'/'+TAG+'_A_home.png'});
const snapA2=await p.evaluate(SNAP);eq('IDB 升级：数据条数一致',snapA2.counts,snapA.counts);eq('IDB 升级：每个客户本金/赠送/批次一致',snapA2.cust,snapA.cust);
eq('IDB 升级：次卡剩余一致',snapA2.cards,snapA.cards);eq('IDB 升级：订单一致',snapA2.orders,snapA.orders);eq('IDB 升级：流水合计一致',snapA2.ledgerSum,snapA.ledgerSum);
for(const k in snapA.st)eq('IDB 升级：统计['+k+']到分一致',snapA2.st[k],snapA.st[k]);
const newUiA=await uiNums(p);await p.screenshot({path:SHOT+'/'+TAG+'_A_ledger.png'});
for(const k in oldUiA)for(const s in oldUiA[k])if(oldUiA[k][s]!=null&&newUiA[k][s]!=null)eq('IDB 升级：账本页['+k+' '+s+']显示一致',newUiA[k][s],oldUiA[k][s]);
const pages=['home','customers','cashier','ledger','mine'];let txt='';for(const t of pages){await p.click('[data-act="tab"][data-tab="'+t+'"]');await p.waitForTimeout(150);txt+=await p.locator('.main').innerText()}
for(const v of ['appts','moreSet','modules','storeSet','dataMgr']){await p.evaluate(v=>{UI.stack=[];go(v,{})},v);await p.waitForTimeout(100);txt+=await p.locator('.main').innerText()}
ok('升级后界面没有座位/工位/床位',!/座位|工位|床位/.test(txt));ok('升级后各页不报错',errs.length===0,errs.join('|'));
await ctx.close();
// ===== B：新设备 V1.1.0 恢复 V1.0.3 备份文件 =====
ctx=await launch(path.join(tmp,'B'));p=ctx.pages()[0];errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(url(NEW));await p.waitForFunction('window.__ready===true',null,{timeout:60000});
await p.click('[data-act="pickMode"][data-mode="store"]');await p.waitForTimeout(300);
await p.click('[data-act="tab"][data-tab="mine"]');await p.click('[data-act="go"][data-view="dataMgr"]');await p.waitForTimeout(200);
await p.locator('#restoreInput').setInputFiles(bkPath);await p.waitForTimeout(400);
ok('V1.0.3 备份通过检查、出现确认恢复',await p.locator('.mask [data-act="doRestore"]').count()===1,await p.locator('.mask').last().innerText().catch(()=>''));
await p.screenshot({path:SHOT+'/'+TAG+'_B_restore_confirm.png'});
await p.locator('.mask [data-act="doRestore"]').click();await p.waitForTimeout(1200);
const snapB=await p.evaluate(SNAP);eq('备份恢复：数据条数一致',snapB.counts,snapA.counts);eq('备份恢复：客户余额一致',snapB.cust,snapA.cust);eq('备份恢复：次卡一致',snapB.cards,snapA.cards);eq('备份恢复：订单一致',snapB.orders,snapA.orders);eq('备份恢复：流水合计一致',snapB.ledgerSum,snapA.ledgerSum);
for(const k in snapA.st)eq('备份恢复：统计['+k+']到分一致',snapB.st[k],snapA.st[k]);
const newUiB=await uiNums(p);for(const k in oldUiA)for(const s in oldUiA[k])if(oldUiA[k][s]!=null&&newUiB[k][s]!=null)eq('备份恢复：账本页['+k+' '+s+']显示一致',newUiB[k][s],oldUiA[k][s]);
await p.reload();await p.waitForFunction('window.__ready===true');eq('恢复后刷新数据还在',(await p.evaluate(SNAP)).cust,snapA.cust);
ok('恢复流程不报错',errs.length===0,errs.join('|'));await ctx.close();
// ===== C：旧版个人模式（没设密码）→ 自动进门店 =====
ctx=await launch(path.join(tmp,'C'));p=ctx.pages()[0];await p.goto(url(OLD));await p.waitForFunction('window.__ready===true',null,{timeout:60000});
await p.click('[data-act="pickMode"][data-mode="personal"]');await p.waitForTimeout(300);await ctx.close();
ctx=await launch(path.join(tmp,'C'));p=ctx.pages()[0];errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto(url(NEW));await p.waitForFunction('window.__ready===true',null,{timeout:60000});
ok('旧个人模式（无密码）升级后自动进门店工作台',await p.evaluate(()=>S().mode==='store'&&UI.tab==='home'&&!!document.querySelector('.nav')),await p.evaluate(()=>S().mode+' '+UI.tab));ok('C 不报错',errs.length===0,errs.join('|'));await ctx.close();
// ===== D：旧版个人模式 + 切换密码 → 一次性输入密码进门店 =====
ctx=await launch(path.join(tmp,'D'));p=ctx.pages()[0];await p.goto(url(OLD));await p.waitForFunction('window.__ready===true',null,{timeout:60000});
await p.click('[data-act="pickMode"][data-mode="store"]');await p.waitForTimeout(200);
await p.evaluate(async()=>{const salt=uid();const h=await pinHash('2468',salt);await commit({put:{secure:[{id:'lock',salt,hash:h.hash,algo:h.algo,time:now()}]}});const st=clone(S());st.mode='personal';await commit({put:{settings:[st]}})});await ctx.close();
ctx=await launch(path.join(tmp,'D'));p=ctx.pages()[0];errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto(url(NEW));await p.waitForFunction('window.__ready===true',null,{timeout:60000});
ok('有密码的旧个人模式：显示输入密码页',await p.locator('#lockPin').count()===1);await p.screenshot({path:SHOT+'/'+TAG+'_D_lock.png'});
await p.fill('#lockPin','1111');await p.click('[data-act="unlockStore"]');await p.waitForTimeout(300);ok('密码错误不放行',await p.locator('#lockPin').count()===1);
await p.fill('#lockPin','2468');await p.click('[data-act="unlockStore"]');await p.waitForTimeout(400);ok('密码正确进门店工作台',await p.evaluate(()=>S().mode==='store'&&UI.tab==='home'));
await p.reload();await p.waitForFunction('window.__ready===true');ok('之后不再要密码',await p.locator('#lockPin').count()===0);ok('D 不报错',errs.length===0,errs.join('|'));await ctx.close();
const f=res.filter(r=>!r.pass);fs.writeFileSync(__dirname+'/result_'+TAG+'.json',JSON.stringify({total:res.length,failed:f,seatsInOld,oldUi:oldUiA,res},null,1));
console.log('['+TAG+'] '+(res.length-f.length)+'/'+res.length+' 通过；用时 '+Math.round((Date.now()-t0)/1000)+'s');process.exit(f.length?1:0)})().catch(e=>{console.error('['+TAG+'] 异常',e.message.split('\n').slice(0,6).join('\n'));process.exit(2)});
