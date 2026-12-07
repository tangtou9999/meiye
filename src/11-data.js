/* ================= 数据备份与安全 ================= */
const BACKUP_APP='meiye-assistant';const BACKUP_FORMAT=1;
VIEWS.dataMgr=()=>{const st=S();const last=st.lastBackup?tstr(st.lastBackup):'从未备份';
  let h='<div class="banner bad"><div class="grow"><b>重要提醒：</b>所有数据只保存在<b>这台设备的这个浏览器</b>里，没有云端备份。<br>清理浏览器数据/缓存、卸载浏览器、换手机、手机丢失或损坏，都会导致数据丢失。<br>请至少每周导出一次备份，并把备份文件发到电脑或别的地方保存。</div></div>';
  h+='<div class="card"><h3>备份</h3><div class="muted small" style="margin-bottom:8px">上次备份：<span id="lastBk">'+last+'</span>'+(DB.mode==='idb'?' · 存储状态：<span id="persistState">检查中…</span>':'')+'</div><div class="btns"><button class="btn" data-act="backupFull">完整备份（含照片）</button><button class="btn sec" data-act="backupLight">轻量备份（不含照片）</button></div><p class="small muted">完整备份包含客户照片和 AI 报告图片，文件较大；轻量备份只含经营数据，文件小，方便经常备份。AI 密钥默认不放进备份。</p></div>';
  h+='<div class="card"><h3>从备份恢复</h3><p class="small muted">选择以前导出的 .json 备份文件。恢复前会先检查文件，并显示里面有多少数据，确认后才会覆盖当前数据。</p><label class="btn sec block">选择备份文件<input type="file" accept=".json,application/json" class="hidden" data-change="restoreFile" id="restoreInput"></label></div>';
  h+='<div class="card"><h3>导出表格（Excel 能打开）</h3><div class="btns"><button class="btn sec" data-act="expCustomers">客户资料</button><button class="btn sec" data-act="expMembers">会员余额与次卡</button><button class="btn sec" data-act="expAllOrders">全部订单</button></div></div>';
  h+='<div class="card"><h3>旧会员账本导入</h3><p class="small muted">方式一：下载模板，用 Excel/WPS 按模板填好后另存为 CSV，再导入。导入前逐条预览确认。<br>方式二：拍旧账本照片让 AI 识别（需要先配置 AI，识别结果必须人工核对确认）。</p><div class="btns"><button class="btn sec" data-act="impTemplate">下载模板</button><label class="btn sec">导入 CSV<input type="file" accept=".csv,text/csv" class="hidden" data-change="impCsv"></label><label class="btn sec" data-act="impImgCheck">拍照识别'+(aiReady()?'':'（AI 未配置）')+(aiReady()?'<input type="file" accept="image/*" class="hidden" data-change="impImg">':'')+'</label></div></div>';
  h+='<div class="card"><h3>清除数据</h3>'+(st.demo||all('customers').some(c=>c.isDemo)?'<button class="btn sec block" data-act="clearDemo" style="margin-bottom:10px">一键清除演示数据，开始正式使用</button>':'<p class="small muted">演示数据已清除。</p>')+'<button class="btn sec block" data-act="reloadDemo">重新载入演示数据</button><button class="btn danger block" data-act="clearAllData" style="margin-top:8px">一键清除所有数据</button><p class="small muted">清空前请先导出完整备份。</p></div>';
  return {title:'数据备份与安全',html:h,after:async()=>{const e=$('#persistState');if(!e)return;try{const p=navigator.storage&&navigator.storage.persisted?await navigator.storage.persisted():false;const est=navigator.storage&&navigator.storage.estimate?await navigator.storage.estimate():null;e.textContent=(p?'已申请长期保存':'浏览器可能在空间不足时清理')+(est?' · 已用 '+sizeText(est.usage||0):'')}catch(x){e.textContent='未知'}}}};
async function buildBackup(withPhotos,withKey){const data={};
  for(const s of STORES){if(LOCAL_ONLY.includes(s))continue;if(s==='aiConfig'&&!withKey)continue;if(!withPhotos&&(s==='photos'||s==='designs'))continue;data[s]=CACHED.includes(s)?all(s):await idbAll(s)}
  const counts={};for(const s in data)counts[s]=data[s].length;
  return {app:BACKUP_APP,format:BACKUP_FORMAT,appVersion:APP_VERSION,type:withPhotos?'full':'light',includesKey:!!withKey,exportedAt:new Date().toISOString(),storeName:S().storeName,counts,data}}
