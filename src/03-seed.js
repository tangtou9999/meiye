/* ================= 默认设置与演示数据 ================= */
/* 店铺类型：理发、美容、美甲、美睫（可多选）。默认项目按类型生成；没选的类型，项目停用（不删，选上就回来） */
const STORE_TYPES=[['hair','理发'],['beauty','美容'],['nail','美甲'],['lash','美睫']];
function storeTypes(){const t=S().storeTypes;return Array.isArray(t)&&t.length?t:['hair']}
function storeTypeNames(t){return (t||storeTypes()).map(k=>(STORE_TYPES.find(x=>x[0]===k)||[,''])[1]).filter(Boolean)}
/* 每类的默认项目：[名称, 原价分, 会员价分, 时长, 可做次卡, 享会员折扣] */
const TYPE_CATALOG={
  hair:[['剪发',[['男士剪发',3800,3000,30,1],['男士洗剪吹',4800,3800,40,1],['女士洗剪吹',6800,5800,60,1],['儿童剪发',2800,2500,20,1],['修面刮胡',2000,null,15,1]]],
        ['烫染',[['烫发',38000,null,120,0,1],['染发',28000,null,120,0,1]]],
        ['护理',[['头皮护理',12800,9800,45,1],['洗吹造型',3800,3000,30,1]]]],
  beauty:[['美容护理',[['面部清洁',12800,9800,60,1],['补水护理',16800,13800,60,1],['修眉',3000,null,15,1]]]],
  nail:[['美甲',[['纯色美甲',9800,8800,60,0],['款式美甲',16800,14800,90,0],['卸甲',3000,null,20,0]]]],
  lash:[['美睫',[['自然款嫁接',16800,14800,90,0],['补睫',9800,8800,60,0]]]]
};
const DEFAULT_CATS=[].concat(...Object.values(TYPE_CATALOG).map(cs=>cs.map(c=>c[0])));
function defaultSettings(demo,types){return {id:'main',storeName:demo?'美掌柜体验店':'我的门店',logo:'',phone:demo?'0000-0000000（演示）':'',address:demo?'演示地址（虚构）':'',hours:'10:00-21:00',theme:'rose',storeTypes:(types&&types.length?types:['hair']).slice(),modules:{staff:true,appts:true,marketing:true},deductOrder:'principal',demo:!!demo,mode:null,lowBalance:10000,noVisitDays:60,expireRemindDays:30,createdAt:now()}}
function baseCatalog(types){
  types=types&&types.length?types:['hair'];
  const puts={categories:[],services:[],discounts:[],rechargePlans:[],packages:[]};const cid={};
  STORE_TYPES.forEach(([k])=>TYPE_CATALOG[k].forEach(([cn,svcs])=>{const id='cat'+(puts.categories.length+1);cid[cn]=id;const on=types.includes(k);
    puts.categories.push({id,name:cn,sort:puts.categories.length,enabled:on,type:k});
    svcs.forEach(([n,p,mp,mins,count,join])=>puts.services.push(Object.assign({id:'s'+(puts.services.length+1),name:n,categoryId:id,price:p,memberPrice:mp,joinDiscount:!!join,duration:mins,desc:join?'会员享烫染折扣':'',enabled:on,countable:!!count,sort:puts.services.length},on?{}:{typeOff:true})))}));
  const sid=n=>(puts.services.find(s=>s.name===n)||{}).id;const hair=types.includes('hair');
  puts.discounts.push({id:'d1',name:'会员烫染8.5折',type:'category',target:cid['烫染'],rate:850,enabled:hair});
  [[30000,3000],[50000,8000],[100000,20000]].forEach((x,i)=>puts.rechargePlans.push({id:'rp'+(i+1),name:'充'+yuan(x[0])+'送'+yuan(x[1]),principal:x[0],gift:x[1],enabled:true,sort:i}));
  puts.packages.push({id:'pk1',name:'男士剪发10次卡',serviceId:sid('男士剪发'),price:30000,times:10,giftTimes:0,validDays:365,enabled:hair},{id:'pk2',name:'头皮护理5次送1次',serviceId:sid('头皮护理'),price:45000,times:5,giftTimes:1,validDays:365,enabled:hair});
  return puts;
}
/* 改店铺类型：有 type 的分类按选择启用/停用；某类型一个分类都没有（老数据升级上来）就补上默认项目 */
function storeTypePuts(types){
  const puts={categories:[],services:[]};const cats=all('categories');
  STORE_TYPES.forEach(([k])=>{const on=types.includes(k);const mine=cats.filter(c=>c.type===k);
    if(mine.length){mine.forEach(c=>{if(c.enabled!==on){const x=clone(c);x.enabled=on;puts.categories.push(x)}
        all('services').filter(s=>s.categoryId===c.id&&s.autoType!==false).forEach(s=>{if(!!s.enabled!==on&&(!on||s.typeOff)){const y=clone(s);y.enabled=on;if(!on)y.typeOff=true;else delete y.typeOff;puts.services.push(y)}})})}
    else if(on&&!(k==='hair'&&cats.some(c=>!c.type))){let n=cats.length;TYPE_CATALOG[k].forEach(([cn,svcs])=>{const id='cat'+uid();puts.categories.push({id,name:cn,sort:n++,enabled:true,type:k});
        svcs.forEach(([nm,p,mp,mins,count,join],i)=>puts.services.push({id:'s'+uid()+i,name:nm,categoryId:id,price:p,memberPrice:mp,joinDiscount:!!join,duration:mins,desc:'',enabled:true,countable:!!count,sort:999+i}))})}});
  return puts}
