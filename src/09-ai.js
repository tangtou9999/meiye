/* ================= AI 接口与发型设计 ================= */
const AI_NOTE='AI 模拟参考图，实际效果由理发师根据顾客发质和发量确认';
function aiReady(){const a=AIC();return !!(a.baseUrl&&a.apiKey&&a.visionModel)}
function aiImgReady(){return aiReady()&&!!AIC().imageModel}
function aiChip(){return aiReady()?'<span class="aistate on" id="aiState">● AI 已配置</span>':'<span class="aistate" id="aiState">○ AI 未配置</span>'}
function fileToDataURL(file,max,q){return new Promise((res,rej)=>{const fr=new FileReader();fr.onerror=()=>rej(new Error('读取图片失败'));fr.onload=()=>{const img=new Image();img.onerror=()=>rej(new Error('这不是能识别的图片'));img.onload=()=>{let w=img.naturalWidth,h=img.naturalHeight;const s=Math.min(1,(max||1280)/Math.max(w,h));w=Math.round(w*s);h=Math.round(h*s);const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);res(c.toDataURL('image/jpeg',q||0.85))};img.src=fr.result};fr.readAsDataURL(file)})}
function dataURLtoBlob(u){const [h,b]=u.split(',');const mime=(/:(.*?);/.exec(h)||[])[1]||'image/png';const bin=atob(b);const a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return new Blob([a],{type:mime})}
/* ---------- 错误翻译成大白话 ---------- */
function aiErrText(kind,status){
  if(kind==='offline')return '这台设备现在没有联网，请联网后再试。';
  if(kind==='timeout')return '等了很久没有回应（超时）。可能是网络慢、需要翻墙，或者服务商太忙，请稍后再试。';
  if(kind==='network')return '这个服务商不允许网页直接调用（被浏览器的跨域限制拦住了），请换一个支持网页直接调用的接口。也可能是接口地址写错了或网络不通。';
  if(kind==='parse')return '服务商有回应，但内容格式看不懂。请确认接口是「OpenAI 兼容」格式。';
  if(status===401)return '密钥不对或已失效（401）。请检查密钥有没有复制完整、有没有过期。';
  if(status===403)return '没有权限（403）。这个密钥可能没开通该模型，或账户被限制。';
  if(status===404)return '找不到（404）。接口地址或模型名写错了。请核对服务商文档里的地址（通常以 /v1 结尾）和模型名。';
  if(status===429)return '请求太频繁或额度用完了（429）。请稍后再试，或检查账户余额。';
  if(status===400||status===422)return '服务商拒绝了这个请求（'+status+'）。可能是这个模型不支持图片，或者参数不被支持。';
  if(status>=500)return '服务商那边出错了（'+status+'），请稍后再试。';
  return '调用失败（状态码 '+status+'）。';
}
function aiErr(kind,status,detail){const e=new Error(aiErrText(kind,status));e.kind=kind;e.status=status;e.detail=detail||'';return e}
async function aiFetch(path,opt,timeoutMs){
  const a=AIC();if(!a.baseUrl)throw new Error('AI 未配置');
  if(navigator.onLine===false)throw aiErr('offline',0);
  const ctl=new AbortController();let timedOut=false;const tm=setTimeout(()=>{timedOut=true;ctl.abort()},timeoutMs||60000);
  let res;const headers=Object.assign({'Authorization':'Bearer '+a.apiKey},opt&&opt.headers||{});
  try{res=await fetch(a.baseUrl.replace(/\/+$/,'')+path,Object.assign({},opt,{headers,signal:ctl.signal}))}
  catch(e){clearTimeout(tm);throw aiErr(timedOut||e.name==='AbortError'?'timeout':'network',0,e.message)}
  clearTimeout(tm);
  if(!res.ok){let body='';try{body=(await res.text()).slice(0,300)}catch(e){}throw aiErr('http',res.status,body)}
  return res;
}
async function aiTest(){const res=await aiFetch('/models',{method:'GET'},20000);let j;try{j=await res.json()}catch(e){throw aiErr('parse',res.status)}
  const ids=(j&&Array.isArray(j.data))?j.data.map(x=>x.id):[];return {count:ids.length,hasVision:ids.includes(AIC().visionModel),hasImage:!AIC().imageModel||ids.includes(AIC().imageModel)}}
