/* ================= 界面框架 ================= */
const UI={tab:'home',stack:[],cart:null,orderFilter:{range:'today',status:'all',q:''},custQ:'',custFilter:'all',ledgerRange:'today',ledgerFrom:'',ledgerTo:'',cashierTab:'new',cat:'all'};
const VIEWS={};const ACT={};const INPUT={};const CHANGE={};
function newCart(){return {customerId:null,items:[],staffId:'',note:'',manual:0,appointmentId:''}}
UI.cart=newCart();
function toast(msg,ms){$$('.toast').forEach(x=>x.remove());const t=document.createElement('div');t.className='toast';t.textContent=msg;document.body.appendChild(t);setTimeout(()=>t.remove(),ms||2200)}
function errToast(e){console.warn(e);toast(e&&e.message?e.message:String(e),3200)}
/* 个人模式已取消（V1.1.0）：只有门店模式 */
function mode(){return S().mode?'store':null}
function tabsFor(){return [['home','工作台','home'],['customers','客户','users'],['cashier','收银','cash',true],['ledger','账本','book'],['mine','我的','me']]}
function go(name,params){UI.stack.push({name,params:params||{}});render();window.scrollTo(0,0)}
function back(){UI.stack.pop();render()}
function setTab(t){UI.tab=t;UI.stack=[];render();window.scrollTo(0,0)}
function curView(){return UI.stack.length?UI.stack[UI.stack.length-1]:{name:UI.tab,params:{}}}
function render(){
  const app=$('#app');
  if(S().mode==='personal'&&typeof pinLock==='function'&&pinLock()){app.className='';app.innerHTML=VIEWS.lockScreen().html;document.body.classList.remove('has-cartbar');return}
  if(!S().mode||UI.guideReplay){app.className='';app.innerHTML=VIEWS.guide().html;document.body.classList.remove('has-cartbar');return}
  document.body.className=document.body.className.replace(/theme-\w+/g,'').trim();if(S().theme&&S().theme!=='rose')document.body.classList.add('theme-'+S().theme);
  const v=curView();const fn=VIEWS[v.name];if(!fn){UI.stack=[];return render()}
  const r=fn(v.params);
  const tabs=tabsFor();
  const nav='<nav class="nav"><div class="navbrand"><img src="'+BRAND.logo+'" alt="">'+esc(BRAND.name)+'</div>'+tabs.map(t=>'<button data-act="tab" data-tab="'+t[0]+'" class="'+(UI.tab===t[0]?'on ':'')+(t[3]?'center':'')+'">'+(t[3]?'<span class="bub">'+ic(t[2])+'</span>':ic(t[2]))+'<span>'+t[1]+'</span></button>').join('')+'</nav>';
  const left=UI.stack.length?'<button class="iconbtn" data-act="back" aria-label="返回">'+ic('back')+'</button>':(r.logo||'');
  const top='<header class="topbar">'+left+'<h1>'+esc(r.title||'')+'</h1>'+(r.right||'')+'</header>';
  let banners='';
  if(DB.mode!=='idb')banners+='<div class="banner bad" id="memBanner"><div class="grow"><b>⚠ 现在的打开方式不能保存数据。</b>浏览器不允许这个页面使用本地数据库（原因：'+esc(DB.error)+'）。你可以先试用，但<b>关掉页面后数据会丢失</b>。建议：用 Chrome 或 Edge 浏览器打开这个文件，或者放到网址上打开；试用中录入的数据请到「我的 → 数据备份」导出。</div></div>';
  app.className='withnav';
  app.innerHTML=top+'<main class="main">'+banners+r.html+'</main>'+(r.bottom||'')+nav;
  document.body.classList.toggle('has-cartbar',!!r.bottom);
  if(r.after)try{r.after()}catch(e){console.error(e)}
  navSyncSoon();
}

/* ---------- 弹层 ---------- */
const SHEETS=[];
function openSheet(o){
  const m=document.createElement('div');m.className='mask';
  m.innerHTML='<div class="sheet" role="dialog"><div class="sh"><h2>'+esc(o.title||'')+'</h2><button class="x" data-act="closeSheet" aria-label="关闭">×</button></div><div class="sb">'+(o.body||'')+'</div>'+(o.foot?'<div class="sf">'+o.foot+'</div>':'')+'</div>';
  m.addEventListener('mousedown',e=>{if(e.target===m)m._down=true});
  m.addEventListener('click',e=>{if(e.target===m&&m._down)closeSheet(m);m._down=false});
  document.body.appendChild(m);SHEETS.push({el:m,o});if(o.onOpen)o.onOpen(m);navSyncSoon();return m;
}
function closeSheet(el){
  let i=el?SHEETS.findIndex(s=>s.el===el):SHEETS.length-1;if(i<0)return;const s=SHEETS.splice(i,1)[0];s.el.remove();if(s.o.onClose)s.o.onClose();navSyncSoon();
}
function closeAllSheets(){while(SHEETS.length)closeSheet()}
function topSheet(){return SHEETS.length?SHEETS[SHEETS.length-1].el:null}
function confirmBox(o){return new Promise(res=>{let done=false;
  const m=openSheet({title:o.title||'请确认',body:'<div style="font-size:16px">'+(o.html||esc(o.text||''))+'</div>'+(o.input?'<label class="f" style="margin-top:12px" id="cfmLab"><span>'+esc(o.input)+'</span><input class="inp" id="cfmInput" placeholder="'+esc(o.placeholder||'')+'" '+(o.pin?'type="password" inputmode="numeric" maxlength="4" autocomplete="off"':'')+'></label>':'')+(o.extra||''),
    foot:'<button class="btn ghost" data-act="cfmNo">取消</button><button class="btn '+(o.danger?'danger':'')+'" data-act="cfmYes">'+esc(o.ok||'确定')+'</button>',
    onOpen:m=>{const inp=$('#cfmInput',m);if(!inp)return;setTimeout(()=>{try{inp.focus()}catch(e){}const sb=$('.sb',m);if(sb){const ir=inp.getBoundingClientRect(),fr=($('.sf',m)||{}).getBoundingClientRect?.()||{top:innerHeight},sr=sb.getBoundingClientRect();const hide=Math.max(0,ir.bottom-Math.min(sr.bottom,fr.top||sr.bottom)+12);if(hide)sb.scrollTop+=hide;inp.scrollIntoView({block:'nearest',inline:'nearest'})}},40)},
    onClose:()=>{if(!done){done=true;res(false)}}});
  m._cfm=v=>{if(o.input&&v){const iv=$('#cfmInput',m).value.trim();if(o.must&&iv!==o.must){toast('请输入「'+o.must+'」确认');return}done=true;closeSheet(m);res(iv);return}done=true;closeSheet(m);res(v)};
})}
ACT.cfmYes=el=>el.closest('.mask')._cfm(true);
ACT.cfmNo=el=>el.closest('.mask')._cfm(false);
ACT.closeSheet=el=>closeSheet(el.closest('.mask'));
ACT.tab=el=>setTab(el.dataset.tab);
ACT.back=()=>back();
ACT.go=el=>{closeAllSheets();go(el.dataset.view,Object.assign({},el.dataset))};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&SHEETS.length)closeSheet()});
/* ---------- 手机返回键 / 浏览器后退（V1.1.1） ----------
   每打开一个弹窗、进入一个二级页、切到非工作台的标签，就在浏览器历史里记一条（history.pushState）。
   按返回键时浏览器退一条历史并触发 popstate：先关最上面的弹窗，再退回上一页，再回到工作台；都没有了才真正离开。
   用界面上的 ×、返回、取消关掉时，同步把对应的历史条目退掉，保证两边条数一致。
   开单中的购物车存在内存里，返回不会清掉。file:// 下 pushState 可能被浏览器拒绝，这时自动改用 #myz-N 的锚点方式。 */