async function seedFresh(demo,onProgress,types){
  types=types||(D.settings&&D.settings.main&&D.settings.main.storeTypes)||['hair'];
  const puts=baseCatalog(types);puts.settings=[defaultSettings(demo,types)];
  if(demo){puts.staff=[{id:'st1',name:'阿杰',title:'店长/发型师',commType:'percent',commValue:1000,active:true,isDemo:true},{id:'st2',name:'小雅',title:'发型师',commType:'percent',commValue:800,active:true,isDemo:true}];
    if(types.some(t=>t!=='hair'))puts.staff.push({id:'st3',name:'小美',title:types.includes('hair')?'美甲美睫师':'技师',commType:'percent',commValue:800,active:true,isDemo:true})}
  if(!demo){await commit({put:puts});return}
  /* 演示数据整体在内存里生成，最后一次性写入；中途出错什么都不写，内存也恢复原样 */
  batchBegin();
  try{await commit({put:puts});await seedDemoBusiness(onProgress)}
  catch(e){CLOCK=null;batchAbort();try{await loadAll()}catch(x){}throw e}
}
/* ---------- 演示数据：一家 2～3 人的小店，最近 12 个月的单子（每天 5～15 单）----------
   全部单据都调用真实的业务函数（开单、充值、买次卡、核销、退款、撤销），只是把「当前时间」拨到过去；
   用固定随机种子，同一天打开生成的数据完全一样。客户都是虚构的（带「演示」标记）。 */