async function backupSheet(full){const b=await buildBackup(full,false);const json=JSON.stringify(b);const size=new Blob([json]).size;
  const m=openSheet({title:full?'完整备份（含照片）':'轻量备份（不含照片）',body:'<div class="card"><div class="kv"><span>客户</span><span>'+b.counts.customers+' 位</span></div><div class="kv"><span>订单</span><span>'+b.counts.orders+' 单</span></div><div class="kv"><span>流水</span><span>'+b.counts.ledger+' 条</span></div>'+(full?'<div class="kv"><span>照片</span><span>'+b.counts.photos+' 张</span></div><div class="kv"><span>AI 报告</span><span>'+b.counts.designs+' 份</span></div>':'')+'<div class="kv total"><span>文件大约</span><span data-stat="bk.size">'+sizeText(size)+'</span></div></div>'+
    (AIC().apiKey?'<label class="sw"><span>同时备份 AI 接口密钥<br><span class="small muted">不建议。备份文件被别人拿到会泄露密钥。</span></span>'+tog('bkKey',false)+'</label>':'')+'<p class="small muted">点「下载」后，文件会保存到手机/电脑的「下载」文件夹。请再把它转存到别的地方（如电脑、U 盘）。</p>',
    foot:'<button class="btn ghost" data-act="closeSheet">取消</button><button class="btn" data-act="doBackup">下载备份文件</button>'});m._full=full;m._json=json}
ACT.backupFull=()=>backupSheet(true);ACT.backupLight=()=>backupSheet(false);
ACT.doBackup=async el=>{const m=el.closest('.mask');let json=m._json;if(chk('bkKey')){json=JSON.stringify(await buildBackup(m._full,true))}
  const d=new Date();const name='美业助手备份_'+(m._full?'完整':'轻量')+'_'+dstr(d.getTime())+'_'+pad(d.getHours())+pad(d.getMinutes())+'.json';download(name,json,'application/json');
  const st=clone(S());st.lastBackup=now();await commit({put:{settings:[st]}});closeSheet(m);toast('备份文件已下载：'+name,3500);render()};
function validateBackup(b){const errs=[];
  if(!b||typeof b!=='object')return ['文件内容不是有效的备份'];
  if(b.app!==BACKUP_APP)errs.push('这不是本软件导出的备份文件');
  if(b.format!==BACKUP_FORMAT)errs.push('备份格式版本不支持（'+b.format+'）');
  if(!b.data||typeof b.data!=='object')errs.push('缺少数据部分');
  if(errs.length)return errs;
  for(const s of ['settings','customers','orders','ledger','recharges','services']){if(!Array.isArray(b.data[s]))errs.push('缺少「'+s+'」数据')}
  for(const s in b.data){if(!STORES.includes(s)||LOCAL_ONLY.includes(s)){errs.push('包含未知的数据表：'+s);continue}if(!Array.isArray(b.data[s])){errs.push(s+' 格式不对');continue}if(b.data[s].some(r=>!r||typeof r.id!=='string'))errs.push(s+' 里有记录缺少编号')}
  if(errs.length)return errs;
  const ints=v=>v==null||Number.isInteger(v);
  b.data.customers.forEach(c=>{if(!ints(c.principal)||!ints(c.gift)||(c.principal||0)<0||(c.gift||0)<0)errs.push('客户「'+c.name+'」余额不是有效的整数分')});
  b.data.orders.forEach(o=>{if(!Number.isInteger(o.payable))errs.push('订单 '+o.no+' 金额异常')});
  if(!b.data.settings.find(s=>s.id==='main'))errs.push('缺少门店设置');
  return errs.slice(0,8)}
