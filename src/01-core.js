'use strict';
const APP_VERSION='1.1.2';
/* 客单价口径（只改这一处）：'paid' = 营业额 ÷ 付了钱的单（不算 0 元次卡核销单）；'all' = 营业额 ÷ 全部订单 */
const AVG_TICKET_MODE='paid';
const DB_NAME='meiye_assistant_v1';
const DB_VER=2;
const STORES=['settings','aiConfig','categories','services','rechargePlans','packages','discounts','customers','countCards','orders','recharges','ledger','staff','appointments','expenses','photos','designs','meta','secure','drafts'];
/* secure（PIN）和 drafts（AI 设计草稿）只属于这台设备，不进备份 */
const LOCAL_ONLY=['secure','drafts'];
const CACHED=STORES.filter(s=>s!=='photos'&&s!=='designs'&&s!=='drafts');
const INDEXES={services:['categoryId','sort'],customers:['phone','phone4','name','lastVisit'],countCards:['customerId'],orders:['time','customerId','status'],recharges:['time','customerId'],ledger:['customerId','time','refId','type'],appointments:['date','status'],expenses:['date'],photos:['customerId'],designs:['customerId','time']};

/* ---------- 工具 ---------- */
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,8)}
/* CLOCK：生成演示数据时把「当前时间」拨到过去某一刻，让演示单据走和真实操作完全相同的业务函数 */
let CLOCK=null;
function now(){return CLOCK!=null?CLOCK:Date.now()}
function pad(n,l=2){return String(n).padStart(l,'0')}
function dstr(t){const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function tstr(t){const d=new Date(t);return dstr(t)+' '+pad(d.getHours())+':'+pad(d.getMinutes())}
function hm(t){const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes())}
function dayStart(t){const d=new Date(t);d.setHours(0,0,0,0);return d.getTime()}
function parseDate(s){if(!s)return null;const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s);if(!m)return null;return new Date(+m[1],+m[2]-1,+m[3]).getTime()}
/* 金额：内部全部是整数“分” */
function yuan(c){c=Math.round(c||0);const s=c<0?'-':'';c=Math.abs(c);const y=Math.floor(c/100),f=c%100;return s+y+(f?'.'+pad(f):'')}
function yuanF(c){c=Math.round(c||0);const s=c<0?'-':'';c=Math.abs(c);return s+Math.floor(c/100)+'.'+pad(c%100)}
function money(c){return '¥'+yuan(c)}
function negMoney(c){return '-¥'+yuan(c)}
function toCents(str){ // 字符串 → 分，不经过浮点
  if(str==null)return NaN;str=String(str).trim();if(str==='')return NaN;
  const m=/^(\d{1,9})(?:\.(\d{0,2}))?$/.exec(str);if(!m)return NaN;
  return parseInt(m[1],10)*100+parseInt(((m[2]||'')+'00').slice(0,2),10);
}
function rateText(r){ // 880 → 8.8折
  const v=r/100;return (Number.isInteger(v)?v:(r/100).toFixed(r%10?2:1).replace(/0$/,''))+'折'}