const NAVH={n:0,pushed:0,hash:false,ignore:0,tabBase:null,timer:null};
function navLayers(){const L=[];if(!S().mode||UI.guideReplay)return L;
  if(UI.tab!=='home')L.push({k:'tab'});
  UI.stack.forEach(s=>L.push({k:'page',s}));
  SHEETS.forEach(s=>L.push({k:'sheet',s}));
  return L}
function navPush(n){for(let i=0;i<n;i++){NAVH.n++;let ok=false;
  if(!NAVH.hash){try{history.pushState({myz:NAVH.n},'');ok=true}catch(e){NAVH.hash=true}}
  if(!ok){try{location.hash='myz-'+NAVH.n}catch(e){}}
  NAVH.pushed++}}
function navSync(){NAVH.timer=null;const d=navLayers().length;
  if(d>NAVH.pushed)navPush(d-NAVH.pushed);
  else if(d<NAVH.pushed){const k=NAVH.pushed-d;NAVH.pushed-=k;NAVH.ignore+=k;try{history.go(-k)}catch(e){NAVH.ignore-=k}}}
function navSyncSoon(){if(!NAVH.timer)NAVH.timer=setTimeout(navSync,0)}
function navPop(){
  if(NAVH.ignore>0){NAVH.ignore--;return}
  if(NAVH.pushed<=0)return; /* 根页面：让浏览器自己处理（离开本页） */
  NAVH.pushed--;
  if(SHEETS.length){const s=SHEETS[SHEETS.length-1];closeSheet(s.el);navSyncSoon();return}
  if(UI.stack.length){back();return}
  if(UI.tab!=='home'){setTab('home');return}
}
window.addEventListener('popstate',navPop);
document.addEventListener('click',async e=>{const el=e.target.closest('[data-act]');if(!el||el.disabled)return;const f=ACT[el.dataset.act];if(!f){console.warn('no act',el.dataset.act);return}
  if(el.tagName==='A')e.preventDefault();
  try{await f(el,e)}catch(err){errToast(err)}});
document.addEventListener('input',e=>{const el=e.target.closest('[data-input]');if(el&&INPUT[el.dataset.input])try{INPUT[el.dataset.input](el,e)}catch(err){errToast(err)}});
document.addEventListener('change',e=>{const el=e.target.closest('[data-change]');if(el&&CHANGE[el.dataset.change])Promise.resolve().then(()=>CHANGE[el.dataset.change](el,e)).catch(errToast)});
/* ---------- 表单小部件 ---------- */
function fld(label,inner){return '<label class="f"><span>'+label+'</span>'+inner+'</label>'}
function inp(id,val,attrs){return '<input class="inp" id="'+id+'" value="'+esc(val==null?'':val)+'" '+(attrs||'')+'>'}
function moneyInp(id,cents,attrs){return inp(id,cents==null||cents===''?'':yuanF(cents).replace(/\.00$/,''),'inputmode="decimal" placeholder="0" '+(attrs||''))}
function sel(id,opts,val,attrs){return '<select class="inp" id="'+id+'" '+(attrs||'')+'>'+opts.map(o=>'<option value="'+esc(o[0])+'"'+(String(o[0])===String(val)?' selected':'')+'>'+esc(o[1])+'</option>').join('')+'</select>'}
function tog(id,on,attrs){return '<label class="toggle"><input type="checkbox" id="'+id+'" '+(on?'checked':'')+' '+(attrs||'')+'><i></i></label>'}
function val(id,root){const e=$('#'+id,root||topSheet()||document)||$('#'+id);return e?e.value.trim():''}
function chk(id,root){const e=$('#'+id,root||topSheet()||document)||$('#'+id);return !!(e&&e.checked)}
function readMoney(id,label,allowEmpty){const v=val(id);if(v===''&&allowEmpty)return null;if(v==='')return 0;const c=toCents(v);if(isNaN(c))throw new Error((label||'金额')+'格式不对，请输入数字，最多两位小数');return c}
function staffOpts(){return [['','不指定员工']].concat(all('staff').filter(s=>s.active).map(s=>[s.id,s.name+(s.title?'（'+s.title+'）':'')]))}
function staffOn(){return S().modules&&S().modules.staff}
/* 预约开关：老数据的 modules.seats（工位与预约）沿用为预约开关 */
function apptsOn(){const m=S().modules||{};return m.appts!==undefined?!!m.appts:m.seats!==false}
function mktOn(){return S().modules&&S().modules.marketing}
function custName(id){const c=D.customers[id];return c?c.name:'散客'}
function memberTags(c,noDemo){if(!c)return '<span class="tag gray">散客</span>';let s='';if(c.isMember)s+=memberExpired(c)?'<span class="tag bad">会员已过期</span>':'<span class="tag gold">会员</span>';else s+='<span class="tag gray">非会员</span>';if(c.isDemo&&!noDemo)s+='<span class="tag warn">演示</span>';return s}
function searchCustomers(q){q=(q||'').trim();const cs=all('customers');if(!q)return cs.sort((a,b)=>(b.lastVisit||b.createdAt||0)-(a.lastVisit||a.createdAt||0));
  const d=q.replace(/\D/g,'');return cs.filter(c=>(c.name||'').includes(q)||(d&&(c.phone||'').includes(d))||(d.length===4&&c.phone4===d)).sort((a,b)=>(b.lastVisit||0)-(a.lastVisit||0))}