const DEMO_SEED=20261207;
function seededRand(seed){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
const DEMO_MEMBERS=[['王雅琴','女'],['李建国','男'],['张丽','女'],['刘洋','男'],['陈静','女'],['杨帆','男'],['黄婷婷','女'],['赵磊','男'],['周婷','女'],['吴昊','男'],['徐敏','女'],['孙浩','男'],['马晓燕','女'],['朱伟','男']];
const DEMO_REGULARS=[['郭强','男'],['林悦','女'],['罗斌','男'],['高翔','男']];
async function seedDemoBusiness(onProgress){
  const R=seededRand(DEMO_SEED);
  const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
  const wpick=ws=>{ws=ws.filter(w=>w[1]>0);let tot=0;for(const w of ws)tot+=w[1];let x=R()*tot;for(const w of ws){x-=w[1];if(x<0)return w[0]}return ws[ws.length-1][0]};
  const realNow=Date.now();const today=dayStart(realNow);const deferPast=[];const start=new Date(new Date(today).getFullYear()-1,new Date(today).getMonth(),1).getTime();const DAYS=Math.round((today-start)/86400000)+1;
  const tick=async(p,msg)=>{if(onProgress)onProgress(p,msg);await new Promise(r=>setTimeout(r,0))};
  const types=storeTypes();const hair=types.includes('hair');
  const svcOn=n=>{const s=all('services').find(x=>x.name===n&&x.enabled);return s?s.id:null};
  const anySvc=()=>all('services').filter(s=>s.enabled).sort((a,b)=>a.sort-b.sort);
  /* 项目权重：男、女两套；没开的类型自动跳过 */
  const W={男:[['男士剪发',34],['男士洗剪吹',30],['修面刮胡',4],['染发',3],['头皮护理',5],['儿童剪发',4]],
           女:[['女士洗剪吹',28],['洗吹造型',9],['烫发',7],['染发',9],['头皮护理',7],['儿童剪发',3],['面部清洁',8],['补水护理',5],['修眉',4],['纯色美甲',10],['款式美甲',8],['卸甲',3],['自然款嫁接',8],['补睫',6]]};
  const wtab=g=>{const t=W[g].map(x=>[svcOn(x[0]),x[1]]).filter(x=>x[0]);return t.length?t:anySvc().map(s=>[s.id,1])};
  const ADD=[['修面刮胡',2],['头皮护理',2],['修眉',1],['卸甲',1]];
  const staffFor=sid=>{const s=D.services[sid];const c=s&&D.categories[s.categoryId];if(c&&c.type&&c.type!=='hair'&&D.staff.st3)return 'st3';return hair?(R()<0.6?'st1':'st2'):(D.staff.st3?'st3':'st1')};
  const payM=()=>wpick([['wechat',52],['alipay',22],['cash',26]]);
  const balOf=id=>{const c=D.customers[id];return c&&!memberExpired(c)?(c.principal||0)+(c.gift||0):0};
  const activeCard=(id,sid)=>all('countCards').find(k=>k.customerId===id&&k.serviceId===sid&&k.status==='active'&&k.remainingPaid+k.remainingGift>0&&!(k.expireAt&&k.expireAt<dayStart(now())));
  const OPEN=10*3600000,CLOSE=21*3600000; /* 与默认营业时间 10:00-21:00 一致 */
  /* 客户：14 位会员 + 4 位登记过的老顾客（非会员）；会员在这一年之前办卡 */
  const custs=[];let ph=1001;const bd=new Date(realNow);const bd2=new Date(realNow+4*86400000);
  const mk=(nm,g,since,extra)=>{const phone='1380000'+(ph++);const c=Object.assign({id:uid(),name:nm,phone,phone4:phone4(phone),gender:g,birthday:'',isMember:false,principal:0,gift:0,totalSpent:0,createdAt:since,lastVisit:null,note:'虚构演示客户',hairQuality:'',preference:'',isDemo:true,consent:false},extra||{});custs.push({id:c.id,g,loyal:0.6+R()*1.4,member:false});return c};
  const list=[];DEMO_MEMBERS.forEach(([n,g],i)=>{const since=start-(Math.floor(R()*20))*86400000;const ex={};
    if(i===0)Object.assign(ex,{birthday:'1990-'+pad(bd.getMonth()+1)+'-'+pad(bd.getDate()),hairQuality:'细软、偏干',preference:'中长发、空气刘海',note:'虚构演示客户，喜欢自然卷'});
    if(i===7)ex.birthday='1988-'+pad(bd2.getMonth()+1)+'-'+pad(bd2.getDate());
    if(i===1)ex.preference='短发、两侧推薄';list.push(mk(n,g,since,ex))});
  DEMO_REGULARS.forEach(([n,g])=>list.push(mk(n,g,start-(20+Math.floor(R()*200))*86400000)));
  await commit({put:{customers:list}});
  const members=custs.slice(0,DEMO_MEMBERS.length);
  /* 入会时间：把 14 位会员分到最近 12 个月（含本月），每月 1～2 位新会员；今天开门前的当月不算「本月」则顺延 */
  const monthList=[];{const d0=new Date(start);for(let k=0;;k++){const m=new Date(d0.getFullYear(),d0.getMonth()+k,1).getTime();if(m>today)break;monthList.push(m)}}
  const joinPlan=members.map(()=>null);
  {const M=monthList.length;const cnt=monthList.map(()=>1);let extra=members.length-M;
    const order=[...monthList.keys()].slice();shuffle(order);for(const k of order){if(extra<=0)break;if(cnt[k]<2){cnt[k]++;extra--}}
    const idx=[...members.keys()];let pos=0;
    monthList.forEach((m,k)=>{for(let j=0;j<cnt[k]&&pos<idx.length;j++){joinPlan[idx[pos++]]=k}})}
  const joinDay={};
  monthList.forEach((m,k)=>{const md=new Date(m);const dim=new Date(md.getFullYear(),md.getMonth()+1,0).getDate();
    const who=members.filter((x,i)=>joinPlan[i]===k);
    who.forEach((x,j)=>{let dd=1+Math.floor((j+0.3+R()*0.5)*dim/who.length);dd=Math.min(dim,Math.max(1,dd));let day=new Date(md.getFullYear(),md.getMonth(),dd).getTime();
      if(day===today&&realNow<today+OPEN)day-=86400000; if(day>today)day=today-(realNow<today+OPEN?86400000:0);
      joinDay[x.id]=day})});
  const opened=new Set();
  const openCard=async(m,i,day)=>{const rp=D.rechargePlans[i<2?'rp2':wpick([['rp1',45],['rp2',45],['rp3',10]])];CLOCK=day+10*3600000+Math.floor(R()*60)*60000;if(day===today&&CLOCK>realNow)CLOCK=Math.max(day+OPEN+1000,realNow-Math.floor(R()*5+1)*60000);
    await opRecharge(m.id,rp.principal,rp.gift,[{method:payM(),amount:rp.principal}],{planId:rp.id,planName:rp.name,isDemo:true,staffId:'st1'});m.member=true;opened.add(m.id);{const cd=D.customers[m.id];if(cd&&cd.createdAt<CLOCK){cd.createdAt=CLOCK;m.createdAt=CLOCK;await commit({put:{customers:[cd]}})}}
    if(hair&&[1,5,11].includes(i)&&D.packages.pk1.enabled){CLOCK+=600000;await opBuyPackage(m.id,'pk1',[{method:'wechat',amount:D.packages.pk1.price}],{isDemo:true,staffId:'st1'})}
    if(hair&&i===4&&D.packages.pk2.enabled){CLOCK+=600000;await opBuyPackage(m.id,'pk2',[{method:'wechat',amount:D.packages.pk2.price}],{isDemo:true,staffId:'st2'})}
    CLOCK=null};
  CLOCK=null;
  const weekStart=today-((new Date(today).getDay()+6)%7)*86400000;
  const WF=[11,6,6,7,8,9,13];/* 周日…周六 基础单量 */
  const doOrder=async(t,cid,items,opt)=>{opt=opt||{};CLOCK=t;
    const staffId=opt.staffId||staffFor(items[0].serviceId);
    if(cid){for(const it of items){
        /* 次卡用完的老顾客会续卡 */
        if(!activeCard(cid,it.serviceId)){const old=all('countCards').find(k=>k.customerId===cid&&k.serviceId===it.serviceId);const pk=old&&all('packages').find(x=>x.serviceId===it.serviceId&&x.enabled);if(pk){CLOCK=t-180000;await opBuyPackage(cid,pk.id,[{method:payM(),amount:pk.price}],{isDemo:true,staffId});CLOCK=t}}
        const k=activeCard(cid,it.serviceId);if(k)it.cardId=k.id}
      const est=quote({customerId:cid,items,manual:0});
      const cc=D.customers[cid];const pr=cc.principal||0;const after=balOf(cid)-est.payable;
      /* 演示余额要像真的：付完以后总余额不低于 ¥30、本金不剩零头（<¥30）；不够就先充值 */
      if(cc.isMember&&est.payable>0&&balOf(cid)<est.payable){const rp=D.rechargePlans[est.payable>30000||R()<0.25?'rp3':wpick([['rp2',40],['rp1',60]])];
        const gf=rp.gift; /* 赠送金必须和套餐一致，不削减 */
        CLOCK=t-120000;await opRecharge(cid,rp.principal,gf,[{method:payM(),amount:rp.principal}],{planId:rp.id,planName:rp.name,isDemo:true,staffId});CLOCK=t}}
    const cart={customerId:cid,items,staffId,manual:0,note:opt.note||'',isDemo:true};const q=quote(cart);if(q.errs.length){CLOCK=null;return null}
    let pays=[];if(q.payable>0){if(cid&&D.customers[cid].isMember&&balOf(cid)>=q.payable)pays=[{method:'balance',amount:q.payable}];else pays=[{method:opt.method||payM(),amount:q.payable}]}
    const o=await opCreateOrder(cart,pays);CLOCK=null;return o};
  const pickCust=()=>{let tot=0;custs.forEach(c=>tot+=c.loyal*(c.member?1.6:1));let x=R()*tot;for(const c of custs){x-=c.loyal*(c.member?1.6:1);if(x<0)return c}return custs[custs.length-1]};
  /* 熟客到店安排：14 位会员每月 1～3 次，4 位非会员常客每月 0～2 次；同一位熟客一天最多来一次；其余订单都是不记名散客。
     先按月把每个熟客这个月要来的次数随机分到本月的营业日上（每天最多 4 位熟客），今天开门后固定的两位会员也算在内。 */
  const regulars=custs.slice(DEMO_MEMBERS.length);
  const mkeyOf=t=>{const d=new Date(t);return d.getFullYear()*12+d.getMonth()};
  const todayOpen=realNow>=today+OPEN;
  const fixedToday=[members[0].id,members[1].id];
  const plan={};const byMonth={};
  for(let di=0;di<DAYS;di++){const day=start+di*86400000;if(day===today&&!todayOpen)continue;const mk=mkeyOf(day);(byMonth[mk]=byMonth[mk]||[]).push(day)}
  for(const mk in byMonth){const days=byMonth[mk];const load={};days.forEach(d=>{load[d]=0;plan[d]=[]});
    if(days.includes(today)){fixedToday.forEach(id=>{plan[today].push(id);load[today]++})}
    const people=[...members.filter(m=>joinDay[m.id]<=days[days.length-1]).map(m=>[m.id,1+Math.floor(R()*3)]),...regulars.map(c=>[c.id,Math.floor(R()*3)])];
    const rest=new Map();
    for(const [id,q0] of people)rest.set(id,q0-(days.includes(today)&&fixedToday.includes(id)?1:0));
    const place=(id,lim)=>{const from=joinDay[id]||0;const cand=days.filter(d=>d>=from&&!plan[d].includes(id)&&load[d]<lim);shuffle(cand);cand.sort((x,y)=>load[x]-load[y]);
      if(!cand.length)return false;plan[cand[0]].push(id);load[cand[0]]++;rest.set(id,rest.get(id)-1);return true};
    /* 第一轮：每位会员先保证本月至少来 1 次（每天熟客上限可以放宽到 6 位） */
    for(const m of members){if(rest.get(m.id)>0)place(m.id,6)}
    /* 第二轮：其余次数随机摊开，每天最多 4 位熟客 */
    for(const [id] of shuffle(people)){while(rest.get(id)>0&&place(id,4)){}}}
  const custById=id=>custs.find(c=>c.id===id);
  let refunded=false,revoked=false;
  for(let di=0;di<DAYS;di++){const day=start+di*86400000;const dd=new Date(day);
    if(di%30===0)await tick(di/DAYS*0.85,'正在生成演示数据：'+dstr(day));
    const isToday=day===today;if(isToday&&realNow<day+OPEN)continue; /* 开门前不生成今天的单 */
    for(let i=0;i<members.length;i++)if(joinDay[members[i].id]===day)await openCard(members[i],i,day);
    /* 支出：房租（每月 1 号）、水电（10 号）、工资（15 号）、每周一进货 */
    const ex=[];if(dd.getDate()===1)ex.push(['房租水电',400000,'店面房租（演示）']);if(dd.getDate()===10)ex.push(['房租水电',38000+Math.round(R()*20)*1000,'水电费（演示）']);
    if(dd.getDate()===15)ex.push(['工资',900000,'员工工资（演示）']);if(dd.getDay()===1)ex.push(['进货耗材',20000+Math.round(R()*30)*1000,'洗护用品、染膏补货（演示）']);
    if(ex.length&&!(isToday&&realNow<day+11*3600000))await commit({put:{expenses:ex.map(x=>({id:uid(),time:day+11*3600000,date:dstr(day),amount:x[1],category:x[0],note:x[2],isDemo:true}))}});
    const dayEnd=isToday?Math.min(realNow,day+CLOSE):day+CLOSE;const dayOpen=day+OPEN;
    const pickTime=(a,b)=>{const HW=[[10,18],[11,16],[12,14],[13,12],[14,12],[15,10],[16,6],[17,4],[18,3],[19,2],[20,2]];
      const slots=[];for(const [h,w] of HW){const t0=day+h*3600000,t1=t0+3600000;const x=Math.max(t0,a),y=Math.min(t1,b);if(y>x)slots.push([x,y,w])}
      if(!slots.length)return a;const i=wpick(slots.map((z,i)=>[i,z[2]]));const [x,y]=slots[i];return x+Math.floor(R()*Math.max(1,(y-x)/60000))*60000};
    let n=Math.round(WF[dd.getDay()]*(0.85+R()*0.3));n=Math.max(5,Math.min(15,n));
    if(day===today-86400000||(day>=weekStart&&day<today))n=Math.max(n,6);
    let todayFixed=0;
    /* 今天：先按「过去几周同一时段（开门→现在）」的平均单量定今天到现在的目标单数，再放单（目标 ≥3 时保证散客、会员余额、次卡核销各 1 单） */
    let DP=[],DPR=[];
    /* 估算一单会算进「营业额」的钱：散客/非会员 = 应付；会员用余额先扣本金，本金不够的部分是赠送金（不算营业额）；余额不够会先续充（续充后按应付算）；次卡核销不算 */
    const estR=(cid,its)=>{const q=quote({customerId:cid,items:its.map(i=>Object.assign({},i,{cardId:cid&&activeCard(cid,i.serviceId)?activeCard(cid,i.serviceId).id:undefined})),manual:0});const pay=q.payable||0;
      if(!cid)return pay;const cc=D.customers[cid];if(!cc||!cc.isMember)return pay;if(balOf(cid)<pay)return pay;return Math.min(pay,cc.principal||0)};
    if(isToday){const at=i=>{const t=pickTime(dayOpen,Math.max(dayOpen+60000,dayEnd));return Math.min(dayEnd,Math.max(dayOpen+1000,t))};
      const past=[];for(let k=1;k<=8;k++){const d=today-k*7*86400000;if(d<start)continue;past.push(all('orders').filter(o=>o.time>=d&&o.time<d+(realNow-day)+1000&&o.status!=='revoked').length)}
      const avg=past.length?past.reduce((a,b)=>a+b,0)/past.length:n*Math.max(0.1,(dayEnd-dayOpen)/11/3600000);
      let tgt=Math.round(avg);if(past.length>=3&&avg>=1){const lo=Math.ceil(avg*0.7),hi=Math.floor(avg*1.3);tgt=Math.max(lo,Math.min(hi,tgt))}
      tgt=Math.max(0,Math.min(15,tgt));
      const pastR=[];for(let k=1;k<=8;k++){const d=today-k*7*86400000;if(d<start)continue;pastR.push(stats(d,d+(realNow-day)+1000).received)}
      window.__demoTodayAvgR=pastR.length?pastR.reduce((a,b)=>a+b,0)/pastR.length:0
    /* 今天的单：从「过去几周同一时段真实出现过的单子」里抽（项目、金额、付款方式都一样），让今天到现在的金额和单数都贴近过去平均 */
    {for(let k=1;k<=8;k++){const d=today-k*7*86400000;if(d<start)continue;const lim=d+(realNow-day)+1000;
      all('orders').filter(o=>o.time>=d&&o.time<lim&&o.status==='normal'&&!(o.refunded>0)).forEach(o=>{const cc=o.customerId?D.customers[o.customerId]:null;
        if(o.customerId&&(!cc||!cc.isDemo))return;const its=(o.lines||[]);if(!its.length||its.some(i=>!D.services[i.serviceId]||!D.services[i.serviceId].enabled))return;
        const pays=(o.payments||[]).filter(x=>x.amount>0);const bal=pays.length===1&&pays[0].method==='balance';if(bal&&!o.customerId)return;if(pays.some(x=>x.method==='card'))return;
        DP.push({cid:o.customerId||null,items:its.map(i=>({serviceId:i.serviceId,qty:i.qty||1})),card:its.some(i=>i.cardId),method:bal?'balance':(pays[0]?pays[0].method:null)})})}
      DPR=JSON.parse(JSON.stringify(DP))}
      if(tgt>=3){
      let wq=members.find(m=>m.member&&(D.customers[m.id].principal||0)>=5800)||members[0];
        /* 今天固定的「会员余额」单：优先挑本金够付的会员，免得整单用赠送金付、营业额算 0；都不够时先给她充一笔（充值不算营业额） */
        if((D.customers[wq.id].principal||0)<5800){const rp=D.rechargePlans.find(x=>x.id==='rp1');const gf=rp.gift;
          CLOCK=today+OPEN-60000;await opRecharge(wq.id,rp.principal,gf,[{method:payM(),amount:rp.principal}],{planId:rp.id,planName:rp.name,isDemo:true,staffId:'st1'});CLOCK=null}
        const ws=svcOn('女士洗剪吹')||anySvc()[0].id;await doOrder(Math.max(at(1),at(0)+1000),wq.id,[{serviceId:ws,qty:1}],{note:'演示会员余额'});
      const lj=members[1];const cs=svcOn('男士剪发');if(cs){if(!activeCard(lj.id,cs)&&D.packages.pk1.enabled){CLOCK=Math.max(at(2),at(0)+2000)-60000;await opBuyPackage(lj.id,'pk1',[{method:'wechat',amount:D.packages.pk1.price}],{isDemo:true,staffId:'st1'});CLOCK=null}
        if(activeCard(lj.id,cs))await doOrder(Math.max(at(2),at(0)+2000),lj.id,[{serviceId:cs,qty:1}],{note:'演示核销',staffId:'st1'})}
      let g=svcOn('头皮护理')||svcOn('男士剪发')||anySvc()[0].id;
        /* 今天只有这 3 单固定单时：散客这单从过去几周同一时段出现过的散客单里挑，挑金额最接近「过去平均 − 前两单已计入的营业额」的，让今天金额贴近过去平均 */
        if(tgt-3<=0&&DPR.length){const gl=DPR.filter(x=>!x.card).map(x=>({cid:null,items:x.items})).concat(anySvc().map(sv=>({cid:null,items:[{serviceId:sv.id,qty:1}]})));
          const base=stats(today,realNow+1).received,avgR=window.__demoTodayAvgR;const want=Math.max(0,avgR-base);let bd=Infinity;
          gl.forEach(tp=>{const d=Math.abs(estR(null,tp.items)-want);if(d<bd){bd=d;g=tp}})}
        const gItems=typeof g==='string'?[{serviceId:g,qty:1}]:g.items.map(i=>Object.assign({},i));
        await doOrder(at(0),null,gItems,{method:'cash',note:'演示散客',staffId:hair?'st1':null});
        todayFixed=all('orders').filter(o=>o.time>=today).length}
      n=Math.max(0,tgt-todayFixed);window.__demoTodayTgt=tgt;}

    const slots=[];for(let k=0;k<n;k++)slots.push(pickTime(dayOpen,Math.max(dayOpen+60000,dayEnd)));slots.sort((a,b)=>a-b);
    /* 今天刚开门时补的单可能比安排的熟客少：把多出来的熟客挪到本月后面的日子（今天是本月最后一天就放弃） */
    const pend=(plan[day]||[]).filter(id=>!(isToday&&fixedToday.includes(id)));
    if(pend.length>slots.length){const extra=pend.slice(slots.length);plan[day]=plan[day].filter(id=>!extra.includes(id));
      const nx=start+(di+1)*86400000;if(di+1<DAYS&&mkeyOf(nx)===mkeyOf(day)&&plan[nx])extra.forEach(id=>{if(!plan[nx].includes(id))plan[nx].push(id)})}
    for(const t of slots){if(t>realNow)break;
      let pi=plan[day]?plan[day].findIndex(id=>!(isToday&&fixedToday.includes(id))):-1;
      let planned=pi>=0?custById(plan[day].splice(pi,1)[0]):null;
      let c=planned;const g=c?c.g:(R()<0.55?'男':'女');
      let items=[{serviceId:wpick(wtab(g)),qty:1}];
      if(isToday&&(DP.length||DPR.length)){
        /* 按「过去平均每单金额」挑模板：已开的单偏低就挑贵一点的，偏高就挑便宜的；挑中的模板不重复用，用完再从全部模板里挑 */
        const avgT=window.__demoTodayAvgR/Math.max(1,window.__demoTodayTgt||1);
        const cur=stats(today,realNow+1).received;const left=Math.max(1,(window.__demoTodayTgt||1)-all('orders').filter(o=>o.time>=today&&o.time<=realNow).length);
        const want=Math.max(0,(window.__demoTodayAvgR-cur)/left);
        const pool=(DP.length?DP:DPR).concat(anySvc().map(sv=>({cid:null,items:[{serviceId:sv.id,qty:1}],extra:true})));
        const who=tp=>planned?planned.id:tp.cid;
        let best=0,bd=Infinity;pool.forEach((tp,i)=>{const d=Math.abs(estR(who(tp),tp.items)-want)+(i%7)*1+(tp.extra?20:0);if(d<bd){bd=d;best=i}});
        let tp=pool[best];
        /* 今天：如果安排的熟客这单几乎不算营业额（本金不够、或用次卡核销），而换成散客能让今天金额更接近过去平均，就把这位熟客挪到本月后面的日子，这单改成散客 */
        if(planned){let bg=0,bd2=Infinity;pool.forEach((q,i)=>{const d=Math.abs(estR(q.cid,q.items)-want);if(d<bd2){bd2=d;bg=i}});
          if(Math.abs(estR(planned.id,tp.items)-want)>bd2+500){const nx=start+(di+1)*86400000;let moved=false;
            for(let k=di+1;k<DAYS;k++){const dd2=start+k*86400000;if(mkeyOf(dd2)!==mkeyOf(day))break;if(plan[dd2]&&!plan[dd2].includes(planned.id)){plan[dd2].push(planned.id);moved=true;break}}
            if(!moved){const m0=new Date(today);const ms=Math.max(start,new Date(m0.getFullYear(),m0.getMonth(),1).getTime(),joinDay[planned.id]||0);
              for(let dd2=today-86400000;dd2>=ms;dd2-=86400000){if(plan[dd2]&&!plan[dd2].includes(planned.id)){deferPast.push({cid:planned.id,day:dd2});moved=true;break}}}
            if(moved){planned=null;tp=pool[bg];best=bg}}}
        if(DP.length&&best<DP.length)DP.splice(best,1);items=tp.items.map(i=>Object.assign({},i));if(!planned)c=tp.cid?D.customers[tp.cid]:null;
        if(!planned&&c&&D.customers[c.id]&&D.customers[c.id].isMember){const wantT=Math.max(0,window.__demoTodayAvgR-stats(today,realNow+1).received)/Math.max(1,(window.__demoTodayTgt||1)-all('orders').filter(o=>o.time>=today&&o.time<=realNow).length);
          let bg=null,bd3=Math.abs(estR(c.id,items)-wantT);pool.concat(DPR).forEach(q=>{if(q.cid&&D.customers[q.cid]&&D.customers[q.cid].isMember)return;const d=Math.abs(estR(null,q.items)-wantT);if(d<bd3-500){bd3=d;bg=q}});
          if(bg){c=null;items=bg.items.map(i=>Object.assign({},i))}}}
      else if(R()<0.1){const a=svcOn(wpick(ADD));if(a&&a!==items[0].serviceId)items.push({serviceId:a,qty:1})}
      const o=await doOrder(t,c?c.id:null,items);if(!o)continue;
      /* 一个月里一笔部分退款、一笔撤销（演示用） */
      if(!refunded&&di===DAYS-9&&!c&&o.payable>=3000){refunded=true;CLOCK=t+60*60000;if(CLOCK<realNow)await opRefundOrder(o.id,o.payments[0].method,1000,'演示：顾客对效果不太满意，部分退款');CLOCK=null}
      else if(!revoked&&di===DAYS-6&&!c&&o.payable>0){revoked=true;CLOCK=t+20*60000;if(CLOCK<realNow)await opRevokeOrder(o.id,'演示：开错单，撤销重开');CLOCK=null}}
  }
  /* 今天为了让金额贴近过去平均而挪走的熟客：补到本月前面的某一天（不改变他本月来店次数） */
  for(const x of deferPast){const c=custById(x.cid);const t=x.day+11*3600000+Math.floor(R()*6)*3600000;const g=c?c.g:'女';await doOrder(t,x.cid,[{serviceId:wpick(wtab(g)),qty:1}])}
  CLOCK=null;
  /* 今天的预约（只登记时间、项目、员工） */
  const h=new Date(realNow).getHours();const at=(hh,mm)=>{const x=new Date(realNow);x.setHours(hh,mm,0,0);return x.getTime()};
  const h1=h<10?10:Math.min(h+1,21),h2=h<10?11:Math.min(h+2,22);const c3=D.customers[members[2].id];const s1=svcOn('女士洗剪吹')||anySvc()[0].id,s2=svcOn('男士洗剪吹')||anySvc()[0].id;
  await commit({put:{appointments:[
    {id:uid(),time:at(h1,0),date:dstr(realNow),customerId:c3.id,name:c3.name,phone:c3.phone,serviceIds:[s1],staffId:hair?'st2':'st3',duration:60,status:'booked',note:'演示预约（虚构）',isDemo:true},
    {id:uid(),time:at(h2,30),date:dstr(realNow),customerId:null,name:'赵先生',phone:'13800009999',serviceIds:[s2],staffId:'st1',duration:40,status:'booked',note:'演示预约（虚构）',isDemo:true}]}});
    await tick(0.86,'正在保存到本机…');
  await batchFlush(p=>{if(onProgress)onProgress(0.86+0.14*p,'正在保存到本机…')});
}
/* 进度遮罩：生成演示数据时显示，避免看起来卡死 */
function progressOverlay(title){let el=document.getElementById('seedProg');if(!el){el=document.createElement('div');el.id='seedProg';el.innerHTML='<div class="seedbox"><b></b><div class="bar"><i></i></div><div class="small muted" id="seedMsg"></div></div>';document.body.appendChild(el)}
  $('b',el).textContent=title;return {set(p,msg){$('.bar i',el).style.width=Math.round(p*100)+'%';$('#seedMsg',el).textContent=(msg||'')+' '+Math.round(p*100)+'%'},close(){el.remove()}}}
async function loadDemoWithProgress(title,types){const pg=progressOverlay(title||'正在载入演示数据');const t0=performance.now();
  try{await seedFresh(true,(p,m)=>pg.set(p,m),types)}finally{pg.close()}
  const ms=Math.round(performance.now()-t0);window.__demoLoadMs=ms;return ms}
async function clearDemo(){
  const demoC=new Set(all('customers').filter(c=>c.isDemo).map(c=>c.id));
  const del={customers:[...demoC],orders:all('orders').filter(o=>o.isDemo||demoC.has(o.customerId)).map(o=>o.id),recharges:all('recharges').filter(r=>r.isDemo||demoC.has(r.customerId)).map(r=>r.id),countCards:all('countCards').filter(c=>demoC.has(c.customerId)).map(c=>c.id),ledger:all('ledger').filter(l=>demoC.has(l.customerId)).map(l=>l.id),appointments:all('appointments').filter(a=>a.isDemo||demoC.has(a.customerId)).map(a=>a.id),staff:all('staff').filter(s=>s.isDemo).map(s=>s.id),expenses:all('expenses').filter(e=>e.isDemo).map(e=>e.id)};
  const ph=(await idbAll('photos')).filter(p=>demoC.has(p.customerId)).map(p=>p.id);const ds=(await idbAll('designs')).filter(p=>demoC.has(p.customerId)).map(p=>p.id);
  del.photos=ph;del.designs=ds;
  /* 演示单号计数器：没有剩余单据再用到的就删掉，正式单号从 001 开始 */
  const dO=new Set(del.orders),dR=new Set(del.recharges);const left=[...all('orders').filter(o=>!dO.has(o.id)).map(o=>o.no),...all('recharges').filter(r=>!dR.has(r.id)).map(r=>r.no)];
  del.meta=all('meta').filter(m=>/^no_/.test(m.id)&&!left.some(n=>n&&n.startsWith(m.id.slice(3)))).map(m=>m.id);
  const st=clone(S());st.demo=false;delete st.seatState;delete st.seats;if(st.storeName==='赫也造型'||st.storeName==='美掌柜体验店')st.storeName='我的门店';if(/演示/.test(st.phone||''))st.phone='';if(/演示/.test(st.address||''))st.address='';
  await commit({put:{settings:[st]},del});
}
async function clearAll(withKey,types){types=types||storeTypes();await commit({clear:STORES.filter(s=>withKey||s!=='aiConfig')});await seedFresh(false,null,types)}
