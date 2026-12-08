// V1.1.2：客户列表 / 充值选人 里，分隔点「·」不能孤零零落在行尾或行首
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');const os=require('os');
const HTML=process.env.MEIYE_HTML||'/workspace/meiye-app/meiye.html';
const SHOT='/workspace/meiye-app/screenshots-v1.1.2';fs.mkdirSync(SHOT,{recursive:true});
const res=[];const ok=(n,c,d)=>{res.push({n,pass:!!c,d:d||''});if(!c)console.log('  ✗ '+n+' '+(d||''))};
const scan=()=>{const bad=[];let n=0;
  const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let t;
  while(t=w.nextNode()){const s=t.textContent;let i=s.indexOf('·');if(i<0)continue;const host=t.parentElement;if(!host||!host.offsetParent&&getComputedStyle(host).position!=='fixed')continue;
    while(i>=0){n++;const r1=document.createRange();r1.setStart(t,i);r1.setEnd(t,i+1);const a=r1.getBoundingClientRect();
      // 找「·」前后最近的非空字符（可跨相邻文本节点，限同一行容器）
      const prevCh=s.slice(0,i).replace(/\s+$/,'');const nextCh=s.slice(i+1).replace(/^\s+/,'');
      let prevTop=null,nextTop=null;
      if(prevCh){const r=document.createRange();r.setStart(t,prevCh.length-1);r.setEnd(t,prevCh.length);prevTop=r.getBoundingClientRect().top}
      else{let p=t.previousSibling;while(p&&!(p.textContent||'').trim())p=p.previousSibling;if(p){const w2=document.createTreeWalker(p,NodeFilter.SHOW_TEXT);let tn=p.nodeType===3?p:null,x;if(!tn)while(x=w2.nextNode()){if(x.textContent.trim())tn=x}if(tn){const tx=tn.textContent.replace(/\s+$/,'');const r=document.createRange();r.setStart(tn,tx.length-1);r.setEnd(tn,tx.length);prevTop=r.getBoundingClientRect().top}}}
      if(nextCh){const k=s.indexOf(nextCh[0],i+1);const r=document.createRange();r.setStart(t,k);r.setEnd(t,k+1);nextTop=r.getBoundingClientRect().top}
      else{let p=t.nextSibling;while(p&&!(p.textContent||'').trim())p=p.nextSibling;if(p){const tn=p.nodeType===3?p:document.createTreeWalker(p,NodeFilter.SHOW_TEXT).nextNode();if(tn){const tx=tn.textContent;const k=tx.search(/\S/);const r=document.createRange();r.setStart(tn,k);r.setEnd(tn,k+1);nextTop=r.getBoundingClientRect().top}}}
      const lh=a.height||16;
      if(nextTop!=null&&nextTop>a.top+lh*0.5)bad.push('行尾孤立「·」：'+host.textContent.trim().slice(0,30));
      if(prevTop!=null&&a.top>prevTop+lh*0.5&&(nextTop==null||nextTop>a.top+lh*0.5))bad.push('行首孤立「·」：'+host.textContent.trim().slice(0,30));
      i=s.indexOf('·',i+1)}}
  return {n,bad}};
(async()=>{
for(const [W,H] of [[360,640],[375,667],[390,844],[1440,900]]){
const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'sp-')),{executablePath:'/usr/bin/google-chrome',args:['--no-sandbox'],viewport:{width:W,height:H},timezoneId:'Asia/Saigon',isMobile:W<900,deviceScaleFactor:2});
const p=ctx.pages()[0];await p.goto('file://'+HTML);await p.waitForFunction('window.__ready===true',null,{timeout:60000});
await p.click('[data-act="pickMode"][data-mode="store"]');await p.waitForTimeout(500);
await p.click('[data-act="tab"][data-tab="customers"]');await p.waitForTimeout(300);
let r=await p.evaluate(scan);ok('['+W+'] 客户列表：行首行尾无孤立分隔点（检查 '+r.n+' 个「·」）',r.n>0&&r.bad.length===0,r.bad.join(' | '));
if(W===360)await p.screenshot({path:SHOT+'/customers_360.png'});
await p.evaluate(()=>{UI.stack=[];setTab('home')});await p.click('[data-act="quickRecharge"]');await p.waitForTimeout(400);
r=await p.evaluate(scan);ok('['+W+'] 充值选人：行首行尾无孤立分隔点（检查 '+r.n+' 个「·」）',r.bad.length===0,r.bad.join(' | '));
await ctx.close()}
const pass=res.filter(x=>x.pass).length;console.log('[sep_check] '+pass+'/'+res.length+' 通过');process.exit(pass===res.length?0:1)})();