async function aiChat(content,sys,timeoutMs){const res=await aiFetch('/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:AIC().visionModel,temperature:0.4,messages:[{role:'system',content:sys},{role:'user',content}]})},timeoutMs||120000);
  let j;try{j=await res.json()}catch(e){throw aiErr('parse',res.status)}const txt=j&&j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content;if(typeof txt!=='string')throw aiErr('parse',res.status);return txt}
function parseJSONLoose(t){const i=t.indexOf('{'),j=t.lastIndexOf('}');if(i<0||j<i)return null;try{return JSON.parse(t.slice(i,j+1))}catch(e){return null}}
async function aiImage(photo,prompt){const fd=new FormData();fd.append('model',AIC().imageModel);fd.append('prompt',prompt);fd.append('n','1');fd.append('size','1024x1024');fd.append('image',dataURLtoBlob(photo),'photo.jpg');
  const res=await aiFetch('/images/edits',{method:'POST',body:fd},180000);let j;try{j=await res.json()}catch(e){throw aiErr('parse',res.status)}
  const d=j&&j.data&&j.data[0];if(!d)throw aiErr('parse',res.status);if(d.b64_json)return 'data:image/png;base64,'+d.b64_json;
  if(d.url){try{const r=await fetch(d.url);const b=await r.blob();return await new Promise(ok=>{const fr=new FileReader();fr.onload=()=>ok(fr.result);fr.readAsDataURL(b)})}catch(e){return d.url}}
  throw aiErr('parse',res.status)}
/* ---------- AI 设置页 ---------- */
VIEWS.aiSet=()=>{const a=AIC();return {title:'AI 接口设置',html:'<div class="card"><div class="row" style="margin-bottom:10px"><div class="grow">当前状态</div>'+aiChip()+'</div>'+
  '<p class="small muted">本软件不内置任何 AI 服务和密钥。请填写你自己在 AI 服务商开通的接口（需支持「OpenAI 兼容」格式、图片理解；生成效果图还需要支持图片编辑）。密钥只保存在这台设备的浏览器里，不写进软件文件，默认也不放进备份。</p>'+
  fld('接口地址（例如 https://服务商域名/v1）',inp('aiU',a.baseUrl,'placeholder="https://.../v1" autocomplete="off"'))+
  fld('密钥','<div class="row"><input class="inp grow" type="password" id="aiK" value="'+esc(a.apiKey||'')+'" autocomplete="off" placeholder="sk-..."><button class="btn sm ghost" data-act="aiEye">显示</button></div>')+
  fld('图片分析模型名（必填）',inp('aiV',a.visionModel,'placeholder="服务商提供的支持看图的模型名"'))+
  fld('图片生成/编辑模型名（选填，不填就不能出效果图）',inp('aiI',a.imageModel,'placeholder="服务商提供的图片编辑模型名"'))+
  '<div class="btns"><button class="btn" data-act="aiSave">保存</button><button class="btn sec" data-act="aiTestBtn">测试连接</button><button class="btn ghost" data-act="aiClear">清除密钥</button></div><div id="aiTestRes" style="margin-top:12px"></div></div>'+
  '<div class="card small muted" style="line-height:1.7">提醒：<br>· 照片会发送给你选的 AI 服务商处理，请先征得顾客同意。<br>· 有些服务商不允许网页直接调用（跨域限制），测试时会提示，请换一个支持的。<br>· AI 效果图只是模拟参考，实际效果由理发师根据发质和发量确认。</div>'}};
ACT.aiEye=el=>{const k=$('#aiK');k.type=k.type==='password'?'text':'password';el.textContent=k.type==='password'?'显示':'隐藏'};
function readAiForm(){const u=val('aiU',document);if(u&&!/^https?:\/\/\S+$/i.test(u))throw new Error('接口地址要以 http:// 或 https:// 开头');return {id:'main',baseUrl:u.replace(/\/+$/,''),apiKey:$('#aiK').value.trim(),visionModel:val('aiV',document),imageModel:val('aiI',document)}}
ACT.aiSave=async()=>{const a=readAiForm();await commit({put:{aiConfig:[a]}});toast(aiReady()?'已保存':'已保存（还缺地址、密钥或分析模型名，仍显示未配置）');render()};
ACT.aiClear=async()=>{if(!await confirmBox({text:'清除已保存的接口地址、密钥和模型名？',danger:true,ok:'清除'}))return;await commit({del:{aiConfig:['main']}});toast('已清除');render()};
ACT.aiTestBtn=async el=>{const a=readAiForm();await commit({put:{aiConfig:[a]}});const box=$('#aiTestRes');
  if(!aiReady()){box.innerHTML='<div class="banner warn">AI 未配置：请先填写接口地址、密钥和图片分析模型名。</div>';const s=$('#aiState');if(s)s.outerHTML=aiChip();return}
  box.innerHTML='<div class="banner info">正在连接…</div>';el.disabled=true;
  try{const r=await aiTest();box.innerHTML='<div class="banner info" style="background:var(--ok2);color:var(--ok)"><div class="grow"><b>✓ 连接成功。</b>服务商返回了 '+r.count+' 个模型。'+(r.count&&!r.hasVision?'<br>但列表里没找到你填的分析模型名，请核对。':'')+(r.count&&!r.hasImage?'<br>列表里没找到你填的图片模型名，请核对。':'')+'</div></div>'}
  catch(e){box.innerHTML='<div class="banner bad" id="aiErrMsg"><div class="grow"><b>连接失败：</b>'+esc(e.message)+(e.detail?'<div class="small" style="margin-top:4px;opacity:.75">服务商原话：'+esc(e.detail.slice(0,160))+'</div>':'')+'</div></div>'}
  finally{el.disabled=false}};
/* ---------- 发型设计中心 ---------- */
const AID={photos:{},prefs:{gender:'',length:'',bangs:'',curl:'',color:'不换',highlight:false,text:'',ref:null},analysis:null,raw:'',results:{},customerId:null,designId:null};
/* AI 设计草稿：照片、偏好、分析结果自动存在本机 drafts 表，刷新后恢复 */
let draftT=null;
function saveDraftSoon(){clearTimeout(draftT);draftT=setTimeout(saveDraftNow,300)}
async function saveDraftNow(){clearTimeout(draftT);const md=mode()||'store';const empty=!Object.keys(AID.photos).length&&!AID.analysis&&!AID.raw&&!AID.prefs.ref&&!AID.prefs.text&&!AID.customerId&&!['gender','length','bangs','curl'].some(k=>AID.prefs[k])&&AID.prefs.color==='不换'&&!AID.prefs.highlight;
  try{if(empty)await commit({del:{drafts:['draft_'+md]}});else await commit({put:{drafts:[{id:'draft_'+md,mode:md,time:now(),photos:AID.photos,prefs:AID.prefs,analysis:AID.analysis,raw:AID.raw,results:AID.results,customerId:AID.customerId,designId:AID.designId}]}})}catch(e){console.warn('草稿保存失败',e)}}
async function loadDraft(){resetAID();AID.customerId=null;try{const d=await idbGet('drafts','draft_'+(mode()||'store'));if(d){Object.assign(AID,{photos:d.photos||{},prefs:Object.assign(AID.prefs,d.prefs||{}),analysis:d.analysis||null,raw:d.raw||'',results:d.results||{},customerId:d.customerId&&D.customers[d.customerId]?d.customerId:null,designId:d.designId||null})}}catch(e){}}
function resetAID(){AID.photos={};AID.prefs={gender:'',length:'',bangs:'',curl:'',color:'不换',highlight:false,text:'',ref:null};AID.analysis=null;AID.raw='';AID.results={};AID.designId=null}
const ANGLES=[['front','正面','正对镜头，平视，露出额头和耳朵，光线均匀'],['left','左侧','身体不动，头向右转 90°，拍左侧轮廓'],['right','右侧','头向左转 90°，拍右侧轮廓'],['back','后面','背对镜头，拍后脑勺和发尾']];
VIEWS.aidesign=()=>({title:'AI 发型设计',html:designHtml('store')});
VIEWS.pdesign=()=>({title:'我的发型设计',html:designHtml('personal'),right:'<button class="iconbtn" data-act="aiNew" aria-label="重新开始">'+ic('plus')+'</button>'});
function chipGroup(key,opts){return '<div class="chips">'+opts.map(o=>'<button class="chip '+(AID.prefs[key]===o?'on':'')+'" data-act="aiPref" data-k="'+key+'" data-v="'+esc(o)+'">'+esc(o)+'</button>').join('')+'</div>'}
function designHtml(md){const ready=aiReady();let h='';
  h+='<div class="card"><div class="row"><div class="grow"><b>AI 发型设计中心</b><div class="small muted">拍照 → 选偏好 → AI 分析推荐 → 效果图 → 形象报告</div></div>'+aiChip()+'</div>'+
    (!ready?'<div class="banner warn" style="margin:10px 0 0" id="aiNotConfigured"><div class="grow"><b>AI 未配置。</b>还不能做脸型分析和效果图，软件不会给出任何假结果。照片可以先拍好。<br><button class="btn sm sec" data-act="go" data-view="aiSet" style="margin-top:6px">去设置 AI 接口</button></div></div>':'')+
    (md==='store'?'<div class="row" style="margin-top:10px"><div class="grow small">为谁设计：<b>'+(AID.customerId&&D.customers[AID.customerId]?esc(D.customers[AID.customerId].name):'未选择（可不选）')+'</b></div><button class="btn sm sec" data-act="aiPickCust">选客户</button></div>':'<div class="small muted" style="margin-top:8px">个人模式：照片和报告保存在这台设备上，不涉及任何门店数据。只有点「AI 分析/生成」时，照片才会发给你在设置里填写的 AI 服务商。</div>')+'</div>';
  h+='<div class="sec-title">① 照片采集（至少要正面）</div><div class="angles">'+ANGLES.map(a=>{const p=AID.photos[a[0]];return '<div class="angle">'+(p?'<img class="pv" src="'+p+'" alt=""><button class="delx" aria-label="删除照片" data-act="aiDelPhoto" data-a="'+a[0]+'">×</button>':faceSvg(a[0])+'<div class="an">'+a[1]+(a[0]==='front'?' *':'')+'</div><div class="tip">'+a[2]+'</div>')+
    '<div class="acts"><label class="btn sm">拍照<input type="file" accept="image/*" capture="user" class="hidden" data-change="aiPhoto" data-a="'+a[0]+'"></label><label class="btn sm sec">相册<input type="file" accept="image/*" class="hidden" data-change="aiPhoto" data-a="'+a[0]+'"></label></div></div>'}).join('')+'</div>';
  h+='<div class="sec-title">② 想要的风格（可不选，交给 AI 推荐）</div><div class="card">'+'<div class="small muted">性别</div>'+chipGroup('gender',['女士','男士'])+'<div class="small muted">长度</div>'+chipGroup('length',['短发','中长发','长发'])+'<div class="small muted">刘海</div>'+chipGroup('bangs',['要刘海','不要刘海'])+'<div class="small muted">卷直</div>'+chipGroup('curl',['直发','卷发','纹理烫'])+
    '<div class="grid2">'+fld('发色',sel('aiColor',['不换','自然黑','深棕','栗棕','亚麻','奶茶','雾霾灰','酒红','蓝黑'].map(x=>[x,x]),AID.prefs.color,'data-change="aiColor"'))+'<div class="sw" style="border:none"><span>挑染</span>'+tog('aiHl',AID.prefs.highlight,'data-change="aiHl"')+'</div></div>'+
    fld('文字描述（选填）','<textarea class="inp" id="aiText" data-input="aiText" placeholder="例如：想要显脸小、好打理的短发，不要太短">'+esc(AID.prefs.text)+'</textarea>')+
    '<div class="row"><div class="grow small">参考发型图：'+(AID.prefs.ref?'<img src="'+AID.prefs.ref+'" style="height:48px;border-radius:8px;vertical-align:middle"> <button class="btn sm ghost" data-act="aiDelRef">删除</button>':'未上传')+'</div><label class="btn sm sec">上传参考图<input type="file" accept="image/*" class="hidden" data-change="aiRef"></label></div></div>';
  h+='<div class="sec-title">③ AI 分析与推荐</div><div class="card"><button class="btn block" data-act="aiAnalyze" id="aiGo">'+(AID.analysis?'重新分析':'开始 AI 分析')+'</button><div id="aiOut">'+analysisHtml()+'</div></div>';
  return h}
function analysisHtml(){const a=AID.analysis;
  if(!a)return AID.raw?'<div class="banner warn" style="margin-top:10px">AI 回复的内容不是标准格式，原文如下：</div><pre style="white-space:pre-wrap;font-size:13px">'+esc(AID.raw)+'</pre>':'<p class="small muted" style="margin:10px 0 0">'+(aiReady()?'上传正面照后点「开始 AI 分析」。':'AI 未配置，这里不会显示任何分析结果。')+'</p>';
  let h='<div class="disclaimer" style="margin:10px 0">以下内容由你配置的 AI 生成，仅供参考。</div><div class="grid2">'+[['脸型',a.faceShape],['头型',a.headShape],['发量',a.hairVolume],['发际线',a.hairline],['当前长度',a.hairLength],['风格',a.style]].map(x=>'<div class="stat"><div class="l">'+x[0]+'</div><div style="font-weight:600">'+esc(x[1]||'—')+'</div></div>').join('')+'</div>';
  if(a.bangsAdvice||a.lengthAdvice)h+='<div class="kv"><span>刘海建议</span><span>'+esc(a.bangsAdvice||'—')+'</span></div><div class="kv"><span>长度建议</span><span>'+esc(a.lengthAdvice||'—')+'</span></div>';
  if(a.colors&&a.colors.length)h+='<div class="kv"><span>推荐发色</span><span>'+esc(a.colors.join('、'))+'</span></div>';
  (a.recommendations||[]).forEach((r,i)=>{const res=AID.results[i]||{};h+='<div class="card" style="background:var(--bg);margin-top:10px"><h3>'+(i===a.best?'<span class="tag gold">最佳推荐</span>':'')+esc(r.name||('方案'+(i+1)))+'</h3><div class="small">'+esc(r.desc||'')+'</div>'+(r.why?'<div class="small muted">为什么适合：'+esc(r.why)+'</div>':'')+(r.barberTips?'<div class="small"><b>理发师操作：</b>'+esc(r.barberTips)+'</div>':'')+(r.care?'<div class="small"><b>日常打理：</b>'+esc(r.care)+'</div>':'')+
    (res.front?'<div class="grid2" style="margin-top:8px"><div><div class="cmp" data-cmp><img src="'+AID.photos.front+'"><img class="after" src="'+res.front+'"><input type="range" min="0" max="100" value="50" data-input="cmpSlide" aria-label="剪前剪后对比"></div><div class="small muted">左：剪前　右：AI 模拟</div></div><div class="photos" style="grid-template-columns:1fr 1fr">'+['left','right','back'].filter(k=>res[k]).map(k=>'<div class="ph"><img src="'+res[k]+'"><span class="lb">'+({left:'左侧',right:'右侧',back:'后面'})[k]+'</span></div>').join('')+'</div></div><div class="disclaimer" style="margin-top:6px">'+AI_NOTE+'</div>':'')+
    (res.err?'<div class="banner bad" style="margin-top:8px">'+esc(res.err)+'</div>':'')+
    '<div class="btns" style="margin-top:8px"><button class="btn sm" data-act="aiGen" data-i="'+i+'">'+(res.front?'重新生成效果图':'生成效果图')+'</button>'+(res.front?'<button class="btn sm sec" data-act="aiGenAngles" data-i="'+i+'">多角度预览</button>':'')+'</div></div>'});
  if(a.careTips&&a.careTips.length)h+='<div class="kv" style="margin-top:8px"><span>打理建议</span><span>'+esc(a.careTips.join('；'))+'</span></div>';
  h+='<button class="btn block" data-act="aiReport" style="margin-top:12px">④ 生成个人形象报告</button>';return h}
INPUT.cmpSlide=el=>{const a=$('.after',el.closest('[data-cmp]'));a.style.clipPath='inset(0 0 0 '+el.value+'%)'};
ACT.aiNew=async()=>{if(!await confirmBox({text:'清空当前照片和结果，重新开始？（已保存的报告不受影响）'}))return;resetAID();AID.customerId=null;await saveDraftNow();render()};
ACT.aiPickCust=()=>pickCustomer({title:'为哪位客户设计',onPick:id=>{AID.customerId=id;saveDraftSoon();render()}});
ACT.aiPref=el=>{const k=el.dataset.k;AID.prefs[k]=AID.prefs[k]===el.dataset.v?'':el.dataset.v;$$('[data-k="'+k+'"]').forEach(b=>b.classList.toggle('on',b.dataset.v===AID.prefs[k]));saveDraftSoon()};
CHANGE.aiColor=el=>{AID.prefs.color=el.value;saveDraftSoon()};CHANGE.aiHl=el=>{AID.prefs.highlight=el.checked;saveDraftSoon()};INPUT.aiText=el=>{AID.prefs.text=el.value;saveDraftSoon()};
CHANGE.aiPhoto=async el=>{const f=el.files[0];if(!f)return;AID.photos[el.dataset.a]=await fileToDataURL(f,1280,0.85);await saveDraftNow();render()};
ACT.aiDelPhoto=el=>{delete AID.photos[el.dataset.a];saveDraftSoon();render()};
CHANGE.aiRef=async el=>{const f=el.files[0];if(!f)return;AID.prefs.ref=await fileToDataURL(f,800,0.8);await saveDraftNow();render()};
ACT.aiDelRef=()=>{AID.prefs.ref=null;saveDraftSoon();render()};
function notConfiguredSheet(what){openSheet({title:'AI 未配置',body:'<div style="font-size:16px;line-height:1.8">'+esc(what)+'需要接入支持图片分析'+(what.includes('效果图')?'和图片生成':'')+'的 AI 服务。<br>目前<b>没有配置</b>，所以不会生成任何结果，也不会用假图冒充。<br><br>请到「AI 接口设置」填写你自己的接口地址、密钥和模型名。</div>',foot:'<button class="btn ghost" data-act="closeSheet">知道了</button><button class="btn" data-act="go" data-view="aiSet">去设置</button>'})}
const AI_SYS='你是专业发型设计师。根据顾客照片做发型分析和推荐。只输出 JSON，不要其他文字。字段：faceShape 脸型, headShape 头型, hairVolume 发量, hairline 发际线, hairLength 当前头发长度, style 整体风格, bangsAdvice 刘海建议, lengthAdvice 长度建议, colors 推荐发色数组, recommendations 数组(3~5个，每个含 name 发型名, desc 描述, why 为什么适合, barberTips 理发师操作要点, care 日常打理, prompt 用于图片编辑的英文发型描述), best 最佳推荐的下标(数字), careTips 打理建议数组。全部用简体中文（prompt 除外）。';
ACT.aiAnalyze=async el=>{if(!aiReady())return notConfiguredSheet('脸型与发型分析');if(!AID.photos.front)throw new Error('请先上传正面照片');
  const p=AID.prefs;const want=[p.gender,p.length,p.bangs,p.curl,p.color!=='不换'?'发色：'+p.color:'',p.highlight?'想要挑染':'',p.text?'顾客描述：'+p.text:''].filter(Boolean).join('；');
  const content=[{type:'text',text:'请分析这位顾客并推荐发型。顾客偏好：'+(want||'无特别要求')+'。照片依次为：'+ANGLES.filter(a=>AID.photos[a[0]]).map(a=>a[1]).join('、')+(p.ref?'，最后一张是顾客上传的参考发型图':'')+'。'}];
  ANGLES.forEach(a=>{if(AID.photos[a[0]])content.push({type:'image_url',image_url:{url:AID.photos[a[0]]}})});if(p.ref)content.push({type:'image_url',image_url:{url:p.ref}});
  el.disabled=true;el.textContent='AI 正在分析，请稍候…';
  try{const txt=await aiChat(content,AI_SYS);const j=parseJSONLoose(txt);AID.results={};if(j&&Array.isArray(j.recommendations)){AID.analysis=j;AID.raw='';if(typeof j.best!=='number')j.best=0}else{AID.analysis=null;AID.raw=txt}saveDraftSoon();render()}
  catch(e){el.disabled=false;el.textContent='开始 AI 分析';$('#aiOut').innerHTML='<div class="banner bad" style="margin-top:10px">'+esc(e.message)+'</div>'}};
function genPrompt(r,angle){const p=AID.prefs;return 'Edit the hairstyle of the person in this photo. Keep the face, facial features, skin tone, expression and identity exactly the same; only change the hair. Target hairstyle: '+(r.prompt||r.name)+'.'+(p.color&&p.color!=='不换'?' Hair color: '+p.color+'.':'')+(p.highlight?' Add subtle highlights.':'')+(angle&&angle!=='front'?' Show the '+angle+' view of the same hairstyle.':'')+' Photorealistic salon photo.'}
ACT.aiGen=async el=>{if(!aiImgReady())return notConfiguredSheet('发型效果图');const i=+el.dataset.i;const r=AID.analysis.recommendations[i];el.disabled=true;el.textContent='生成中，可能要 1 分钟…';
  try{const img=await aiImage(AID.photos.front,genPrompt(r,'front'));AID.results[i]={front:img}}catch(e){AID.results[i]=Object.assign(AID.results[i]||{},{err:'效果图生成失败：'+e.message})}saveDraftSoon();render()};
ACT.aiGenAngles=async el=>{if(!aiImgReady())return notConfiguredSheet('多角度效果图');const i=+el.dataset.i;const r=AID.analysis.recommendations[i];el.disabled=true;el.textContent='生成中…';const res=AID.results[i];delete res.err;
  for(const k of ['left','right','back']){try{res[k]=await aiImage(AID.photos[k]||AID.photos.front,genPrompt(r,k))}catch(e){res.err='部分角度生成失败：'+e.message;break}}saveDraftSoon();render()};
/* ---------- 形象报告（画在 canvas 上，可存图/分享/打印） ---------- */
function loadImg(src){return new Promise(res=>{if(!src)return res(null);const i=new Image();i.onload=()=>res(i);i.onerror=()=>res(null);i.src=src})}
function wrap(g,text,maxW){const out=[];String(text||'').split('\n').forEach(par=>{let line='';for(const ch of par){if(g.measureText(line+ch).width>maxW&&line){out.push(line);line=ch}else line+=ch}out.push(line)});return out}
async function buildReport(d){const W=1080,P=56;const st=S();const isStore=d.mode==='store';const a=d.analysis;
  const imgs={orig:await loadImg(d.photos.front)};for(const k in d.results){for(const ang in d.results[k]){if(ang!=='err')imgs[k+'_'+ang]=await loadImg(d.results[k][ang])}}
  const logo=isStore&&st.logo?await loadImg(st.logo):null;
  const ops=[];let y=0;const add=(h,fn)=>{ops.push([y,fn]);y+=h};
  const cv=document.createElement('canvas');const g=cv.getContext('2d');
  const T=(t,x,yy,font,color,align)=>{g.font=font;g.fillStyle=color||'#2B2B2B';g.textAlign=align||'left';g.fillText(t,x,yy)};
  add(200,(g,y0)=>{g.fillStyle='#D04A7A';g.fillRect(0,y0,W,200);if(logo)g.drawImage(logo,P,y0+50,100,100);T(isStore?st.storeName:'个人形象诊断',logo?P+124:P,y0+92,'bold 44px sans-serif','#fff');T(isStore?'个人形象诊断报告':'AI 发型设计报告',logo?P+124:P,y0+146,'30px sans-serif','#fff');T(dstr(d.time)+(d.customerName?' · '+d.customerName:''),W-P,y0+146,'26px sans-serif','#fff','right')});
  add(40,()=>{});
  const colW=(W-P*2-30)/2;
  add(colW*4/3+60,(g,y0)=>{T('原始照片',P,y0+30,'bold 30px sans-serif');if(imgs.orig)drawCover(g,imgs.orig,P,y0+50,colW,colW*4/3);const bi=a.best||0;const bimg=imgs[bi+'_front'];T('最佳推荐：'+((a.recommendations[bi]||{}).name||''),P+colW+30,y0+30,'bold 30px sans-serif','#D04A7A');if(bimg){drawCover(g,bimg,P+colW+30,y0+50,colW,colW*4/3);aiBadge(g,P+colW+30,y0+50)}else{g.fillStyle='#F3EEEC';g.fillRect(P+colW+30,y0+50,colW,colW*4/3);T('未生成效果图',P+colW+30+colW/2,y0+50+colW*2/3,'26px sans-serif','#999','center')}});
  const bi=a.best||0;const angs=['left','right','back'].filter(k=>imgs[bi+'_'+k]);
  if(angs.length){const w=(W-P*2-40)/3;add(w*4/3+70,(g,y0)=>{T('多角度效果图',P,y0+40,'bold 30px sans-serif');angs.forEach((k,i)=>{drawCover(g,imgs[bi+'_'+k],P+i*(w+20),y0+60,w,w*4/3);aiBadge(g,P+i*(w+20),y0+60)})})}
  g.font='26px sans-serif';
  const sec=(title,lines)=>{const ls=[];lines.forEach(l=>wrap(g,l,W-P*2).forEach(x=>ls.push(x)));add(60+ls.length*40+10,(g,y0)=>{T(title,P,y0+44,'bold 32px sans-serif','#D04A7A');ls.forEach((l,i)=>T(l,P,y0+90+i*40,'26px sans-serif'))})};
  g.font='26px sans-serif';
  sec('脸型与风格分析',['脸型：'+(a.faceShape||'—')+'　头型：'+(a.headShape||'—'),'发量：'+(a.hairVolume||'—')+'　发际线：'+(a.hairline||'—')+'　当前长度：'+(a.hairLength||'—'),'整体风格：'+(a.style||'—')]);
  sec('刘海及长度对比',['刘海：'+(a.bangsAdvice||'—'),'长度：'+(a.lengthAdvice||'—')]);
  sec('推荐发色',[(a.colors||[]).join('、')||'—']);
  const recs=a.recommendations||[];
  sec('多款推荐发型',recs.map((r,i)=>(i===bi?'★ ':'· ')+(r.name||'')+'：'+(r.desc||'')));
  const thumbs=recs.map((r,i)=>imgs[i+'_front']).map((im,i)=>[im,i]).filter(x=>x[0]);
  if(thumbs.length>1){const w=(W-P*2-60)/4;add(w*4/3+30,(g,y0)=>thumbs.slice(0,4).forEach((x,k)=>{drawCover(g,x[0],P+k*(w+20),y0,w,w*4/3);aiBadge(g,P+k*(w+20),y0);T((recs[x[1]].name||'').slice(0,8),P+k*(w+20)+8,y0+w*4/3-12,'22px sans-serif','#fff')}))}
  sec('理发师操作参考',[(recs[bi]||{}).barberTips||'—']);
  sec('日常打理建议',(a.careTips&&a.careTips.length?a.careTips:[(recs[bi]||{}).care||'—']));
  add(140,(g,y0)=>{g.fillStyle='#FCEFD9';g.fillRect(P,y0+20,W-P*2,90);T('※ '+AI_NOTE,W/2,y0+75,'24px sans-serif','#8a5200','center')});
  if(isStore)add(60,(g,y0)=>T(st.storeName+(st.phone?' · '+st.phone:'')+(st.address?' · '+st.address:''),W/2,y0+30,'24px sans-serif','#888','center'));
  cv.width=W;cv.height=y+20;g.fillStyle='#fff';g.fillRect(0,0,W,cv.height);ops.forEach(o=>o[1](g,o[0]));
  return cv.toDataURL('image/jpeg',0.9)}
function aiBadge(g,x,y){g.save();g.font='bold 22px sans-serif';const t='AI 模拟参考';const w=g.measureText(t).width+20;g.fillStyle='rgba(0,0,0,.6)';g.fillRect(x+10,y+10,w,36);g.fillStyle='#fff';g.textAlign='left';g.fillText(t,x+20,y+36);g.restore()}
function drawCover(g,img,x,y,w,h){const r=Math.max(w/img.width,h/img.height);const sw=w/r,sh=h/r;g.drawImage(img,(img.width-sw)/2,(img.height-sh)/2,sw,sh,x,y,w,h)}
ACT.aiReport=async el=>{if(!AID.analysis)throw new Error('请先完成 AI 分析');el.disabled=true;el.textContent='正在生成报告…';
  const c=AID.customerId?D.customers[AID.customerId]:null;const md=mode();
  const d={id:AID.designId||uid(),time:now(),mode:md,customerId:md==='store'?AID.customerId:null,customerName:md==='store'&&c?c.name:'',photos:Object.assign({},AID.photos),prefs:clone(AID.prefs),analysis:AID.analysis,results:clone(AID.results)};
  try{d.report=await buildReport(d);AID.designId=d.id;saveDraftSoon();const puts={designs:[d]};
    if(md==='store'&&c){puts.photos=Object.keys(AID.photos).map(k=>({id:d.id+'_'+k,customerId:c.id,angle:k,img:AID.photos[k],time:d.time,source:'AI设计'}))}
    await commit({put:puts});showReport(d.id,d)}finally{el.disabled=false;el.textContent='④ 生成个人形象报告'}};
async function showReport(id,d){d=d||await idbGet('designs',id);if(!d||!d.report)throw new Error('报告不存在');
  openSheet({title:'形象报告',body:'<img src="'+d.report+'" style="width:100%;border-radius:12px" alt="形象报告"><div class="disclaimer" style="margin-top:8px">'+AI_NOTE+'</div>',foot:'<button class="btn ghost" data-act="rptSave" data-id="'+d.id+'">保存图片</button><button class="btn ghost" data-act="rptShare" data-id="'+d.id+'">分享</button><button class="btn" data-act="rptPrint" data-id="'+d.id+'">打印</button>'})}
ACT.rptSave=async el=>{const d=await idbGet('designs',el.dataset.id);download('形象报告_'+dstr(d.time)+'.jpg',dataURLtoBlob(d.report))};
ACT.rptShare=async el=>{const d=await idbGet('designs',el.dataset.id);const f=new File([dataURLtoBlob(d.report)],'形象报告.jpg',{type:'image/jpeg'});
  if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:'形象报告'})}catch(e){}}else{download('形象报告_'+dstr(d.time)+'.jpg',f);toast('这个浏览器不支持直接分享，已保存图片，可以从相册发给顾客')}};