function custCards(cid){return all('countCards').filter(c=>c.customerId===cid&&c.status==='active'&&c.remainingPaid+c.remainingGift>0)}
function custRow(c,act,extra){const cards=custCards(c.id);return '<div class="item tap" data-act="'+act+'" data-id="'+c.id+'"><div class="av">'+esc((c.name||'?').slice(0,1))+'</div><div class="grow"><div class="t tags"><span class="nm">'+esc(c.name||'未命名')+'</span>'+memberTags(c)+'</div><div class="d">'+esc(c.phone||'无手机号')+(c.lastVisit?' <span class="nw">· 最近 '+dstr(c.lastVisit)+'</span>':'')+'</div></div><div class="r">'+(c.isMember?'<div class="money" style="font-weight:600">'+money((c.principal||0)+(c.gift||0))+'</div>':'')+(cards.length?'<div class="small muted">次卡 '+sum(cards,x=>x.remainingPaid+x.remainingGift)+' 次</div>':'')+(extra||'')+'</div></div>'}

/* ---------- 第一次打开：4 步引导（替代原来的「选择模式」） ---------- */
VIEWS.guide=()=>{const n=UI.guideStep||1;const types=UI.guideTypes||storeTypes();const replay=!!UI.guideReplay;
  const dots='<div class="gdots">'+[1,2,3,4].map(i=>'<i class="'+(i===n?'on':'')+'"></i>').join('')+'</div>';
  const skip='<button class="btn sm ghost gskip" data-act="'+(replay?'guideDone':'pickMode')+'" data-mode="store">'+(replay?'关闭':'跳过')+'</button>';
  let h='<div class="guide"><div class="ghead"><img class="guidelogo" src="'+BRAND.logo+'" alt=""><div class="grow"><b>'+esc(BRAND.name)+'</b><div class="small muted">第 '+n+' 步 / 共 4 步</div></div>'+skip+'</div>'+dots;
  if(UI.guideMsg&&n===1)h+='<div class="banner info" id="guideMsg"><div class="grow">'+esc(UI.guideMsg)+'</div></div>';
  if(DB.mode!=='idb')h+='<div class="banner bad">⚠ 现在的打开方式不能保存数据（'+esc(DB.error)+'），可以试用，但关闭页面后会丢失。建议用 Chrome 或 Edge 打开。</div>';
  if(n===1)h+='<h1>你的店做哪些生意？</h1><p class="muted">可以多选，以后在「我的 → 更多设置 → 店铺类型」随时改。</p><div class="typegrid">'+STORE_TYPES.map(x=>'<button class="typeb '+(types.includes(x[0])?'on':'')+'" data-act="guideType" data-k="'+x[0]+'">'+x[1]+'</button>').join('')+'</div>';
  if(n===2){const ss=sorted('services').filter(x=>x.enabled);h+='<h1>确认价目</h1><p class="muted">按你选的类型准备了常见项目和价格，先看一眼；以后在「我的 → 服务项目」改成自己店的价格。</p><div class="card list">'+(ss.length?ss.map(x=>'<div class="item"><div class="grow t">'+esc(x.name)+'</div><div class="r money">'+money(x.price)+(x.memberPrice!=null?' <span class="small muted">会员 '+money(x.memberPrice)+'</span>':'')+'</div></div>').join(''):'<div class="empty">还没有项目</div>')+'</div>'}
  if(n===3)h+='<h1>开单在这里</h1><p class="muted">底部中间的圆形「收银」按钮：</p><div class="card gsteps"><div><span class="no">1</span>点「收银」</div><div><span class="no">2</span>在项目卡上点「＋」，可加多份</div><div><span class="no">3</span>点「去结账」，选现金、微信、支付宝或会员余额</div></div><p class="muted">工作台的橙色「开单」按钮也能进来；要给会员充值，点旁边的「会员充值」。</p>';
  if(n===4)h+='<h1>看今天赚了多少</h1><p class="muted">打开就是「工作台」，第一张卡就是<b>今日营业额</b>，旁边写着比昨天同一时间多还是少。点这张卡进入「账本」，看每天、每周、每月的数字。</p><div class="card gsteps"><div><span class="no">?</span>看不懂的数字，点旁边的「?」有解释和算式</div></div>';
  h+='<div class="gfoot">'+(n>1?'<button class="btn ghost" data-act="guideStep" data-d="-1">上一步</button>':'')+
    (n<4?'<button class="btn" data-act="guideStep" data-d="1">下一步</button>':(replay?'<button class="btn" data-act="guideDone">完成</button>':(S().demo?'<button class="btn ghost" data-act="guideReal">清除演示，录自己的店</button><button class="btn" data-act="pickMode" data-mode="store">先看演示数据</button>':'<button class="btn ghost" data-act="guideDemo">载入演示数据看看</button><button class="btn" data-act="pickMode" data-mode="store">开始使用</button>')))+'</div></div>';
  return {html:h}};
ACT.guideType=el=>{const t=new Set(UI.guideTypes||storeTypes());const k=el.dataset.k;if(t.has(k))t.delete(k);else t.add(k);UI.guideTypes=STORE_TYPES.map(x=>x[0]).filter(x=>t.has(x));render()};
ACT.guideStep=async el=>{const d=+el.dataset.d;let n=UI.guideStep||1;
  if(n===1&&d>0){const types=UI.guideTypes||storeTypes();if(!types.length)throw new Error('至少选一种');
    if(types.join()!==storeTypes().join()){if(S().demo&&!UI.guideReplay){await commit({clear:STORES.filter(s=>s!=='aiConfig'&&s!=='secure')});await loadDemoWithProgress('正在按店铺类型准备演示数据',types)}else await applyStoreTypes(types)}
    UI.guideMsg=''}
  UI.guideStep=Math.min(4,Math.max(1,n+d));render();window.scrollTo(0,0)};
