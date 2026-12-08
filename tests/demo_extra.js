// V1.1.1 演示数据补充：每月新会员 1～2；赠送金累计/本金累计 10%～20%；今天同时段与过去几周同一时段平均对比
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');const os=require('os');
const HTML=process.env.MEIYE_HTML||'/workspace/meiye-app/meiye.html';const ISO=process.argv[2]||'';
(async()=>{const res=[];const ok=(n,c,d)=>{res.push({n,pass:!!c,d:d||''});if(!c)console.log('  ✗ ['+(ISO||'now')+'] '+n+' '+(d||''))};
const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'dx-')),{executablePath:'/usr/bin/google-chrome',args:['--no-sandbox'],viewport:{width:390,height:844},timezoneId:'Asia/Saigon'});
if(ISO){const ts=new Date(ISO).getTime();await ctx.addInitScript(({ts})=>{const Real=Date;const F=function Date(...a){if(!(this instanceof F)){if(a.length===0)return new Real(ts).toString();return Real(...a)}if(a.length===0)return new Real(ts);return new Real(...a)};F.now=()=>ts;F.parse=Real.parse;F.UTC=Real.UTC;F.prototype=Real.prototype;F.prototype.constructor=F;window.Date=F},{ts})}
const p=ctx.pages()[0];const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+HTML);await p.waitForFunction('window.__ready===true',null,{timeout:60000});
const r=await p.evaluate(()=>{
  const mk=t=>{const d=new Date(t);return d.getFullYear()*12+d.getMonth()};const mn=k=>Math.floor(k/12)+'-'+String(k%12+1).padStart(2,'0');
  const t0=dayStart(now());const start=new Date(new Date(t0).getFullYear()-1,new Date(t0).getMonth(),1).getTime();
  const ms=all('customers').filter(c=>c.isMember);const by={};for(let k=mk(start);k<=mk(t0);k++)by[k]=0;
  ms.forEach(c=>{const k=mk(c.memberSince||c.createdAt);if(k in by)by[k]++});
  const L=all('ledger');const gIn=L.filter(l=>(l.giftDelta||0)>0&&l.type==='recharge').reduce((s,l)=>s+l.giftDelta,0);
  const pIn=L.filter(l=>(l.principalDelta||0)>0&&l.type==='recharge').reduce((s,l)=>s+l.principalDelta,0);
  const cs=all('customers');const bp=cs.reduce((s,c)=>s+(c.principal||0),0),bg=cs.reduce((s,c)=>s+(c.gift||0),0);
  const off=now()-t0;const open=t0+10*3600000;const opened=now()>=open;
  const seg=(d,end)=>({n:all('orders').filter(o=>o.time>=d&&o.time<end&&o.status!=='revoked').length,r:stats(d,end).received});
  const td=seg(t0,now()+1);const past=[];for(let k=1;k<=8;k++){const d=t0-7*k*86400000;if(d>=start)past.push(seg(d,d+off+1))}
  const avgN=past.length?past.reduce((s,x)=>s+x.n,0)/past.length:0,avgR=past.length?past.reduce((s,x)=>s+x.r,0)/past.length:0;
  const tdo=all('orders').filter(o=>o.time>=t0);
  return {members:ms.length,customers:cs.length,newByMonth:Object.fromEntries(Object.entries(by).map(([k,v])=>[mn(+k),v])),
    giftMismatch:(()=>{const pl={};all('rechargePlans').forEach(x=>pl[x.id]=x);const L=all('ledger');return all('recharges').filter(x=>x.kind==='balance').filter(x=>{const q=pl[x.planId];const le=L.find(l=>l.refId===x.id&&l.type==='recharge');return !q||x.principal!==q.principal||x.gift!==q.gift||!le||le.giftDelta!==q.gift||le.principalDelta!==q.principal}).map(x=>dstr(x.time)+' '+x.customerName+' '+x.planName+' 送'+x.gift/100)})(),
    giftMismatchN:0,
    giftRatio:+(gIn/pIn*100).toFixed(1),balGiftRatio:+(bg/bp*100).toFixed(1),opened,
    today:{n:td.n,r:td.r},avg:{n:+avgN.toFixed(2),r:Math.round(avgR)},pastWeeks:past.map(x=>x.n+'/'+Math.round(x.r/100)),
    types:{g:tdo.some(o=>!o.customerId),b:tdo.some(o=>o.payments.some(x=>x.method==='balance')),c:tdo.some(o=>o.lines.some(l=>l.cardId))},
    beforeOpen:now()<open}});
const nm=Object.values(r.newByMonth);
ok('12 个月（含本月，共 '+nm.length+' 个自然月）每月新会员 1～2',nm.every(v=>v>=1&&v<=2),JSON.stringify(r.newByMonth));
ok('会员总数 12～15',r.members>=12&&r.members<=15,r.members);
ok('每笔充值的赠送 = 所用套餐写的赠送（0 笔不一致）',r.giftMismatch.length===0,r.giftMismatch.length+' 笔不一致 '+JSON.stringify(r.giftMismatch.slice(0,5)));
ok('赠送金累计 / 本金累计 在 10%～20%',r.giftRatio>=10&&r.giftRatio<=20,r.giftRatio+'%');
if(r.opened){const inR=(v,a)=>a===0?v===0:(v>=a*0.75-0.5&&v<=a*1.25+0.5);
  ok('今天到现在的单数 ≈ 过去 8 周同一星期同时段平均 ±25%（平均不到 2 单时，允许差 1 单以内）',inR(r.today.n,r.avg.n)||(r.avg.n<2&&Math.abs(r.today.n-r.avg.n)<=1),JSON.stringify({today:r.today.n,avg:r.avg.n,past:r.pastWeeks}));
  if(r.avg.n>=2)ok('今天到现在的营业额 ≈ 过去 8 周同一星期同时段平均 ±25%（平均不到 2 单时不比金额）',inR(r.today.r,r.avg.r),JSON.stringify({today:r.today.r,avg:r.avg.r}));
  if(r.today.n>=3)ok('今天已有 3 单以上时，散客、会员余额、次卡核销各至少 1 单',r.types.g&&r.types.b&&r.types.c,JSON.stringify(r.types));
} else ok('开门前今天没有单',r.today.n===0);
ok('无报错',errs.length===0,errs.join('|'));
console.log(JSON.stringify(r));
await ctx.close();const f=res.filter(x=>!x.pass);console.log('[extra '+(ISO||'now')+'] '+(res.length-f.length)+'/'+res.length+' 通过');process.exit(f.length?1:0)})().catch(e=>{console.error(e);process.exit(2)});