ACT.rptPrint=async el=>{const d=await idbGet('designs',el.dataset.id);printHtml('<img src="'+d.report+'" style="width:100%">')};
ACT.openDesign=el=>showReport(el.dataset.id);
ACT.delDesign=async el=>{if(!await confirmBox({text:'删除这份报告？',danger:true,ok:'删除'}))return;await commit({del:{designs:[el.dataset.id]}});render()};
function designListHtml(ds){return ds.length?'<div class="list">'+ds.sort((a,b)=>b.time-a.time).map(d=>'<div class="item"><img src="'+(d.photos&&d.photos.front||'')+'" style="width:52px;height:68px;object-fit:cover;border-radius:8px"><div class="grow tap" data-act="openDesign" data-id="'+d.id+'" style="cursor:pointer"><div class="t">'+tstr(d.time)+'</div><div class="d">最佳：'+esc(((d.analysis.recommendations||[])[d.analysis.best||0]||{}).name||'')+'</div></div><button class="btn sm ghost" data-act="delDesign" data-id="'+d.id+'">删除</button></div>').join('')+'</div>':'<div class="empty">还没有生成过报告</div>'}
async function renderCustDesigns(cid){const ds=await idbByIndex('designs','customerId',cid);const b=$('#designBox');if(b)b.innerHTML=designListHtml(ds)+'<button class="btn sec block" data-act="aiForCust" data-id="'+cid+'" style="margin-top:10px">为TA做 AI 发型设计</button>'}
ACT.aiForCust=el=>{resetAID();AID.customerId=el.dataset.id;saveDraftSoon();go('aidesign',{})};
VIEWS.preports=()=>({title:'我的报告',html:'<div class="card" id="prBox"><div class="empty">加载中…</div></div>',after:async()=>{const ds=(await idbAll('designs')).filter(d=>d.mode==='personal');const b=$('#prBox');if(b)b.innerHTML=designListHtml(ds)}});
VIEWS.psettings=()=>({title:'设置',html:'<div class="card menu list">'+menuItem('go','ai','AI 接口设置',aiReady()?'已配置':'AI 未配置','data-view="aiSet"')+menuItem('pClearPhotos','image','清除我的照片和报告','从这台设备上删除')+menuItem('switchMode','swap','切换到门店经营模式','')+'</div><p class="small muted">个人模式不会显示任何门店客户和账本数据。照片保存在这台设备上；只有使用 AI 功能时，照片会发给你在设置里填写的 AI 服务商。</p>'});
ACT.pClearPhotos=async()=>{if(!await confirmBox({text:'删除个人模式下所有照片和报告？不能恢复。',danger:true,ok:'删除'}))return;const ds=(await idbAll('designs')).filter(d=>d.mode==='personal').map(d=>d.id);await commit({del:{designs:ds,drafts:['draft_personal']}});resetAID();toast('已删除');render()};
/* ---------- 客户照片 ---------- */
async function renderPhotos(cid){const ps=(await idbByIndex('photos','customerId',cid)).sort((a,b)=>b.time-a.time);const b=$('#photoBox');if(!b)return;const c=D.customers[cid];
  b.innerHTML='<div class="row" style="margin-bottom:10px"><div class="grow small muted">历史照片（'+ps.length+'）· 宣传授权：'+(c.consent?'<span class="tag ok">已同意</span>':'<span class="tag gray">未同意</span>')+'</div><label class="btn sm">+ 添加照片<input type="file" accept="image/*" class="hidden" data-change="addPhoto" data-id="'+cid+'"></label></div>'+
  (ps.length?'<div class="photos">'+ps.map(p=>'<div class="ph"><img src="'+p.img+'" alt=""><span class="lb">'+dstr(p.time)+' '+({front:'正面',left:'左侧',right:'右侧',back:'后面'}[p.angle]||esc(p.angle||''))+'</span><button class="del" data-act="delPhoto" data-id="'+p.id+'" data-c="'+cid+'" aria-label="删除照片">×</button></div>').join('')+'</div>':'<div class="empty">还没有照片</div>')}