ACT.guideDone=()=>{UI.guideReplay=false;UI.guideStep=1;UI.guideTypes=null;render()};
ACT.showGuide=()=>{UI.guideReplay=true;UI.guideStep=1;UI.guideTypes=null;render();window.scrollTo(0,0)};
ACT.guideReal=async()=>{await clearDemo();const st=clone(S());st.mode='store';await commit({put:{settings:[st]}});UI.guideStep=1;UI.guideTypes=null;UI.tab='home';UI.stack=[];render();toast('演示数据已清除，可以开始录自己店的数据了',3000)};
ACT.guideDemo=async()=>{const types=storeTypes();await commit({clear:STORES.filter(s=>s!=='aiConfig'&&s!=='secure')});await loadDemoWithProgress('正在载入演示数据',types);const st=clone(S());st.mode='store';await commit({put:{settings:[st]}});UI.guideStep=1;UI.tab='home';UI.stack=[];render()};
ACT.pickMode=async el=>{const st=clone(S());st.mode='store';await commit({put:{settings:[st]}});UI.tab='home';UI.stack=[];UI.guideStep=1;UI.guideTypes=null;UI.guideMsg='';UI.guideReplay=false;render()};

/* ---------- 工作台 ---------- */
function storeOpenOffset(){const m=/(\d{1,2}):(\d{2})/.exec(String((S().hours||'10:00-21:00')));return m?((+m[1])*3600+(+m[2])*60)*1000:10*3600000}
/* 演示数据 + 还没到开门时间：首页「今日」和账本日报改看昨天（真实数据今日为 0 就是 0） */
function demoUseYesterdayRef(){return !!(S().demo)&&now()<dayStart(now())+storeOpenOffset()}
function todayRange(){const f=dayStart(now());return demoUseYesterdayRef()?[f-86400000,f]:[f,f+86400000]}
/* 首页常用功能：可以自己增减（存在 settings.homeQuick） */
const QUICK_POOL=[['quickRedeem','次卡核销','ticket'],['newCustomer','新增客户','userplus'],['newAppt','预约登记','cal'],['goOrders','历史订单','list'],['addExpense','记支出','expense'],['goMarketing','客户营销','mega']];
function homeQuick(){const q=S().homeQuick;const pool=QUICK_POOL.filter(x=>(x[0]!=='newAppt'||apptsOn())&&(x[0]!=='goMarketing'||mktOn()));const ids=Array.isArray(q)?q:['quickRedeem','newCustomer','newAppt','goOrders'];return ids.map(id=>pool.find(x=>x[0]===id)).filter(Boolean)}
function miniTrend(f,yref){const days=[];for(let i=6;i>=0;i--){const d=new Date(f);const a=new Date(d.getFullYear(),d.getMonth(),d.getDate()-i).getTime(),z=new Date(d.getFullYear(),d.getMonth(),d.getDate()-i+1).getTime();days.push([a,Math.max(0,stats(a,z).received),'日一二三四五六'[new Date(a).getDay()]])}
  const mx=Math.max(1,...days.map(x=>x[1]));return '<div class="mtrend" aria-label="近7天营业额">'+days.map((x,i)=>'<span class="mb"><i style="height:'+Math.max(2,Math.round(x[1]*34/mx))+'px" class="'+(i===6?'cur':'')+'"></i><em>'+(i===6?(yref?'昨':'今'):x[2])+'</em></span>').join('')+'</div>'}
VIEWS.home=()=>{
  const st=S();const [f,t]=todayRange();const r=stats(f,t);const yref=demoUseYesterdayRef();
  const logo='<img class="logo" src="'+(st.logo||BRAND.logo)+'" alt="">';
  let h='';
  if(st.demo)h+='<div class="demostrip" '+(yref?'data-demo-ref="yesterday"':'')+'><span class="grow"><b>演示数据</b> · '+(yref?'还没开门，下面是昨天的数据供参考':'都是虚构的，正式用之前清除')+'</span><button class="btn sm ghost" data-act="clearDemoQuick">清除</button></div>';
  else if(yref)h+='<div class="banner info" data-demo-ref="yesterday"><div class="grow">还没开门，下面是昨天的数据供参考。</div></div>';
  h+='<div class="search hsearch">'+ic('search')+'<input id="homeQ" placeholder="搜会员：姓名 / 手机号 / 后4位" data-input="homeSearch" autocomplete="off"></div><div id="homeRes"></div>';
  /* 营业小卡：今日营业额 + 比昨天同时段 + 近 7 天迷你柱，点开进账本 */
  let cmp='';{const nw=now();const running=nw>=f&&nw<t;const pf=f-86400000;const pt=running?pf+(nw-f):f;const pr=stats(pf,pt);const d=r.received-pr.received;
    cmp=(pr.received||r.received)?'<span class="'+(d>=0?'up':'down')+'">'+(running?'比昨天同时段':'比前一天')+(d>=0?'多 ':'少 ')+money(Math.abs(d))+'</span>':'<span class="muted">昨天同时段也没有营业额</span>'}
  h+='<div class="card bizcard" data-act="tab" data-tab="ledger"><div class="bt">'+(yref?'昨日营业额':'今日营业额')+'<button class="qm" data-act="tip" data-k="revenue" aria-label="说明">?</button><span class="more">看账本 ›</span></div><div class="bl"><div class="bv money" data-stat="home.received">'+money(r.received)+'</div><div class="bc small" id="homeCmp">'+cmp+'</div></div>'+miniTrend(f,yref)+
   '<div class="b3"><div><b data-stat="home.orders">'+r.orderCount+'</b><span>订单</span></div><div><b data-stat="home.customers">'+r.customerCount+'</b><span>到店</span></div><div><b data-stat="home.newMembers">'+r.newMembers+'</b><span>新会员</span></div></div></div>';
  h+='<div class="bigbtns"><button class="bigb order" data-act="quickOrder"><span class="ic">'+ic('cash')+'</span><span><b>开单</b><em>点项目 → 收款</em></span></button><button class="bigb recharge" data-act="quickRecharge"><span class="ic">'+ic('wallet')+'</span><span><b>会员充值</b><em>选人 → 选活动</em></span></button></div>';
  const q=homeQuick();
  h+='<div class="cols hcols"><div><div class="card"><h3>常用功能<button class="more" data-act="editQuick">编辑</button></h3><div class="quick">'+q.map(x=>'<button data-act="'+x[0]+'"><span class="ic">'+ic(x[2])+'</span>'+x[1]+'</button>').join('')+'<button data-act="editQuick" class="addq"><span class="ic">'+ic('plus')+'</span>添加</button></div></div>';
  h+=remindCard();
  h+='</div><div>';
  if(apptsOn()){const ap=all('appointments').filter(a=>a.date===dstr(now())&&a.status==='booked').sort((a,b)=>a.time-b.time);
    h+='<div class="card"><h3>今日预约 · '+ap.length+' 个<button class="more" data-act="newAppt">＋ 登记</button></h3>'+(ap.length?'<div class="list">'+ap.map(apptRow).join('')+'</div>':'<div class="empty">今天还没有预约</div>')+'</div>'}
  h+='</div></div>';
  return {title:st.storeName,logo,right:'<button class="iconbtn" data-act="focusSearch" aria-label="搜索">'+ic('search')+'</button>',html:h};
};
ACT.clearDemoQuick=async()=>{const ok=await confirmBox({title:'清除演示数据',html:'会删除所有虚构的演示客户、订单、充值、次卡和演示员工；服务项目和价格保留，可以直接改成自己店的。',ok:'清除演示数据',danger:true});if(!ok)return;await clearDemo();UI.stack=[];render();toast('演示数据已清除，可以开始录自己店的数据了',3000)};
ACT.editQuick=()=>{const cur=homeQuick().map(x=>x[0]);const pool=QUICK_POOL.filter(x=>(x[0]!=='newAppt'||apptsOn())&&(x[0]!=='goMarketing'||mktOn()));
  const m=openSheet({title:'常用功能',body:'<p class="muted" style="margin-top:0">勾选要放在工作台的功能（开单、会员充值一直在上面）。</p><div class="list">'+pool.map(x=>'<label class="sw"><span>'+x[1]+'</span>'+tog('hq_'+x[0],cur.includes(x[0]),'data-k="'+x[0]+'"')+'</label>').join('')+'</div>',foot:'<button class="btn ghost" data-act="closeSheet">取消</button><button class="btn" data-act="saveQuick">保存</button>'})};
