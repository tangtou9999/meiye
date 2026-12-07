/* ================= 默认设置与演示数据 ================= */
const DEFAULT_CATS=['洗剪吹','烫发','染发','头发护理','养发','美甲','美睫','修眉','其他服务'];
function defaultSettings(demo){return {id:'main',storeName:demo?'赫也造型':'我的门店',logo:'',phone:demo?'0000-0000000（演示）':'',address:demo?'演示地址（虚构）':'',hours:'10:00-21:00',seats:3,theme:'rose',modules:{staff:true,seats:true,marketing:true},deductOrder:'principal',demo:!!demo,mode:null,seatState:{},lowBalance:5000,noVisitDays:60,expireRemindDays:30,createdAt:now()}}
function baseCatalog(){
  const puts={categories:[],services:[],discounts:[],rechargePlans:[],packages:[]};const cid={};
  DEFAULT_CATS.forEach((n,i)=>{const id='cat'+(i+1);cid[n]=id;puts.categories.push({id,name:n,sort:i,enabled:true})});
  const svc=(n,cat,p,mp,join,mins,desc,count)=>{const id='s'+(puts.services.length+1);puts.services.push({id,name:n,categoryId:cid[cat],price:p,memberPrice:mp,joinDiscount:!!join,duration:mins,desc:desc||'',enabled:true,countable:!!count,sort:puts.services.length});return id};
  svc('女士洗吹','洗剪吹',3000,2500,false,30,'',true);
  svc('女士洗剪吹','洗剪吹',5800,4500,false,60,'',true);
  svc('男士洗吹','洗剪吹',2800,2000,false,20,'',true);
  const mxjc=svc('男士洗剪吹','洗剪吹',4500,3500,false,40,'',true);
  const xt=svc('洗头','洗剪吹',2500,null,false,20,'单洗头',true);
  svc('纹理烫','烫发',38800,null,true,120,'会员享烫染折扣');
  svc('时尚染发','染发',26800,null,true,120,'会员享烫染折扣');
  const hl=svc('深层护理','头发护理',12800,9800,false,45,'',true);
  svc('头皮养护','养发',16800,null,false,60,'');
  svc('纯色美甲','美甲',9800,8800,false,60,'');
  svc('自然款美睫','美睫',16800,14800,false,90,'');
  svc('修眉','修眉',3000,null,false,15,'');
  puts.discounts.push({id:'d1',name:'会员烫发8.8折',type:'category',target:cid['烫发'],rate:880,enabled:true},{id:'d2',name:'会员染发8.8折',type:'category',target:cid['染发'],rate:880,enabled:true});
  [[30000,3000],[50000,10000],[100000,30000]].forEach((x,i)=>puts.rechargePlans.push({id:'rp'+(i+1),name:'充'+yuan(x[0])+'送'+yuan(x[1]),principal:x[0],gift:x[1],enabled:true,sort:i}));
  puts.packages.push({id:'pk1',name:'洗剪吹10次卡',serviceId:mxjc,price:30000,times:10,giftTimes:0,validDays:365,enabled:true},{id:'pk2',name:'护理10次送2次',serviceId:hl,price:50000,times:10,giftTimes:2,validDays:365,enabled:true},{id:'pk3',name:'洗头8次卡',serviceId:xt,price:20000,times:8,giftTimes:0,validDays:180,enabled:true});
  return puts;
}
async function seedFresh(demo,onProgress){
  const puts=baseCatalog();puts.settings=[defaultSettings(demo)];
  if(demo){puts.staff=[{id:'st1',name:'阿杰',title:'店长/发型师',commType:'percent',commValue:1000,active:true,isDemo:true},{id:'st2',name:'小美',title:'美甲美睫师',commType:'fixed',commValue:500,active:true,isDemo:true},{id:'st3',name:'小林',title:'发型师',commType:'percent',commValue:800,active:true,isDemo:true}]}
  if(!demo){await commit({put:puts});return}
  /* 演示数据整体在内存里生成，最后一次性写入；中途出错什么都不写，内存也恢复原样 */
  batchBegin();
  try{await commit({put:puts});await seedDemoBusiness(onProgress)}
  catch(e){CLOCK=null;batchAbort();try{await loadAll()}catch(x){}throw e}
}
/* ---------- 演示数据：最近 12 个月（以打开当天为基准往前推） ----------
   全部单据都调用真实的业务函数（开单、充值、买次卡、核销、退款、撤销），只是把「当前时间」拨到过去；
   用固定随机种子，同一天打开生成的数据完全一样。客户全部标「（演示）」，是虚构的。 */