CHANGE.restoreFile=async el=>{const f=el.files[0];el.value='';if(!f)return;let b;
  try{b=JSON.parse(await f.text())}catch(e){throw new Error('文件打不开：不是有效的 JSON 备份文件')}
  const errs=validateBackup(b);if(errs.length){openSheet({title:'备份文件检查未通过',body:'<div class="banner bad"><div class="grow">'+errs.map(esc).join('<br>')+'</div></div><p class="small muted">当前数据没有任何改动。</p>',foot:'<button class="btn" data-act="closeSheet">知道了</button>'});return}
  const c=s=>(b.data[s]||[]).length;const light=b.type==='light';
  const m=openSheet({title:'确认恢复',body:'<div class="card"><div class="kv"><span>门店</span><span>'+esc(b.storeName||'')+'</span></div><div class="kv"><span>备份时间</span><span>'+esc(tstr(Date.parse(b.exportedAt)||0))+'</span></div><div class="kv"><span>类型</span><span>'+(light?'轻量备份（不含照片）':'完整备份（含照片）')+'</span></div><div class="kv"><span>客户</span><span>'+c('customers')+'</span></div><div class="kv"><span>订单</span><span>'+c('orders')+'</span></div><div class="kv"><span>流水</span><span>'+c('ledger')+'</span></div>'+(light?'':'<div class="kv"><span>照片</span><span>'+c('photos')+'</span></div>')+'</div>'+
    '<div class="banner warn"><div class="grow">恢复会<b>覆盖</b>当前设备上的经营数据，不能撤回。'+(light?'<br>轻量备份不含照片：本机现有的照片和 AI 报告会保留不动。':'')+(b.includesKey?'<br>备份里含 AI 密钥，会一起恢复。':'<br>AI 接口设置保持本机现有的不变。')+'</div></div>',
    foot:'<button class="btn ghost" data-act="closeSheet">取消</button><button class="btn danger" data-act="doRestore">确认恢复</button>'});m._b=b};
ACT.doRestore=async el=>{const m=el.closest('.mask');const b=m._b;const light=b.type==='light';
  const clear=STORES.filter(s=>{if(LOCAL_ONLY.includes(s))return false;if(s==='aiConfig')return !!b.includesKey;if(light&&(s==='photos'||s==='designs'))return false;return true});
  const put={};for(const s in b.data){if(s==='aiConfig'&&!b.includesKey)continue;put[s]=b.data[s]}
  el.disabled=true;await commit({clear,put});await loadAll();closeAllSheets();UI.stack=[];UI.tab=S().mode==='personal'?'pdesign':'home';UI.cart=newCart();render();toast('恢复完成：客户 '+(b.data.customers||[]).length+' 位，订单 '+(b.data.orders||[]).length+' 单',3500)};
ACT.expCustomers=()=>{const rows=[['姓名','手机号','性别','生日','会员','储值本金','赠送金','累计消费','最近到店','发质','偏好','备注','同意宣传']];all('customers').forEach(c=>rows.push([c.name,c.phone,c.gender,c.birthday,c.isMember?'是':'否',yuanF(c.principal||0),yuanF(c.gift||0),yuanF(c.totalSpent||0),c.lastVisit?tstr(c.lastVisit):'',c.hairQuality,c.preference,c.note,c.consent?'是':'否']));download('客户资料_'+dstr(now())+'.csv',csv(rows),'text/csv')};
ACT.expMembers=()=>{const rows=[['姓名','手机号','储值本金','赠送金','有效期','次卡','付费剩余','赠送剩余','次卡未消耗金额']];all('customers').filter(c=>c.isMember).forEach(c=>{const ks=all('countCards').filter(k=>k.customerId===c.id&&k.status==='active');if(!ks.length)rows.push([c.name,c.phone,yuanF(c.principal),yuanF(c.gift),c.expireAt?dstr(c.expireAt):'长期','','','','']);ks.forEach(k=>rows.push([c.name,c.phone,yuanF(c.principal),yuanF(c.gift),c.expireAt?dstr(c.expireAt):'长期',k.name,k.remainingPaid,k.remainingGift,yuanF(k.price-k.consumedValue)]))});download('会员余额次卡_'+dstr(now())+'.csv',csv(rows),'text/csv')};
ACT.expAllOrders=()=>exportOrdersCsv(all('orders'),'全部订单_'+dstr(now())+'.csv');
ACT.impTemplate=()=>download('旧会员导入模板.csv',csv([['姓名','手机号','性别','生日','储值本金','赠送余额','备注'],['示例-王姐','13900000000','女','1985-06-01','300','30','旧账本第3页']]),'text/csv');
function parseCSV(text){text=text.replace(/^\ufeff/,'');const rows=[];let row=[],cur='',q=false;for(let i=0;i<text.length;i++){const ch=text[i];if(q){if(ch==='"'){if(text[i+1]==='"'){cur+='"';i++}else q=false}else cur+=ch}else{if(ch==='"')q=true;else if(ch===','){row.push(cur);cur=''}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cur);rows.push(row);row=[];cur=''}else cur+=ch}}if(cur||row.length){row.push(cur);rows.push(row)}return rows.filter(r=>r.some(x=>x.trim()))}
function importPreview(items,source){const exist=new Set(all('customers').map(c=>c.phone).filter(Boolean));
  items.forEach(it=>{it.errs=[];if(!it.name)it.errs.push('缺姓名');if(it.phone&&!/^\d{5,20}$/.test(it.phone))it.errs.push('手机号不对');if(it.phone&&exist.has(it.phone))it.errs.push('手机号已存在，跳过');if(isNaN(it.principal)||isNaN(it.gift))it.errs.push('金额格式不对');it.ok=!it.errs.length});
  const okN=items.filter(i=>i.ok).length;
  const m=openSheet({title:'导入预览（'+source+'）',body:'<p class="small muted">请逐条核对。打勾的会导入，余额作为「旧账导入」写入流水。</p><div class="scrollx"><table class="tb"><tr><th></th><th>姓名</th><th>手机号</th><th class="n">本金</th><th class="n">赠送</th><th>问题</th></tr>'+items.map((it,i)=>'<tr><td><input type="checkbox" data-imp="'+i+'" '+(it.ok?'checked':'disabled')+'></td><td>'+esc(it.name)+'</td><td>'+esc(it.phone)+'</td><td class="n">'+(isNaN(it.principal)?'?':yuan(it.principal))+'</td><td class="n">'+(isNaN(it.gift)?'?':yuan(it.gift))+'</td><td class="neg small">'+esc(it.errs.join('；'))+'</td></tr>').join('')+'</table></div>',
    foot:'<button class="btn ghost" data-act="closeSheet">取消</button><button class="btn" data-act="doImport">确认导入（'+okN+' 条）</button>'});m._items=items}
