// 演示数据：熟客到店频率、散客占比、次卡续卡时机、余额
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');const os=require('os');
const HTML=process.env.MEIYE_HTML||'/workspace/meiye-app/meiye.html';const W=+(process.argv[2]||390),H=+(process.argv[3]||844);const ISO=process.argv[4]||'';
(async()=>{const res=[];const ok=(n,c,d)=>{res.push({n,pass:!!c,d:d||''});if(!c)console.log('  ✗ ['+(ISO||'now')+' '+W+'] '+n+' '+(d||''))};
const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'dv-')),{executablePath:'/usr/bin/google-chrome',args:['--no-sandbox'],viewport:{width:W,height:H},timezoneId:'Asia/Saigon'});
if(ISO){const ts=new Date(ISO).getTime();await ctx.addInitScript(({ts})=>{const Real=Date;const F=function Date(...a){if(!(this instanceof F)){if(a.length===0)return new Real(ts).toString();return Real(...a)}if(a.length===0)return new Real(ts);return new Real(...a)};F.now=()=>ts;F.parse=Real.parse;F.UTC=Real.UTC;F.prototype=Real.prototype;F.prototype.constructor=F;window.Date=F},{ts})}
const p=ctx.pages()[0];const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+HTML);await p.waitForFunction('window.__ready===true',null,{timeout:60000});
const r=await p.evaluate(()=>{
  const mk=t=>{const d=new Date(t);return d.getFullYear()*12+d.getMonth()};const mname=k=>Math.floor(k/12)+'-'+String(k%12+1).padStart(2,'0');
  const os=all('orders');const t0=dayStart(now());
  const guest=os.filter(o=>!o.customerId).length;
  const custs=all('customers');const members=custs.filter(c=>c.isMember);
  const months=[...new Set(os.map(o=>mk(o.time)))].sort((a,b)=>a-b);
  const daysIn=k=>new Set(os.filter(o=>mk(o.time)===k).map(o=>dstr(o.time))).size;
  const badM=[],badR=[];const mv=[];
  for(const c of custs){const open=mk(c.createdAt);
    for(const k of months){if(k<=open&&k!==mk(c.createdAt))continue;if(k<open)continue;
      const days=new Set(os.filter(o=>o.customerId===c.id&&mk(o.time)===k&&o.status!=='revoked').map(o=>dstr(o.time))).size;
      const ords=os.filter(o=>o.customerId===c.id&&mk(o.time)===k&&o.status!=='revoked').length;
      if(c.isMember){mv.push(days);const partial=k===mk(now());const avail=daysIn(k);
        if(days>3||(days<1&&!(partial&&avail<3)))badM.push(c.name+' '+mname(k)+' '+days+'天/'+ords+'单')}
      else if(days>2)badR.push(c.name+' '+mname(k)+' '+days)}}
  // 同一熟客一天多单
  const dd={};os.filter(o=>o.customerId&&o.status!=='revoked').forEach(o=>{const k=o.customerId+dstr(o.time);dd[k]=(dd[k]||0)+1});
  const multi=Object.values(dd).filter(n=>n>1).length;
  // 次卡：续卡只在用完时——同一客户同一项目有两张时间重叠（前一张还有次数且没过期）则异常
  const cards=all('countCards').slice().sort((a,b)=>a.time-b.time);const earlyRenew=[];
  for(const k of cards){const prev=cards.filter(x=>x!==k&&x.customerId===k.customerId&&x.serviceId===k.serviceId&&x.time<k.time);
    for(const pv of prev){const usedUp=all('ledger').filter(l=>l.cardId===pv.id&&l.time<=k.time).reduce((s,l)=>s+(l.countDelta||0),0)<=0;
      const expired=pv.expireAt&&pv.expireAt<dayStart(k.time);if(!usedUp&&!expired)earlyRenew.push(D.customers[k.customerId].name+' 新卡'+dstr(k.time)+' 旧卡'+dstr(pv.time))}}
  const per={};os.forEach(o=>per[dstr(o.time)]=(per[dstr(o.time)]||0)+1);const low=[];for(let d=Math.min(...os.map(o=>dayStart(o.time)));d<t0;d+=86400000)if((per[dstr(d)]||0)<5||per[dstr(d)]>15)low.push(dstr(d)+':'+(per[dstr(d)]||0));
  const y=[new Date(new Date().getFullYear(),0,1).getTime(),new Date(new Date().getFullYear()+1,0,1).getTime()];const yr=stats(...y);
  const m=[new Date(new Date().getFullYear(),new Date().getMonth(),1).getTime(),new Date(new Date().getFullYear(),new Date().getMonth()+1,1).getTime()];
  const td=os.filter(o=>o.time>=t0);
  const neg=custs.filter(c=>c.principal<0||c.gift<0).length;
  const ledBad=custs.filter(c=>{const ls=all('ledger').filter(l=>l.customerId===c.id);return ls.reduce((s,l)=>s+(l.principalDelta||0),0)!==(c.principal||0)||ls.reduce((s,l)=>s+(l.giftDelta||0),0)!==(c.gift||0)}).length;
  return {orders:os.length,customers:custs.length,members:members.length,regulars:custs.length-members.length,guestRatio:+(guest/os.length*100).toFixed(1),
    memberAvgPerMonth:+(mv.reduce((a,b)=>a+b,0)/mv.length).toFixed(2),badM,badR,multi,earlyRenew,low,months:months.length,
    yearRev:yr.received,yearVisits:yr.customerCount,monthRev:stats(...m).received,todayRev:stats(t0,t0+86400000).received,todayN:td.length,
    todayTypes:{guest:td.some(o=>!o.customerId),bal:td.some(o=>o.payments.some(x=>x.method==='balance')),card:td.some(o=>o.lines.some(l=>l.cardId))},
    neg,ledBad,staff:all('staff').filter(s=>s.active!==false).length,svc:all('services').filter(s=>s.enabled).length,genMs:window.__demoLoadMs}});
ok('客户仍是 18 位（14 会员 + 4 常客）',r.customers===18&&r.members===14&&r.regulars===4,JSON.stringify([r.customers,r.members,r.regulars]));
ok('散客单占比 > 50%',r.guestRatio>50,r.guestRatio+'%');
ok('每位会员开卡后每个月到店 1～3 次',r.badM.length===0,r.badM.slice(0,8).join('；'));
ok('非会员常客每月到店 0～2 次',r.badR.length===0,r.badR.slice(0,8).join('；'));
ok('同一熟客一天最多一单',r.multi===0,'multi='+r.multi);
ok('次卡只在用完或到期后续',r.earlyRenew.length===0,r.earlyRenew.slice(0,5).join('；'));
ok('除今天外每天 5～15 单',r.low.length===0,r.low.join(','));
ok('余额不为负、流水合计=余额',r.neg===0&&r.ledBad===0,'neg='+r.neg+' ledBad='+r.ledBad);
ok('员工 2、项目 9',r.staff===2&&r.svc===9,r.staff+'/'+r.svc);
if(!r.todayN===false && r.todayN>0 || true){ }
ok('无报错',errs.length===0,errs.join('|'));
console.log(JSON.stringify(r));
await ctx.close();const f=res.filter(x=>!x.pass);console.log('[visits '+(ISO||'now')+' '+W+'] '+(res.length-f.length)+'/'+res.length+' 通过');process.exit(f.length?1:0)})().catch(e=>{console.error(e);process.exit(2)});