ACT.saveQuick=async el=>{const m=el.closest('.mask');const ids=$$('input[data-k]',m).filter(i=>i.checked).map(i=>i.dataset.k);const st=clone(S());st.homeQuick=ids;await commit({put:{settings:[st]}});closeSheet(m);toast('已保存');render()};
ACT.goMarketing=()=>{setTab('mine');go('marketing',{})};
function remindCard(){if(!mktOn())return '';const rm=reminders();const st=S();const bt=rm.bdToday;
  const rows=[];
  if(bt.length)rows.push(['gift','今天生日 · '+bt.length+' 位',bt.slice(0,3).map(c=>c.name).join('、')]);
  else if(rm.birthday.length)rows.push(['gift','近 7 天生日 · '+rm.birthday.length+' 位',rm.birthday.slice(0,3).map(c=>c.name).join('、')]);
  if(rm.low.length)rows.push(['wallet','余额不到 '+money(st.lowBalance||5000)+' · '+rm.low.length+' 位',rm.low.slice(0,3).map(c=>c.name).join('、')]);
  const other=rm.expire.length+rm.idle.length;if(!rows.length&&!other)return '';
  return '<div class="card"><h3>客户提醒<button class="more" data-act="goMarketing">全部 ›</button></h3><div class="list">'+rows.map(x=>'<div class="item tap" data-act="goMarketing"><span class="rico">'+ic(x[0])+'</span><div class="grow"><div class="t">'+x[1]+'</div><div class="d">'+esc(x[2])+'</div></div>'+ic('chev')+'</div>').join('')+(other?'<div class="small muted" style="padding-top:8px">另有 即将到期 '+rm.expire.length+' 位、久未到店 '+rm.idle.length+' 位，点「全部」查看</div>':'')+'</div></div>'}
function reminders(){const st=S();const cs=all('customers');const t=now();const ds=dayStart(t);
  const low=cs.filter(c=>{const b=(c.principal||0)+(c.gift||0);return c.isMember&&b>0&&b<(st.lowBalance||5000)});
  const expire=cs.filter(c=>c.isMember&&c.expireAt&&c.expireAt>=ds&&c.expireAt<ds+(st.expireRemindDays||30)*86400000);
  const birthday=cs.filter(c=>{if(!c.birthday)return false;const m=/\d{4}-(\d{2})-(\d{2})/.exec(c.birthday);if(!m)return false;for(let i=0;i<7;i++){const d=new Date(ds+i*86400000);if(d.getMonth()+1===+m[1]&&d.getDate()===+m[2])return true}return false});
  const bdToday=birthday.filter(c=>{const m=/\d{4}-(\d{2})-(\d{2})/.exec(c.birthday);const d=new Date(ds);return d.getMonth()+1===+m[1]&&d.getDate()===+m[2]});
  const idle=cs.filter(c=>c.lastVisit&&t-c.lastVisit>(st.noVisitDays||60)*86400000);
  return {low,expire,birthday,idle,bdToday};
}
function apptRow(a){const names=(a.serviceIds||[]).map(i=>D.services[i]?D.services[i].name:'').filter(Boolean).join('、');
  return '<div class="item appt"><div class="at">'+hm(a.time)+'</div><div class="grow"><div class="t wrap">'+esc(a.name||custName(a.customerId))+'</div><div class="d wrap">'+esc(names||'未选项目')+(a.staffId&&D.staff[a.staffId]?' · '+esc(D.staff[a.staffId].name):'')+' · 约'+(a.duration||0)+'分钟</div><div class="abtns"><button class="btn sm ghost" data-act="apptCancel" data-id="'+a.id+'">取消</button><button class="btn sm" data-act="apptArrive" data-id="'+a.id+'">到店开单</button></div></div></div>'}
INPUT.homeSearch=el=>{const q=el.value.trim();const box=$('#homeRes');if(!q){box.innerHTML='';return}const rs=searchCustomers(q).slice(0,8);
  box.innerHTML='<div class="card">'+(rs.length?'<div class="list">'+rs.map(c=>custRow(c,'openCustomer')).join('')+'</div>':'<div class="empty">没找到「'+esc(q)+'」<br><button class="btn sm sec" data-act="newCustomer" data-name="'+esc(q)+'" style="margin-top:8px">新增这个客户</button></div>')+'</div>'};