CHANGE.impCsv=async el=>{const f=el.files[0];el.value='';if(!f)return;const rows=parseCSV(await f.text());if(rows.length<2)throw new Error('文件里没有数据行');const hd=rows[0].map(x=>x.trim());const ix=n=>hd.indexOf(n);
  if(ix('姓名')<0)throw new Error('表头不对，请使用模板（第一行要有「姓名」）');
  const items=rows.slice(1).map(r=>{const g=n=>ix(n)>=0?(r[ix(n)]||'').trim():'';return {name:g('姓名'),phone:g('手机号').replace(/[\s-]/g,''),gender:g('性别'),birthday:g('生日'),principal:g('储值本金')?toCents(g('储值本金')):0,gift:g('赠送余额')?toCents(g('赠送余额')):0,note:g('备注')}});importPreview(items,'CSV')};
ACT.impImgCheck=(el,e)=>{if(!aiReady()){e.preventDefault();notConfiguredSheet('旧账本图片识别')}};
CHANGE.impImg=async el=>{const f=el.files[0];el.value='';if(!f)return;const img=await fileToDataURL(f,1600,0.85);toast('AI 识别中，请稍候…',4000);
  const txt=await aiChat([{type:'text',text:'这是一张理发店手写/打印的会员账本照片。请识别每位会员，输出 JSON：{"rows":[{"name":"姓名","phone":"手机号","principal":"储值余额(元)","gift":"赠送余额(元)","note":"备注"}]}，看不清的字段留空，不要编造。'},{type:'image_url',image_url:{url:img}}],'你是严谨的账本录入员，只输出 JSON。');
  const j=parseJSONLoose(txt);if(!j||!Array.isArray(j.rows))throw new Error('AI 没有返回可用的识别结果，请改用 CSV 模板导入');
  importPreview(j.rows.map(r=>({name:String(r.name||'').trim(),phone:String(r.phone||'').replace(/\D/g,''),principal:r.principal===''||r.principal==null?0:toCents(String(r.principal)),gift:r.gift===''||r.gift==null?0:toCents(String(r.gift)),note:'AI识别导入'+(r.note?'：'+r.note:'')})),'AI 识别，务必人工核对')};
