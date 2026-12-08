// 模拟时钟：周一开门前 / 周一刚开门 / 周三下午 / 周日晚上
// 用法：MEIYE_HTML=/workspace/meiye-app/meiye_staging.html node clock_demo.js [宽] [高]
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');const os=require('os');
const HTML=process.env.MEIYE_HTML||'/workspace/meiye-app/meiye.html';
const W=+(process.argv[2]||390),H=+(process.argv[3]||844);
const SHOT='/workspace/meiye-app/screenshots-v1.1.0';
const yuan=c=>{const s=c<0?'-':'';c=Math.abs(c);const y=Math.floor(c/100),f=c%100;return s+'¥'+y+(f?'.'+String(f).padStart(2,'0'):'')};
const moments=[
  {key:'mon_before',name:'周一开门前',iso:'2026-12-07T08:30:00+07:00',before:true},
  {key:'mon_open',name:'周一刚开门',iso:'2026-12-07T10:15:00+07:00',before:false},
  {key:'wed_pm',name:'周三下午',iso:'2026-12-09T15:30:00+07:00',before:false},
  {key:'sun_eve',name:'周日晚上',iso:'2026-12-13T20:30:00+07:00',before:false}
];
(async()=>{
const summary=[];const allRes=[];
for(const m of moments){
  const ts=new Date(m.iso).getTime();
  const res=[];const ok=(n,c,d)=>{res.push({n,pass:!!c,d:d||''});if(!c)console.log('  ✗ ['+m.name+' '+W+'] '+n+' '+(d||''))};
  const eq=(n,a,b)=>ok(n,JSON.stringify(a)===JSON.stringify(b),'实际='+JSON.stringify(a)+' 期望='+JSON.stringify(b));
  const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'clk-')),{executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files'],viewport:{width:W,height:H},timezoneId:'Asia/Saigon',locale:'zh-CN',deviceScaleFactor:W<900?2:1});
  await ctx.addInitScript(({ts})=>{
    const Real=Date;
    const Frozen=function Date(...a){if(!(this instanceof Frozen)){if(a.length===0)return new Real(ts).toString();return Real(...a)}if(a.length===0)return new Real(ts);return new Real(...a)};
    Frozen.now=()=>ts;Frozen.parse=Real.parse;Frozen.UTC=Real.UTC;Frozen.prototype=Real.prototype;
    Frozen.prototype.constructor=Frozen;
    window.Date=Frozen;
  },{ts});
  const p=ctx.pages()[0];const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+HTML);await p.waitForFunction('window.__ready===true',null,{timeout:60000});
  const clockOk=await p.evaluate((ts)=>Date.now()===ts&&dayStart(now())===dayStart(ts),ts);
  ok('时钟已冻结在 '+m.iso,clockOk,await p.evaluate(()=>new Date().toString()));
  await p.click('[data-act="pickMode"][data-mode="store"]');await p.waitForTimeout(250);
  const info=await p.evaluate(()=>{
    const [f,t]=todayRange();const r=stats(f,t);
    const today=dayStart(now());const os=all('orders');
    const todays=os.filter(o=>o.time>=today&&o.time<today+86400000);
    const yest=os.filter(o=>o.time>=today-86400000&&o.time<today);
    const types={guest:todays.some(o=>!o.customerId),balance:todays.some(o=>o.payments.some(x=>x.method==='balance')),redeem:todays.some(o=>o.lines.some(l=>l.cardId))};
    const wd=(new Date(today).getDay()+6)%7;const weekStart=today-wd*86400000;const weekDays=[];
    for(let d=weekStart;d<today;d+=86400000)weekDays.push({date:dstr(d),n:os.filter(o=>o.time>=d&&o.time<d+86400000).length,rec:stats(d,d+86400000).received});
    const future=os.filter(o=>o.time>now()).length+all('recharges').filter(x=>x.time>now()).length+all('expenses').filter(e=>e.time>now()).length+all('ledger').filter(l=>l.time>now()).length;
    return {ref:demoUseYesterdayRef(),open:storeOpenOffset(),now:now(),today:dstr(today),f:dstr(f),homeRec:r.received,homeOrders:r.orderCount,homePrepaid:r.prepaidNet,gift:r.giftPaid,card:r.cardConsume,
      todayN:todays.length,yestN:yest.length,yestRec:stats(today-86400000,today).received,types,weekDays,future,
      pastAvgN:(()=>{const off=now()-today;const a=[];for(let k=1;k<=8;k++){const d=today-7*k*86400000;a.push(os.filter(o=>o.time>=d&&o.time<d+off+1000&&o.status!=='revoked').length)}return a.reduce((x,y)=>x+y,0)/a.length})(),
      orders:all('orders').length,customers:all('customers').length};
  });
  await p.screenshot({path:SHOT+'/clock_'+m.key+'_'+W+'x'+H+'_home.png'});
  ok('无未来时间的单/充值/支出/流水',info.future===0,'future='+info.future);
  if(m.before){
    ok('开门前启用昨日参考',info.ref===true);
    ok('开门前不生成今天的单',info.todayN===0,'todayN='+info.todayN);
    ok('首页显示昨日参考横幅',await p.locator('[data-demo-ref="yesterday"]').count()>0&&(await p.locator('[data-demo-ref="yesterday"]').innerText()).includes('还没开门，下面是昨天的数据供参考'));
    ok('昨日参考数字 > 0 且昨天是完整营业日',info.yestRec>0&&info.yestN>=5,'yesterday rec='+info.yestRec+' n='+info.yestN);
    eq('首页实收 = 昨天完整实收',info.homeRec,info.yestRec);
  }else{
    ok('开门后不走昨日参考',info.ref===false);
    /* V1.1.1：今天单量按「过去 8 周同一星期、同一时段平均」安排；只有今天已有 3 单以上时才要求三种单各至少 1 单 */
    {const av=info.pastAvgN;const okN=av===0?info.todayN===0:((info.todayN>=av*0.6&&info.todayN<=av*1.4)||(av<2&&Math.abs(info.todayN-av)<=1));
     ok('今日单量与过去 8 周同时段平均相符',okN,'today='+info.todayN+' avg='+av);}
    ok('今日营业额与单量一致（有付钱的单才有营业额）',info.todayN>0||info.homeRec===0,'received='+info.homeRec);
    if(info.todayN>=3){ok('今日含散客单',info.types.guest);ok('今日含会员余额支付单',info.types.balance);ok('今日含次卡核销单',info.types.redeem)}
  }
  ok('本周已过营业日都不为空（每日常规单量）',info.weekDays.every(d=>d.n>=5&&d.rec>0),JSON.stringify(info.weekDays));
  await p.click('[data-act="tab"][data-tab="ledger"]');await p.waitForTimeout(200);
  if(await p.locator('[data-act="ledRange"][data-v="today"]').count())await p.click('[data-act="ledRange"][data-v="today"]');
  await p.waitForTimeout(200);
  const ledRec=(await p.locator('[data-stat="received"]').first().textContent()).trim();
  eq('首页实收 = 日报实收',await p.locator('[data-stat="home.received"]').first().textContent().then(t=>t.trim()).catch(async()=>await p.evaluate(()=>money(stats(...todayRange()).received))),ledRec);
  // home.received 可能不在账本页，用计算结果
  const cross=await p.evaluate(()=>{const r=stats(...todayRange());const [f,t]=ledgerRange();const l=stats(f,t);
    const inR=x=>x>=f&&x<t;let rec=0,gift=0,card=0,pre=0,n=0;
    all('orders').forEach(o=>{if(inR(o.time)){o.payments.forEach(x=>{if(x.method!=='balance')rec+=x.amount});if(o.status!=='revoked')n++}o.refunds.forEach(rf=>{if(inR(rf.time)&&rf.method!=='balance')rec-=rf.amount})});
    all('ledger').forEach(l=>{if(!inR(l.time))return;if(l.type==='consume'){rec-=l.principalDelta;gift-=l.giftDelta}if(l.type==='refund_order'||l.type==='revoke_order'){rec-=l.principalDelta;gift-=l.giftDelta}if(l.type==='redeem'||l.type==='revoke_redeem')card+=l.consumeValue});
    all('recharges').forEach(x=>{if(inR(x.time))pre+=x.kind==='balance'?x.principal:x.kind==='package'?x.amount:0;(x.refunds||[]).forEach(rf=>{if(inR(rf.time))pre-=rf.amount})});
    return {home:r.received,ledger:l.received,indep:rec,gift,giftUi:l.giftPaid,card,cardUi:l.cardConsume,pre,preUi:l.prepaidNet,n,nUi:l.orderCount,label:document.getElementById('ledLbl')&&document.getElementById('ledLbl').textContent,banner:!!document.querySelector('[data-demo-ref="yesterday"]')}});
  eq('首页区间实收 = 日报实收 = 流水独立重算（到分）',[cross.home,cross.ledger], [cross.indep,cross.indep]);
  eq('赠送金/次卡/预收/单数也对得上',[cross.gift,cross.card,cross.pre,cross.n],[cross.giftUi,cross.cardUi,cross.preUi,cross.nUi]);
  if(m.before)ok('日报也有昨日参考横幅',cross.banner);
  await p.screenshot({path:SHOT+'/clock_'+m.key+'_'+W+'x'+H+'_ledger.png'});
  ok('控制台无报错',errs.length===0,errs.join('|'));
  const fail=res.filter(r=>!r.pass);
  const row={moment:m.name,iso:m.iso,before:m.before,today:info.today,homeReceived:info.homeRec,homeReceivedText:yuan(info.homeRec),todayOrders:info.todayN,yestOrders:info.yestN,yestReceived:yuan(info.yestRec),weekDays:info.weekDays.map(d=>d.date+' '+d.n+'单 '+yuan(d.rec)),pass:fail.length===0,failed:fail,total:res.length};
  summary.push(row);allRes.push(...res.map(r=>({moment:m.name,...r})));
  console.log('['+m.name+' '+W+'x'+H+'] '+(res.length-fail.length)+'/'+res.length+' 通过；今日实收 '+yuan(info.homeRec)+'（'+info.todayN+' 单） 昨天 '+yuan(info.yestRec)+'（'+info.yestN+' 单） 本周已过 '+JSON.stringify(row.weekDays));
  await ctx.close();
}
const fail=allRes.filter(r=>!r.pass);
fs.writeFileSync(__dirname+'/result_clock_'+W+'.json',JSON.stringify({W,H,html:HTML,summary,failed:fail},null,2));
console.log('[clock '+W+'x'+H+'] 合计 '+(allRes.length-fail.length)+'/'+allRes.length+' 通过');
process.exit(fail.length?1:0);
})().catch(e=>{console.error('clock 异常',e);process.exit(2)});