ACT.focusSearch=()=>{const i=$('#homeQ');if(i){i.focus();i.scrollIntoView({block:'center'})}};
ACT.openCustomer=el=>{closeAllSheets();go('customer',{id:el.dataset.id})};
ACT.quickOrder=()=>{UI.cashierTab='new';setTab('cashier')};
ACT.goOrders=()=>{UI.cashierTab='orders';setTab('cashier')};
ACT.quickRecharge=()=>pickCustomer({title:'会员充值 · 选择客户',onPick:id=>rechargeSheet(id)});
ACT.quickRedeem=()=>pickCustomer({title:'消费核销 · 选择会员',filter:c=>custCards(c.id).length>0,emptyText:'没有找到有剩余次数的会员',onPick:id=>redeemSheet(id)});

/* ---------- 选客户 ---------- */
function pickCustomer(o){
  const m=openSheet({title:o.title||'选择客户',body:'<div class="search">'+ic('search')+'<input id="pcQ" placeholder="姓名 / 手机号 / 后4位" data-input="pcSearch" autocomplete="off"></div>'+(o.allowGuest?'<button class="btn ghost block" data-act="pcGuest" style="margin-bottom:10px">按散客开单（不选会员）</button>':'')+'<div id="pcRes" class="list"></div><button class="btn sec block" data-act="pcNew" style="margin-top:12px">+ 新增客户</button>'});
  m._pc=o;renderPick(m,'');setTimeout(()=>{const i=$('#pcQ',m);if(i&&window.innerWidth>700)i.focus()},50);
}
function renderPick(m,q){const o=m._pc;let rs=searchCustomers(q);if(o.filter)rs=rs.filter(o.filter);rs=rs.slice(0,30);$('#pcRes',m).innerHTML=rs.length?rs.map(c=>custRow(c,'pcPick')).join(''):'<div class="empty">'+esc(o.emptyText||'没有找到客户')+'</div>'}
INPUT.pcSearch=el=>renderPick(el.closest('.mask'),el.value);
ACT.pcPick=el=>{const m=el.closest('.mask');const o=m._pc;closeSheet(m);o.onPick(el.dataset.id)};
ACT.pcGuest=el=>{const m=el.closest('.mask');const o=m._pc;closeSheet(m);o.onPick(null)};
ACT.pcNew=el=>{const m=el.closest('.mask');const o=m._pc;const q=$('#pcQ',m).value.trim();closeSheet(m);customerForm(null,{name:/\d/.test(q)?'':q,phone:/^\d+$/.test(q)?q:''},id=>o.onPick(id))};

/* ---------- 客户 ---------- */
VIEWS.customers=()=>{
  const fs=[['all','全部'],['member','会员'],['card','有次卡'],['guest','非会员']];
  let rs=searchCustomers(UI.custQ);
  if(UI.custFilter==='member')rs=rs.filter(c=>c.isMember);if(UI.custFilter==='guest')rs=rs.filter(c=>!c.isMember);if(UI.custFilter==='card')rs=rs.filter(c=>custCards(c.id).length);
  const h='<div class="search">'+ic('search')+'<input id="custQ" value="'+esc(UI.custQ)+'" placeholder="姓名 / 手机号 / 后4位" data-input="custSearch" autocomplete="off"></div><div class="tabs">'+fs.map(f=>'<button class="'+(UI.custFilter===f[0]?'on':'')+'" data-act="custFilter" data-f="'+f[0]+'">'+f[1]+'</button>').join('')+'</div><div class="card"><div class="list" id="custList">'+(rs.length?rs.map(c=>custRow(c,'openCustomer')).join(''):'<div class="empty">还没有客户，点右上角「+」新增</div>')+'</div></div><p class="muted small" style="text-align:center">共 '+rs.length+' 位客户</p>';
  return {title:'客户',html:h,right:'<button class="iconbtn" data-act="newCustomer" aria-label="新增客户">'+ic('plus')+'</button>'};
};
INPUT.custSearch=el=>{UI.custQ=el.value;const pos=el.selectionStart;render();const n=$('#custQ');n.focus();try{n.setSelectionRange(pos,pos)}catch(e){}};
ACT.custFilter=el=>{UI.custFilter=el.dataset.f;render()};
ACT.newCustomer=el=>customerForm(null,{name:el&&el.dataset?el.dataset.name||'':''},id=>{closeAllSheets();go('customer',{id})});
function customerForm(id,pre,after){
  const c=id?D.customers[id]:Object.assign({name:'',phone:'',gender:'',birthday:'',hairQuality:'',preference:'',note:'',consent:false},pre||{});
  const m=openSheet({title:id?'编辑客户':'新增客户',body:
    fld('姓名或昵称 *',inp('cfName',c.name,'placeholder="如：王姐、李先生" maxlength="30"'))+
    fld('手机号（选填，方便后4位查找）',inp('cfPhone',c.phone,'inputmode="tel" maxlength="20" placeholder="选填"'))+
    '<div class="grid2">'+fld('性别（选填）',sel('cfGender',[['','不填'],['女','女'],['男','男']],c.gender))+fld('生日（选填）','<input class="inp" type="date" id="cfBirth" value="'+esc(c.birthday||'')+'">')+'</div>'+
    fld('特点（选填）',inp('cfHair',c.hairQuality,'placeholder="如：发质细软、皮肤敏感"'))+
    fld('偏好（选填）',inp('cfPref',c.preference,'placeholder="如：喜欢短款、不要太薄"'))+
    fld('服务备注（选填）','<textarea class="inp" id="cfNote">'+esc(c.note||'')+'</textarea>')+
    '<div class="sw"><span>同意照片用于门店宣传<br><span class="small muted">只有勾选后，照片才能用于海报</span></span>'+tog('cfConsent',c.consent)+'</div>',
    foot:'<button class="btn ghost" data-act="closeSheet">取消</button><button class="btn" data-act="saveCustomer">保存</button>'});
  m._cid=id;m._after=after;
}
ACT.saveCustomer=async el=>{const m=el.closest('.mask');const id=m._cid;
  const name=val('cfName'),phone=val('cfPhone').replace(/[\s-]/g,'');
  if(!name)throw new Error('请填写姓名或昵称');
  if(phone&&!/^\d{5,20}$/.test(phone))throw new Error('手机号只能是数字');
  if(phone&&all('customers').some(c=>c.phone===phone&&c.id!==id))throw new Error('这个手机号已经有客户了');
  const c=id?clone(D.customers[id]):{id:uid(),isMember:false,principal:0,gift:0,totalSpent:0,createdAt:now(),lastVisit:null};
  Object.assign(c,{name,phone,phone4:phone4(phone),gender:val('cfGender'),birthday:val('cfBirth'),hairQuality:val('cfHair'),preference:val('cfPref'),note:val('cfNote'),consent:chk('cfConsent')});
  await commit({put:{customers:[c]}});const after=m._after;closeSheet(m);toast(id?'已保存':'客户已添加');render();if(after)after(c.id)};