const DEMO_SEED=20240601;
function seededRand(seed){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
const CNY={2024:'02-10',2025:'01-29',2026:'02-17',2027:'02-06',2028:'01-26',2029:'02-13',2030:'02-03',2031:'01-23',2032:'02-11',2033:'01-31',2034:'02-19',2035:'02-08'};
function demoDayFactor(t){const d=new Date(t);const m=d.getMonth();
  const MF=[1.05,0.95,0.85,0.95,1.05,0.95,1.0,0.95,1.0,1.12,0.95,1.1][m];const WF=[1.35,0.7,0.75,0.8,0.85,1.0,1.45][d.getDay()];
  let f=MF*WF;const ny=CNY[d.getFullYear()];if(ny){const c=new Date(d.getFullYear()+'-'+ny+'T00:00:00').getTime();const k=Math.round((dayStart(t)-c)/86400000);
    if(k>=-1&&k<=3)return 0;if(k>=-21&&k<-1)f*=1.6;else if(k>3&&k<=12)f*=0.7}
  return f}
async function seedDemoBusiness(onProgress){
  const R=seededRand(DEMO_SEED);const pick=a=>a[Math.floor(R()*a.length)];
  const wpick=ws=>{let tot=0;for(const w of ws)tot+=w[1];let x=R()*tot;for(const w of ws){x-=w[1];if(x<0)return w[0]}return ws[ws.length-1][0]};
  const realNow=Date.now();const today=dayStart(realNow);const DAYS=365;const start=today-(DAYS-1)*86400000;
  const tick=async(p,msg)=>{if(onProgress)onProgress(p,msg);await new Promise(r=>setTimeout(r,0))};
  {
  /* 客户池 */
  const SUR='王李张刘陈杨黄赵吴周徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾萧田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石廖贾夏韦付方白邹孟熊秦邱江尹薛闫段雷侯龙史陶黎贺顾毛郝龚邵万钱严覃武戴莫孔向汤';
  const custs=[];const used=new Set();let seq=10;
  const mkCust=(t,g,extra)=>{let nm;do{nm=pick(SUR.split(''))+(g==='女'?'女士':'先生')+'（演示）'}while(used.has(nm)&&used.size<380);if(used.has(nm))nm=nm.replace('（演示）',(++seq)+'（演示）');used.add(nm);
    const phone='13800'+String(100000+custs.length*7).slice(-6);
    const c=Object.assign({id:uid(),name:nm,phone,phone4:phone4(phone),gender:g,birthday:'',isMember:false,principal:0,gift:0,totalSpent:0,createdAt:t,lastVisit:null,note:'虚构演示客户',hairQuality:'',preference:'',isDemo:true,consent:false},extra||{});
    custs.push({id:c.id,g,loyal:0.4+R()*1.6,since:t,stopAt:null});return c};
  const bd=new Date(realNow);bd.setDate(bd.getDate()+3);
  const fixed=[mkCust(start-30*86400000,'女',{name:'王女士（演示）',phone:'13800000001',phone4:'0001',birthday:'1990-'+pad(bd.getMonth()+1)+'-'+pad(bd.getDate()),hairQuality:'细软、偏干',preference:'中长发、空气刘海'}),
    mkCust(start-30*86400000,'男',{name:'李先生（演示）',phone:'13800000002',phone4:'0002',preference:'短发、两侧推薄'}),
    mkCust(start-30*86400000,'女',{name:'张小姐（演示）',phone:'13800000003',phone4:'0003',note:'虚构演示客户，很久没来'})];
  custs[0].loyal=2.2;custs[1].loyal=2;custs[2].stopAt=today-90*86400000;
  const first=[...fixed];for(let i=0;i<45;i++)first.push(mkCust(start-(30+Math.floor(R()*300))*86400000,R()<0.62?'女':'男'));
  await commit({put:{customers:first}});
  const W_SVC={女:[['s2',30],['s1',12],['s5',7],['s6',7],['s7',10],['s8',10],['s9',4],['s10',11],['s11',6],['s12',5]],男:[['s4',58],['s3',20],['s5',10],['s7',4],['s9',4],['s12',2],['s8',2]]};
  const W_GUEST={女:[['s2',30],['s1',14],['s5',10],['s6',5],['s7',7],['s10',12],['s11',5],['s12',8]],男:[['s4',60],['s3',25],['s5',12],['s12',2]]};
  const staffFor=sid=>['s10','s11','s12'].includes(sid)?'st2':(R()<0.6?'st1':'st3');
  const payM=()=>wpick([['wechat',50],['alipay',28],['cash',22]]);
  const plan=()=>wpick([['rp1',52],['rp2',34],['rp3',14]]);
  const PK={s4:'pk1',s8:'pk2',s5:'pk3'};
  const balOf=id=>{const c=D.customers[id];return c&&!memberExpired(c)?(c.principal||0)+(c.gift||0):0};
  const activeCard=(id,sid)=>all('countCards').find(k=>k.customerId===id&&k.serviceId===sid&&k.status==='active'&&k.remainingPaid+k.remainingGift>0&&!(k.expireAt&&k.expireAt<dayStart(now())));
  const recent=[];let refundedRecharge=0;
  const OPEN=10*3600000,CLOSE=21*3600000; /* 与默认营业时间 10:00-21:00 一致 */
  const weekStart=today-((new Date(today).getDay()+6)%7)*86400000;
  const isPastWeek=day=>day>=weekStart&&day<today;
  const isYest=day=>day===today-86400000;
  const isTodayDay=day=>day===today;
  for(let di=0;di<DAYS;di++){const day=start+di*86400000;let f=demoDayFactor(day+12*3600000);
    if(di%7===0)await tick(di/DAYS*0.85,'正在生成演示数据：'+dstr(day));
    /* 支出 */
    const dd=new Date(day);const ex=[];
    if(dd.getDate()===1)ex.push(['房租水电',500000,'店面房租（演示）']);
    if(dd.getDate()===10)ex.push(['房租水电',60000+Math.round(R()*60)*1000,'水电费（演示）']);
    if(dd.getDate()===15)ex.push(['工资',850000,'员工工资（演示）']);
    if(dd.getDay()===1)ex.push(['进货耗材',30000+Math.round(R()*60)*1000,'洗护用品、染膏补货（演示）']);
    if(R()<0.03)ex.push(['其他',5000+Math.round(R()*20)*1000,'店内杂项（演示）']);
    if(ex.length&&!(isTodayDay(day)&&realNow<day+11*3600000))await commit({put:{expenses:ex.map(x=>({id:uid(),time:day+11*3600000,date:dstr(day),amount:x[1],category:x[0],note:x[2],isDemo:true}))}});
    if(di===DAYS-20&&!activeCard(fixed[1].id,'s4')){CLOCK=day+OPEN;await opBuyPackage(fixed[1].id,'pk1',[{method:'wechat',amount:D.packages.pk1.price}],{isDemo:true,staffId:'st1'});CLOCK=null}
    /* 昨天、本周已过的营业日、以及已开门的今天：即使碰到春节店休，也按正常营业补齐（演示优先有数） */
    const mustFull=isYest(day)||isPastWeek(day);
    const todayOpen=isTodayDay(day)&&realNow>=day+OPEN;
    if(f===0&&mustFull)f=1;if(f===0&&todayOpen)f=1;
    if(f===0)continue;
    if(isTodayDay(day)&&realNow<day+OPEN)continue; /* 开门前不生成今天（含未来）的单 */
    /* 新客 */
    const nNew=Math.floor(R()*1.0*f+0.3*R());for(let k=0;k<nNew;k++)await commit({put:{customers:[mkCust(day+9*3600000,R()<0.62?'女':'男')]}});
    const dayEnd=isTodayDay(day)?Math.min(realNow,day+CLOSE):day+CLOSE;
    const dayOpen=day+OPEN;
    /* 今天开门后先固定放 3 种单：散客现金、会员余额、次卡核销，保证今日实收不为 0 */
    if(todayOpen){
      const span=Math.max(0,dayEnd-dayOpen);
      const at=i=>Math.min(dayEnd,dayOpen+Math.max(1000,(i+1)*Math.max(20000,Math.min(180000,span/5))));
      let tA=at(0),tB=Math.max(at(1),tA+1000),tC=Math.max(at(2),tB+1000);
      const clamp=t=>Math.min(dayEnd,Math.max(dayOpen,t));
      CLOCK=clamp(tA);await opCreateOrder({customerId:null,items:[{serviceId:'s4',qty:1}],staffId:'st1',manual:0,note:'演示散客',isDemo:true},[{method:'cash',amount:D.services.s4.price}]);
      const wid=fixed[0].id;const need=quote({customerId:wid,items:[{serviceId:'s2',qty:1}],manual:0}).payable;
      if(balOf(wid)<need){const rp=D.rechargePlans.rp1;const rt=clamp(tB-30000);CLOCK=rt<dayOpen?dayOpen:rt;if(CLOCK<=dayEnd)await opRecharge(wid,rp.principal,rp.gift,[{method:'wechat',amount:rp.principal}],{planId:rp.id,planName:rp.name,isDemo:true,staffId:'st1'})}
      CLOCK=clamp(tB);const qW=quote({customerId:wid,items:[{serviceId:'s2',qty:1}],manual:0});if(!qW.errs.length&&balOf(wid)>=qW.payable)await opCreateOrder({customerId:wid,items:[{serviceId:'s2',qty:1}],staffId:'st1',manual:0,note:'演示会员余额',isDemo:true},[{method:'balance',amount:qW.payable}]);
      const lid=fixed[1].id;if(!activeCard(lid,'s4')){const rt=clamp(tC-30000);CLOCK=rt<dayOpen?dayOpen:rt;if(CLOCK<=dayEnd)await opBuyPackage(lid,'pk1',[{method:'wechat',amount:D.packages.pk1.price}],{isDemo:true,staffId:'st1'})}
      const k4=activeCard(lid,'s4');CLOCK=clamp(tC);if(k4)await opCreateOrder({customerId:lid,items:[{serviceId:'s4',qty:1,cardId:k4.id}],staffId:'st1',manual:0,note:'演示核销',isDemo:true},[]);
      CLOCK=null}
    let n=Math.round(10*f*(0.8+R()*0.4));
    if(mustFull)n=Math.max(n,8);
    if(isTodayDay(day)){const frac=Math.max(0.08,(dayEnd-dayOpen)/11/3600000);n=Math.max(0,Math.round(n*frac))}
    const slots=[];for(let k=0;k<n;k++)slots.push(dayOpen+Math.floor(R()*Math.max(1,(dayEnd-dayOpen)/60000))*60000);slots.sort((a,b)=>a-b);
    for(const t of slots){if(t>realNow)break;CLOCK=t;
      const guest=R()<0.42;let cid=null,g=R()<0.6?'女':'男';
      if(!guest){const pool=custs.filter(c=>c.since<=t&&!(c.stopAt&&t>c.stopAt));let tot=0;pool.forEach(c=>tot+=c.loyal*(D.customers[c.id].isMember?2.2:1));let x=R()*tot;let ch=pool[pool.length-1];for(const c of pool){x-=c.loyal*(D.customers[c.id].isMember?2.2:1);if(x<0){ch=c;break}}cid=ch.id;g=ch.g}
      const items=[];const sid=wpick((guest?W_GUEST:W_SVC)[g]);items.push({serviceId:sid,qty:1});
      if(R()<0.13){const add=g==='女'?wpick([['s8',4],['s12',3],['s5',2],['s10',2]]):wpick([['s5',3],['s12',1],['s9',1]]);if(add!==sid)items.push({serviceId:add,qty:1})}
      const staffId=staffFor(sid);
      if(cid){/* 买次卡 */
        for(const it of items){if(PK[it.serviceId]&&!activeCard(cid,it.serviceId)&&R()<(it.serviceId==='s8'?0.12:0.06)){CLOCK=t-60000;await opBuyPackage(cid,PK[it.serviceId],[{method:payM(),amount:D.packages[PK[it.serviceId]].price}],{isDemo:true,staffId});CLOCK=t}
          const k=activeCard(cid,it.serviceId);if(k)it.cardId=k.id}
        /* 充值 */
        const c=D.customers[cid];const est=quote({customerId:cid,items,manual:0}).payable;
        if((!c.isMember&&R()<0.07)||(c.isMember&&balOf(cid)<Math.max(est,5000)&&R()<0.45&&c.principal+c.gift>=0&&(D.customers[cid].principal||0)<200000)){const rp=D.rechargePlans[plan()];CLOCK=t-60000;await opRecharge(cid,rp.principal,rp.gift,[{method:payM(),amount:rp.principal}],{planId:rp.id,planName:rp.name,isDemo:true,staffId});CLOCK=t}}
      const cart={customerId:cid,items,staffId,manual:0,note:'',isDemo:true};
      let q=quote(cart);if(q.errs.length)continue;
      if(!cid&&q.payable>1000&&q.payable%1000&&R()<0.25){cart.manual=q.payable%1000;q=quote(cart)}
      let pays=[];if(q.payable>0){const bal=cid?balOf(cid):0;
        if(bal>=q.payable&&R()<0.92)pays=[{method:'balance',amount:q.payable}];
        else if(bal>0&&bal<q.payable&&R()<0.8)pays=[{method:'balance',amount:bal},{method:payM(),amount:q.payable-bal}];
        else pays=[{method:payM(),amount:q.payable}]}
      const o=await opCreateOrder(cart,pays);recent.push(o.id);
      /* 少量退款、撤销（当天晚些时候处理） */
      const r=R();
      if(r<0.004&&q.payable>0){CLOCK=t+30*60000;if(CLOCK<realNow)await opRevokeOrder(o.id,'演示：开错单，撤销重开')}
      else if(r<0.010&&q.payable>=3000){const p0=pays[0];const amt=Math.min(p0.amount,1000*(1+Math.floor(R()*3)));CLOCK=t+90*60000;if(CLOCK<realNow)await opRefundOrder(o.id,p0.method,amt,'演示：顾客对效果不太满意，部分退款')}
      CLOCK=null}
    /* 一年里有两笔充值退款（演示「退卡」规则） */
    if((di===120||di===260)&&refundedRecharge<2){const rc=all('recharges').filter(x=>x.kind==='balance'&&x.status==='active'&&x.principalLeft>0&&x.time<day).sort((a,b)=>a.time-b.time)[0];
      if(rc){CLOCK=day+20*3600000;await opRefundRecharge(rc.id,'wechat','演示：顾客搬家，退卡');refundedRecharge++;const cc=custs.find(c=>c.id===rc.customerId);if(cc)cc.stopAt=day}}
  }
  CLOCK=null;
  /* 今天的预约 */
  const h=new Date(realNow).getHours();const at=(hh,mm)=>{const x=new Date(realNow);x.setHours(hh,mm,0,0);return x.getTime()};
  const h1=h<10?10:Math.min(h+1,21),h2=h<10?11:Math.min(h+2,22);const c3=D.customers[fixed[2].id];
  await commit({put:{appointments:[
    {id:uid(),time:at(h1,0),date:dstr(realNow),customerId:c3.id,name:c3.name,phone:c3.phone,serviceIds:['s2'],staffId:'st1',seat:'2',duration:60,status:'booked',note:'演示预约（虚构）',isDemo:true},
    {id:uid(),time:at(h2,30),date:dstr(realNow),customerId:null,name:'赵先生（演示）',phone:'13800000004',serviceIds:['s4'],staffId:'st3',seat:'3',duration:40,status:'booked',note:'演示预约（虚构）',isDemo:true}]}});
  await tick(0.86,'正在保存到本机…');
  await batchFlush(p=>{if(onProgress)onProgress(0.86+0.14*p,'正在保存到本机…')});
  }
}
/* 进度遮罩：生成演示数据时显示，避免看起来卡死 */
function progressOverlay(title){let el=document.getElementById('seedProg');if(!el){el=document.createElement('div');el.id='seedProg';el.innerHTML='<div class="seedbox"><b></b><div class="bar"><i></i></div><div class="small muted" id="seedMsg"></div></div>';document.body.appendChild(el)}
  $('b',el).textContent=title;return {set(p,msg){$('.bar i',el).style.width=Math.round(p*100)+'%';$('#seedMsg',el).textContent=(msg||'')+' '+Math.round(p*100)+'%'},close(){el.remove()}}}
async function loadDemoWithProgress(title){const pg=progressOverlay(title||'正在载入演示数据');const t0=performance.now();
  try{await seedFresh(true,(p,m)=>pg.set(p,m))}finally{pg.close()}
  const ms=Math.round(performance.now()-t0);window.__demoLoadMs=ms;return ms}
async function clearDemo(){
  const demoC=new Set(all('customers').filter(c=>c.isDemo).map(c=>c.id));
  const del={customers:[...demoC],orders:all('orders').filter(o=>o.isDemo||demoC.has(o.customerId)).map(o=>o.id),recharges:all('recharges').filter(r=>r.isDemo||demoC.has(r.customerId)).map(r=>r.id),countCards:all('countCards').filter(c=>demoC.has(c.customerId)).map(c=>c.id),ledger:all('ledger').filter(l=>demoC.has(l.customerId)).map(l=>l.id),appointments:all('appointments').filter(a=>a.isDemo||demoC.has(a.customerId)).map(a=>a.id),staff:all('staff').filter(s=>s.isDemo).map(s=>s.id),expenses:all('expenses').filter(e=>e.isDemo).map(e=>e.id)};
  const ph=(await idbAll('photos')).filter(p=>demoC.has(p.customerId)).map(p=>p.id);const ds=(await idbAll('designs')).filter(p=>demoC.has(p.customerId)).map(p=>p.id);
  del.photos=ph;del.designs=ds;
  /* 演示单号计数器：没有剩余单据再用到的就删掉，正式单号从 001 开始 */
  const dO=new Set(del.orders),dR=new Set(del.recharges);const left=[...all('orders').filter(o=>!dO.has(o.id)).map(o=>o.no),...all('recharges').filter(r=>!dR.has(r.id)).map(r=>r.no)];
  del.meta=all('meta').filter(m=>/^no_/.test(m.id)&&!left.some(n=>n&&n.startsWith(m.id.slice(3)))).map(m=>m.id);
  const st=clone(S());st.demo=false;st.seatState={};if(st.storeName==='赫也造型')st.storeName='我的门店';if(/演示/.test(st.phone||''))st.phone='';if(/演示/.test(st.address||''))st.address='';
  await commit({put:{settings:[st]},del});
}
async function clearAll(withKey){await commit({clear:STORES.filter(s=>withKey||s!=='aiConfig')});await seedFresh(false)}