function applyRate(c,rate){return Math.round(c*rate/1000)} // 打折后四舍五入到分
function sum(a,f){return a.reduce((s,x)=>s+(f?f(x):x),0)}
function phone4(p){p=(p||'').replace(/\D/g,'');return p.slice(-4)}
function payName(m){return {cash:'现金',wechat:'微信',alipay:'支付宝',balance:'会员余额',card:'次卡'}[m]||m}
function download(name,blobOrText,type){
  const blob=blobOrText instanceof Blob?blobOrText:new Blob([blobOrText],{type:type||'application/octet-stream'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);
}
function sizeText(bytes){if(bytes<1024)return bytes+' 字节';if(bytes<1048576)return (bytes/1024).toFixed(1)+' KB';return (bytes/1048576).toFixed(2)+' MB'}
function csv(rows){return '\ufeff'+rows.map(r=>r.map(v=>{v=v==null?'':String(v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}).join(',')).join('\r\n')}
function sleep(ms){return new Promise(r=>setTimeout(r,ms))}

/* ---------- 图标 ---------- */
const IC={
home:'<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
users:'<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6"/><path d="M16 4a4 4 0 0 1 0 8M18 15c2.5.6 4 2.5 4 6"/>',
cash:'<rect x="2" y="6" width="20" height="13" rx="2"/><circle cx="12" cy="12.5" r="3"/><path d="M6 10v5M18 10v5"/>',
book:'<path d="M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/><path d="M8 9h6M8 13h6"/>',
me:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.5 3.5-7 8-7s8 2.5 8 7"/>',
search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
plus:'<path d="M12 5v14M5 12h14"/>',
order:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
wallet:'<path d="M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 7l12-4v4"/><circle cx="16" cy="13.5" r="1.5"/>',
ticket:'<path d="M3 8a2 2 0 0 0 0 4v4h18v-4a2 2 0 0 1 0-4V4H3z" transform="translate(0 2)"/><path d="M12 6v12" stroke-dasharray="2 2"/>',
userplus:'<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M19 8v6M16 11h6"/>',
magic:'<path d="M4 20L16 8M14 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM19 11l.7 1.3L21 13l-1.3.7L19 15l-.7-1.3L17 13l1.3-.7z"/>',
cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
store:'<path d="M3 9l2-5h14l2 5M4 9v11h16V9M3 9h18"/><path d="M9 20v-6h6v6"/>',
list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1"/>',
crown:'<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>',
gift:'<rect x="3" y="8" width="18" height="13" rx="1"/><path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1s6 1 6 1 6 2 6-1-4-3-6 1"/>',
staff:'<circle cx="12" cy="7" r="4"/><path d="M5 21v-2a7 7 0 0 1 14 0v2M12 11v4"/>',
chair:'<path d="M6 10V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v5M4 10h16v4H4zM6 14v7M18 14v7M9 18h6"/>',
mega:'<path d="M3 10v4h4l7 5V5L7 10zM18 8a5 5 0 0 1 0 8"/>',
ai:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9h6v6H9zM9 1v3M15 1v3M9 20v3M15 20v3M1 9h3M1 15h3M20 9h3M20 15h3"/>',
db:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
swap:'<path d="M7 7h13l-4-4M17 17H4l4 4"/>',
help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 1-1 1.7M12 17h.01"/>',
back:'<path d="M15 18l-6-6 6-6"/>',
chev:'<path d="M9 6l6 6-6 6"/>',
camera:'<path d="M3 8h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="13" r="4"/>',
image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
report:'<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h8M9 17h8"/>',
gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
expense:'<path d="M12 3v18M17 7H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6"/>',
face:'<ellipse cx="50" cy="52" rx="26" ry="32"/><path d="M24 44c2-22 50-22 52 0M38 48h4M58 48h4M44 66c4 3 8 3 12 0"/>'
};
function ic(n,cls){return '<svg class="'+(cls||'')+'" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(IC[n]||'')+'</svg>'}
function faceSvg(angle){
  const p={front:'<ellipse cx="50" cy="55" rx="24" ry="30"/><path d="M26 48c0-26 48-26 48 0M40 52h5M55 52h5M44 70c4 3 8 3 12 0M50 56v8"/>',
  left:'<path d="M60 25c-22 0-34 14-34 32 0 14 6 24 18 28l10 2 6-8 4-12-4-4 4-6c0-18-2-32-4-32z"/><path d="M40 50h4"/>',
  right:'<path d="M40 25c22 0 34 14 34 32 0 14-6 24-18 28l-10 2-6-8-4-12 4-4-4-6c0-18 2-32 4-32z"/><path d="M56 50h4"/>',
  back:'<ellipse cx="50" cy="52" rx="26" ry="32"/><path d="M30 40c10-8 30-8 40 0M50 22v20"/>'}[angle];
  return '<svg class="illus" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">'+p+'<path d="M30 95c4-8 12-10 20-10s16 2 20 10"/></svg>'}

/* ---------- 数据库 ---------- */
const DB={db:null,mode:'idb',error:''};
const D={}; // 内存缓存
CACHED.forEach(s=>D[s]={});
function openDB(){
  return new Promise((resolve)=>{
    let done=false;const fin=(ok,err)=>{if(done)return;done=true;if(!ok){DB.mode='memory';DB.error=err||'未知原因'}resolve(ok)};
    try{
      if(!('indexedDB' in window)||!window.indexedDB){fin(false,'这个浏览器不支持本地数据库');return}
      const req=indexedDB.open(DB_NAME,DB_VER);
      req.onupgradeneeded=()=>{const db=req.result;STORES.forEach(s=>{if(!db.objectStoreNames.contains(s)){const os=db.createObjectStore(s,{keyPath:'id'});(INDEXES[s]||[]).forEach(i=>os.createIndex(i,i,{unique:false}))}})};
      req.onsuccess=()=>{DB.db=req.result;DB.db.onversionchange=()=>{DB.db.close();toast('数据库在其他窗口升级，请刷新页面')};fin(true)};
      req.onerror=()=>fin(false,(req.error&&req.error.message)||'打开失败');
      req.onblocked=()=>fin(false,'数据库被其他窗口占用');
      setTimeout(()=>fin(false,'打开超时'),8000);
    }catch(e){fin(false,e.message)}
  });
}
function idbAll(store){
  if(DB.mode!=='idb')return Promise.resolve(Object.values(MEM_EXTRA[store]||{}));
  return new Promise((res,rej)=>{const r=DB.db.transaction(store).objectStore(store).getAll();r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
}
const MEM_EXTRA={photos:{},designs:{},drafts:{}};
function idbByIndex(store,index,val){
  if(DB.mode!=='idb')return Promise.resolve(Object.values(MEM_EXTRA[store]).filter(x=>x[index]===val));
  return new Promise((res,rej)=>{const r=DB.db.transaction(store).objectStore(store).index(index).getAll(val);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
}
function idbGet(store,id){
  if(DB.mode!=='idb')return Promise.resolve((CACHED.includes(store)?D[store]:MEM_EXTRA[store])[id]);
  return new Promise((res,rej)=>{const r=DB.db.transaction(store).objectStore(store).get(id);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
}
async function loadAll(){for(const s of CACHED){const rows=await idbAll(s);D[s]={};rows.forEach(r=>D[s][r.id]=r)}}
/* 批量模式：大批量生成演示数据时，先只改内存，结束后分块写入数据库（每块一个事务），避免几千个小事务把手机卡死 */
let BATCH=null;
function batchBegin(){BATCH={t:{},touch(s,id){(this.t[s]=this.t[s]||new Set()).add(id)}}}
async function batchFlush(onProgress){const b=BATCH;BATCH=null;if(!b)return;
  const jobs=[];for(const s in b.t){const src=CACHED.includes(s)?D[s]:MEM_EXTRA[s];b.t[s].forEach(id=>jobs.push([s,id,src[id]]))}
  if(DB.mode!=='idb')return;const CH=1500;
  for(let i=0;i<jobs.length;i+=CH){const part=jobs.slice(i,i+CH);const stores=[...new Set(part.map(j=>j[0]))];
    await new Promise((res,rej)=>{let tx;try{tx=DB.db.transaction(stores,'readwrite')}catch(e){rej(e);return}
      part.forEach(([s,id,r])=>{if(r)tx.objectStore(s).put(r);else tx.objectStore(s).delete(id)});
      tx.oncomplete=res;tx.onerror=()=>rej(tx.error||new Error('写入失败'));tx.onabort=()=>rej(tx.error||new Error('写入被中止（可能是存储空间不足）'))});
    if(onProgress)onProgress(Math.min(1,(i+CH)/jobs.length))}
}
function batchAbort(){BATCH=null}
/* 原子提交：一个事务里写入所有变化，成功后才更新内存 */
function commit(ch){
  const put=ch.put||{},del=ch.del||{},clear=ch.clear||[];
  const stores=Array.from(new Set([...Object.keys(put),...Object.keys(del),...clear]));
  const apply=()=>{clear.forEach(s=>{if(CACHED.includes(s))D[s]={};else MEM_EXTRA[s]={}});
    for(const s in put){const tgt=CACHED.includes(s)?D[s]:MEM_EXTRA[s];put[s].forEach(r=>tgt[r.id]=JSON.parse(JSON.stringify(r)))}
    for(const s in del){const tgt=CACHED.includes(s)?D[s]:MEM_EXTRA[s];del[s].forEach(id=>delete tgt[id])}};
  if(!stores.length)return Promise.resolve();
  if(BATCH){if(clear.length)return Promise.reject(new Error('批量模式不能清表'));apply();for(const s in put)put[s].forEach(r=>BATCH.touch(s,r.id));for(const s in del)del[s].forEach(id=>BATCH.touch(s,id));return Promise.resolve()}
  if(DB.mode!=='idb'){apply();return Promise.resolve()}
  return new Promise((res,rej)=>{
    let tx;try{tx=DB.db.transaction(stores,'readwrite')}catch(e){rej(e);return}
    clear.forEach(s=>tx.objectStore(s).clear());
    for(const s in put)put[s].forEach(r=>tx.objectStore(s).put(r));
    for(const s in del)del[s].forEach(id=>tx.objectStore(s).delete(id));
    tx.oncomplete=()=>{apply();res()};
    tx.onerror=()=>rej(tx.error||new Error('写入失败'));
    tx.onabort=()=>rej(tx.error||new Error('写入被中止（可能是存储空间不足）'));
  });
}
function all(store){return Object.values(D[store])}
function sorted(store){return all(store).sort((a,b)=>(a.sort||0)-(b.sort||0))}
function S(){return D.settings.main||{}}
function AIC(){return D.aiConfig.main||{}}
async function nextNo(prefix){
  const day=dstr(now()).replace(/-/g,'');const key='no_'+prefix+day;const m=D.meta[key]||{id:key,n:0};
  return {rec:{id:key,n:m.n+1},no:prefix+day+pad(m.n+1,3)};
}