VIEWS.customer=p=>{
  const c=D.customers[p.id];if(!c)return {title:'客户',html:'<div class="empty">客户不存在或已删除</div>'};
  const cards=all('countCards').filter(x=>x.customerId===c.id).sort((a,b)=>b.time-a.time);
  const tab=p.tab||'ledger';
  let h='<div class="card"><div class="row"><div class="av" style="width:52px;height:52px;font-size:20px">'+esc(c.name.slice(0,1))+'</div><div class="grow"><div style="font-size:19px;font-weight:700">'+esc(c.name)+'</div><div>'+memberTags(c)+(c.expireAt?'<span class="small muted">有效期至 '+dstr(c.expireAt)+'</span>':'')+'</div><div class="muted">'+esc(c.phone||'无手机号')+'</div></div><button class="iconbtn" data-act="custMore" data-id="'+c.id+'" aria-label="更多">⋯</button></div>'+
   '<div class="stats" style="margin-top:12px"><div class="stat"><div class="l">储值本金</div><div class="v money" data-stat="cust.principal">'+money(c.principal||0)+'</div></div><div class="stat"><div class="l">赠送金</div><div class="v money" data-stat="cust.gift" style="color:var(--gold)">'+money(c.gift||0)+'</div></div><div class="stat"><div class="l">累计消费</div><div class="v money">'+money(c.totalSpent||0)+'</div></div><div class="stat"><div class="l">最近到店</div><div class="v" style="font-size:16px">'+(c.lastVisit?dstr(c.lastVisit):'—')+'</div></div></div>'+
   '<div class="btns" style="margin-top:12px"><button class="btn" data-act="custOrder" data-id="'+c.id+'">开单</button><button class="btn sec" data-act="custRecharge" data-id="'+c.id+'">充值</button><button class="btn sec" data-act="custPackage" data-id="'+c.id+'">买次卡</button>'+(custCards(c.id).length?'<button class="btn sec" data-act="custRedeem" data-id="'+c.id+'">核销</button>':'')+'</div></div>';
  if(cards.length)h+='<div class="card"><h3>次卡</h3><div class="list">'+cards.map(k=>'<div class="item tap" data-act="cardDetail" data-id="'+k.id+'"><div class="grow"><div class="t">'+esc(k.name)+' '+(k.status==='refunded'?'<span class="tag gray">已退卡</span>':(k.expireAt&&k.expireAt<dayStart(now())?'<span class="tag bad">已过期</span>':''))+'</div><div class="d">'+esc(D.services[k.serviceId]?D.services[k.serviceId].name:'')+' · 付费剩 '+k.remainingPaid+'/'+k.paidTimes+' 次'+(k.giftTimes?' · 赠送剩 '+k.remainingGift+'/'+k.giftTimes+' 次':'')+(k.expireAt?' · 至 '+dstr(k.expireAt):'')+'</div></div><div class="r"><b class="big" style="font-size:22px" data-stat="card.remain">'+(k.remainingPaid+k.remainingGift)+'</b> 次</div></div>').join('')+'</div></div>';
  const tabs=[['ledger','流水'],['orders','订单'],['recharges','充值'],['photos','照片'],['info','资料']];
  h+='<div class="tabs grid3">'+tabs.map(t=>'<button class="'+(tab===t[0]?'on':'')+'" data-act="custTab" data-id="'+c.id+'" data-tab="'+t[0]+'">'+t[1]+'</button>').join('')+'</div><div class="card" id="custTabBody">';
  if(tab==='ledger'){const ls=all('ledger').filter(l=>l.customerId===c.id).sort((a,b)=>b.time-a.time);
    h+=ls.length?'<div class="list">'+ls.map(ledgerRow).join('')+'</div>':'<div class="empty">还没有余额或次数变动</div>'}
  if(tab==='orders'){const os=all('orders').filter(o=>o.customerId===c.id).sort((a,b)=>b.time-a.time);h+=os.length?'<div class="list">'+os.map(orderRow).join('')+'</div>':'<div class="empty">还没有消费记录</div>'}
  if(tab==='recharges'){const rs=all('recharges').filter(r=>r.customerId===c.id&&(r.kind==='balance'||r.kind==='package')).sort((a,b)=>b.time-a.time);h+=rs.length?'<div class="list">'+rs.map(r=>'<div class="item tap" data-act="rechargeDetail" data-id="'+r.id+'"><div class="grow"><div class="t">'+(r.kind==='package'?'买次卡 · '+esc(r.packageName):'储值充值'+(r.planName?' · '+esc(r.planName):''))+'</div><div class="d">'+tstr(r.time)+' · '+r.no+'</div></div><div class="r"><div class="money" style="font-weight:600">'+money(r.kind==='package'?r.amount:r.principal)+'</div>'+(r.kind==='balance'&&r.gift?'<div class="small" style="color:var(--gold)">送 '+money(r.gift)+'</div>':'')+(r.status==='refunded'?'<span class="tag gray">已退款</span>':'')+'</div></div>').join('')+'</div>':'<div class="empty">还没有充值记录</div>'}
  if(tab==='photos')h+='<div id="photoBox"><div class="empty">加载中…</div></div>';
  if(tab==='info')h+=[['性别',c.gender],['生日',c.birthday],['特点',c.hairQuality],['偏好',c.preference],['服务备注',c.note],['照片用于宣传',c.consent?'已同意':'未同意'],['建档时间',c.createdAt?tstr(c.createdAt):''],['成为会员',c.memberSince?tstr(c.memberSince):'']].map(x=>'<div class="kv"><span>'+x[0]+'</span><span>'+esc(x[1]||'—')+'</span></div>').join('')+'<button class="btn sec block" data-act="editCustomer" data-id="'+c.id+'" style="margin-top:10px">编辑资料</button>';
  h+='</div>';
  return {title:'客户详情',html:h,after:()=>{if(tab==='photos')renderPhotos(c.id)}};
};
const LTYPE={recharge:'充值',consume:'消费扣款',redeem:'计次核销',buy_package:'买次卡',refund_order:'订单退款',revoke_order:'撤销订单',revoke_redeem:'撤销核销',refund_recharge:'充值退款',refund_package:'退次卡',adjust:'余额调整',gift_count:'赠送次数',adjust_count:'次数调整',import:'旧账导入'};
function ledgerRow(l){const parts=[];
  if(l.principalDelta)parts.push('<span class="'+(l.principalDelta>0?'pos':'neg')+'">本金 '+(l.principalDelta>0?'+':'')+yuan(l.principalDelta)+'</span>');
  if(l.giftDelta)parts.push('<span class="'+(l.giftDelta>0?'pos':'neg')+'">赠送 '+(l.giftDelta>0?'+':'')+yuan(l.giftDelta)+'</span>');
  if(l.countDelta)parts.push('<span class="'+(l.countDelta>0?'pos':'neg')+'">'+(l.countDelta>0?'+':'')+l.countDelta+' 次</span>');
  const after=l.principalAfter!=null?'余额 本金'+yuan(l.principalAfter)+' / 赠送'+yuan(l.giftAfter):(l.countAfter!=null?'剩余 '+l.countAfter+' 次':'');
  return '<div class="item" data-ledger="'+l.type+'"><div class="grow"><div class="t">'+(LTYPE[l.type]||l.type)+(l.refNo?' <span class="small muted">'+l.refNo+'</span>':'')+'</div><div class="d">'+tstr(l.time)+' · '+esc(l.note||'')+'</div><div class="d">'+after+(l.cashRefund?' · 实退 '+money(l.cashRefund):'')+'</div></div><div class="r small" style="display:flex;flex-direction:column;align-items:flex-end">'+parts.join('')+'</div></div>'}