ACT.doImport=async el=>{const m=el.closest('.mask');const items=m._items.filter((it,i)=>it.ok&&$('[data-imp="'+i+'"]',m).checked);if(!items.length)throw new Error('没有勾选要导入的记录');
  const t=now();const puts={customers:[],recharges:[],ledger:[]};
  items.forEach(it=>{const c={id:uid(),name:it.name,phone:it.phone,phone4:phone4(it.phone),gender:it.gender||'',birthday:it.birthday||'',isMember:it.principal+it.gift>0,memberSince:it.principal+it.gift>0?t:null,principal:it.principal,gift:it.gift,totalSpent:0,createdAt:t,lastVisit:null,note:it.note||'',consent:false};puts.customers.push(c);
    if(it.principal+it.gift>0){const lot={id:uid(),kind:'import',customerId:c.id,time:t,principal:it.principal,gift:it.gift,principalLeft:it.principal,giftLeft:it.gift,status:'active',note:'旧账导入'};puts.recharges.push(lot);puts.ledger.push(ledgerEntry({time:t,customerId:c.id,type:'import',principalDelta:it.principal,giftDelta:it.gift,principalAfter:it.principal,giftAfter:it.gift,note:'旧账本导入期初余额（不计入本期充值收入）'}))}});
  await commit({put:puts});closeSheet(m);toast('已导入 '+items.length+' 位客户');render()};
ACT.clearDemo=async()=>{const ok=await confirmBox({title:'清除演示数据',html:'将删除所有标为「演示」的客户、订单、充值、次卡、流水、预约和演示员工。<br>服务项目、充值活动、套餐会保留，你可以直接修改成自己店的。<br>门店名称会改为「我的门店」，请到门店信息里修改。',ok:'清除演示数据',danger:true});if(!ok)return;
  await clearDemo();toast('演示数据已清除');UI.stack=[];UI.tab='mine';go('storeSet',{})};
/* 一键清除所有数据：AI 密钥默认保留（可勾选一起删），门店切换密码（PIN）一起清除 */
function hasBizData(){return all('customers').length+all('orders').length+all('recharges').length+all('expenses').length>0}
ACT.goBackupFirst=()=>{closeAllSheets();UI.stack=[];if(mode()!=='store'){toast('请先切回门店经营模式再备份');return}setTab('mine');go('dataMgr',{})};
CHANGE.clrKey=el=>{UI.clrKey=el.checked};
ACT.clearAllData=async()=>{UI.clrKey=false;const ok=await confirmBox({title:'一键清除所有数据',html:'<b class="neg">会删除这台设备上的全部经营数据，删了找不回来。</b><div class="small" style="margin-top:8px">包括客户、订单、流水、照片、预约等；门店信息和项目价格恢复成默认。<b>门店切换密码（PIN）会一起清除。</b>AI 接口地址和密钥默认保留。</div>'+
  '<div class="banner warn" style="margin-top:10px"><div class="grow">建议先备份。<button class="btn sm sec" data-act="goBackupFirst" style="margin:8px 0 0">先去备份</button></div></div>'+
  '<div class="sw"><span>同时删除 AI 接口密钥</span>'+tog('clrKey',false,'data-change="clrKey"')+'</div>',input:'请输入「清空」两个字确认',must:'清空',ok:'确认清空',danger:true});if(!ok)return;
  const withKey=!!UI.clrKey;await clearAll(withKey);await loadAll();UI.stack=[];UI.cart=newCart();resetAID();AID.customerId=null;UI.ledgerOff=0;closeAllSheets();render();toast('已清空全部数据'+(withKey?'（含 AI 密钥）':''))};
/* 重新载入演示数据：会覆盖现有数据；AI 密钥和门店切换密码保留 */
ACT.reloadDemo=async()=>{const has=hasBizData();
  const ok=await confirmBox({title:'重新载入演示数据',html:(has?'<b class="neg">这台设备上现在有数据（客户 '+all('customers').length+' 位、订单 '+all('orders').length+' 单），载入演示数据会把它们全部覆盖删掉。</b><div class="banner warn" style="margin-top:10px"><div class="grow">建议先备份。<br><button class="btn sm sec" data-act="goBackupFirst" style="margin-top:6px">先去备份</button></div></div>':'')+
    '会装回「赫也造型」最近 12 个月的虚构演示数据（客户、订单、充值、次卡、支出等），手机上大约要几秒。AI 接口设置和门店切换密码会保留。',ok:has?'覆盖并载入':'载入',danger:has});if(!ok)return;
  closeAllSheets();await commit({clear:STORES.filter(s=>s!=='aiConfig'&&s!=='secure')});const md=mode();
  const ms=await loadDemoWithProgress('正在载入演示数据');const st=clone(S());st.mode='store';await commit({put:{settings:[st]}});
  UI.stack=[];UI.cart=newCart();resetAID();AID.customerId=null;UI.ledgerOff=0;UI.tab='home';render();toast('演示数据已载入：'+all('customers').length+' 位客户、'+all('orders').length+' 单，用时 '+(ms/1000).toFixed(1)+' 秒')};