CHANGE.addPhoto=async el=>{const f=el.files[0];if(!f)return;const img=await fileToDataURL(f,1280,0.85);const cid=el.dataset.id;
  const ang=await new Promise(res=>{const m=openSheet({title:'这张照片是',body:'<div class="chips">'+[['front','正面'],['left','左侧'],['right','右侧'],['back','后面'],['other','其他']].map(x=>'<button class="chip" data-act="phAng" data-v="'+x[0]+'">'+x[1]+'</button>').join('')+'</div>',onClose:()=>res(null)});m._res=res});
  if(!ang)return;await commit({put:{photos:[{id:uid(),customerId:cid,angle:ang,img,time:now(),source:'手动上传'}]}});toast('照片已保存');renderPhotos(cid)};
ACT.phAng=el=>{const m=el.closest('.mask');m._res(el.dataset.v);closeSheet(m)};
ACT.delPhoto=async el=>{if(!await confirmBox({text:'删除这张照片？不能恢复。',danger:true,ok:'删除'}))return;await commit({del:{photos:[el.dataset.id]}});toast('已删除');renderPhotos(el.dataset.c)};
/* ---------- AI 效果预览（V1.1.0：只在「我的」里有入口，显示「敬请期待」，不生成任何结果） ---------- */
const AI_KIND={hair:['发型','换个发型、发色看看效果'],beauty:['妆容','面部护理前后、妆容参考'],nail:['美甲','款式、颜色上手效果'],lash:['美睫','不同睫毛款式的效果']};
VIEWS.aiPreview=()=>{const ks=storeTypes();const cur=ks.includes(UI.aiKind)?UI.aiKind:ks[0];
  return {title:'AI 效果预览',html:'<div class="card"><div class="row"><div class="grow"><b style="font-size:17px">AI 效果预览</b><div class="small muted">按你的店铺类型准备</div></div><span class="tag gray" id="aiState">敬请期待</span></div>'+
  '<div class="chips" style="margin-top:12px">'+ks.map(k=>'<button class="chip '+(k===cur?'on':'')+'" data-act="aiKind" data-k="'+k+'">'+AI_KIND[k][0]+'</button>').join('')+'</div>'+
  '<p class="muted" style="margin:4px 0 12px">上线后可以：给顾客拍一张照片 → 选'+AI_KIND[cur][0]+'款式 → 看'+AI_KIND[cur][1].replace(/^.*?、/,'')+'。</p>'+
  '<div class="banner info"><div class="grow">这个功能<b>还在准备中</b>，现在不能生成，也<b>不会出现任何假的效果图</b>。开单、充值、账本都不受影响。</div></div>'+
  '<button class="btn block" disabled>生成效果图（敬请期待）</button></div>'}};
ACT.aiKind=el=>{UI.aiKind=el.dataset.k;render()};