ACT.custTab=el=>{const v=curView();v.params.tab=el.dataset.tab;render()};
ACT.editCustomer=el=>customerForm(el.dataset.id);
ACT.custOrder=el=>{UI.cart=newCart();UI.cart.customerId=el.dataset.id;UI.cashierTab='new';setTab('cashier')};
ACT.custRecharge=el=>rechargeSheet(el.dataset.id);
ACT.custPackage=el=>packageSheet(el.dataset.id);
ACT.custRedeem=el=>redeemSheet(el.dataset.id);
ACT.custMore=el=>{const id=el.dataset.id;openSheet({title:'更多操作',body:'<div class="list menu">'+
  [['editCustomer','编辑资料'],['adjustBalance','余额调整（需填原因，记流水）'],['setExpire','设置会员有效期'],['delCustomer','删除客户']].map(x=>'<div class="item" data-act="'+x[0]+'" data-id="'+id+'"><div class="grow t">'+x[1]+'</div>'+ic('chev')+'</div>').join('')+'</div>'})};
ACT.adjustBalance=el=>{const id=el.dataset.id;closeAllSheets();const c=D.customers[id];
  const m=openSheet({title:'余额调整',body:'<div class="banner info">所有调整都会写入流水，不能无记录修改。当前本金 '+money(c.principal||0)+'，赠送 '+money(c.gift||0)+'。</div>'+fld('调整哪一项',sel('adjB',[['principal','储值本金'],['gift','赠送金']],'principal'))+fld('增加还是减少',sel('adjDir',[['1','增加'],['-1','减少']],'1'))+fld('金额（元）',moneyInp('adjAmt',''))+fld('原因（必填）',inp('adjReason','','placeholder="如：系统迁移补录、误操作更正"')),
   foot:'<button class="btn ghost" data-act="closeSheet">取消</button><button class="btn" data-act="doAdjust">确认调整</button>'});m._id=id};
ACT.doAdjust=async el=>{const m=el.closest('.mask');const amt=readMoney('adjAmt');if(!amt)throw new Error('请输入金额');const d=amt*(+val('adjDir'));const b=val('adjB');const reason=val('adjReason');if(!reason)throw new Error('请填写原因');
  if(!await confirmBox({html:(b==='gift'?'赠送金':'储值本金')+' '+(d>0?'增加 ':'减少 ')+money(Math.abs(d))+'<br>原因：'+esc(reason)}))return;
  await opAdjustBalance(m._id,b,d,reason);closeSheet(m);toast('已调整并记录流水');render()};
ACT.setExpire=el=>{const id=el.dataset.id;closeAllSheets();const c=D.customers[id];const m=openSheet({title:'会员有效期',body:fld('有效期至（留空表示长期有效）','<input type="date" class="inp" id="expD" value="'+(c.expireAt?dstr(c.expireAt):'')+'">'),foot:'<button class="btn ghost" data-act="closeSheet">取消</button><button class="btn" data-act="saveExpire">保存</button>'});m._id=id};
ACT.saveExpire=async el=>{const m=el.closest('.mask');const c=clone(D.customers[m._id]);const v=val('expD');c.expireAt=v?parseDate(v)+86400000-1:null;await commit({put:{customers:[c]}});closeSheet(m);toast('已保存');render()};
ACT.delCustomer=async el=>{const id=el.dataset.id;closeAllSheets();const c=D.customers[id];
  if((c.principal||0)+(c.gift||0)>0||custCards(id).length)throw new Error('该客户还有余额或次卡，请先退款或调整为 0 后再删除');
  const ok=await confirmBox({title:'删除客户',html:'确定删除「'+esc(c.name)+'」？客户资料和照片会被删除，历史订单和流水保留（显示原姓名）。<br><b>此操作不能恢复。</b>',input:'请输入「删除」确认',must:'删除',ok:'删除',danger:true});if(!ok)return;
  const ph=(await idbByIndex('photos','customerId',id)).map(p=>p.id);await commit({del:{customers:[id],photos:ph}});toast('已删除');back()};
