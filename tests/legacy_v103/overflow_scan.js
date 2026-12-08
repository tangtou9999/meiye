// 横向溢出扫描：isMobile + deviceScaleFactor，和标称宽度比（不只比 innerWidth）
// 用法：MEIYE_HTML=... node overflow_scan.js [宽] [高]
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');const os=require('os');
const HTML=process.env.MEIYE_HTML||'/workspace/meiye-app/meiye.html';
const W=+(process.argv[2]||360),H=+(process.argv[3]||640);
const checkPageOverflow=()=>window.__checkOverflow=function(nominalW){
  const de=document.documentElement,body=document.body;
  const sw=Math.max(de.scrollWidth,body.scrollWidth);
  const cw=de.clientWidth,iw=window.innerWidth;
  const hits=[];
  if(sw>cw+1)hits.push('document.scrollWidth '+sw+'> clientWidth '+cw);
  if(sw>nominalW+1)hits.push('document.scrollWidth '+sw+'> 标称宽度 '+nominalW);
  if(iw>nominalW+2)hits.push('innerWidth '+iw+' 被撑到超过标称 '+nominalW);
  document.querySelectorAll('#app, #app *, .mask, .mask *').forEach(e=>{
    if(e.closest('#printArea,.scrollx,.tabs:not(.wrap):not(.grid3)'))return;
    const st=getComputedStyle(e);if(st.display==='none'||st.visibility==='hidden')return;
    const r=e.getBoundingClientRect();if(r.width<=0||r.height<=0)return;
    if(r.right>nominalW+1)hits.push((e.className||e.tagName||'').toString().slice(0,24)+' 右边缘 '+Math.round(r.right)+'>'+nominalW);
  });
  return {ok:hits.length===0,hits:hits.slice(0,8),sw,cw,iw,nominalW};
};
(async()=>{
  const res=[];const ok=(n,c,d)=>{res.push({n,pass:!!c,d:d||''});if(!c)console.log('  ✗ '+n+' '+(d||''))};
  const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'ov-')),{
    executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files'],
    viewport:{width:W,height:H},timezoneId:'Asia/Saigon',locale:'zh-CN',deviceScaleFactor:W<900?2:1,
    isMobile:W<900,hasTouch:W<900});
  const p=ctx.pages()[0];
  await p.goto('file://'+HTML);await p.waitForFunction('window.__ready===true',null,{timeout:60000});
  await p.click('[data-act="pickMode"][data-mode="store"]').catch(()=>{});await p.waitForTimeout(200);
  async function scan(name){
    const r=await p.evaluate((nominalW)=>{
      const de=document.documentElement,body=document.body;
      const sw=Math.max(de.scrollWidth,body.scrollWidth);
      const cw=de.clientWidth,iw=window.innerWidth;
      const hits=[];
      if(sw>cw+1)hits.push('scrollWidth '+sw+'> clientWidth '+cw);
      if(sw>nominalW+1)hits.push('scrollWidth '+sw+'> 标称宽度 '+nominalW);
      if(iw>nominalW+2)hits.push('innerWidth '+iw+' 被撑宽超过标称 '+nominalW);
      document.querySelectorAll('#app, #app *, .mask, .mask *').forEach(e=>{
        if(e.closest('#printArea'))return;
        if(e.closest('.scrollx, .tabs:not(.wrap):not(.grid3)')&&e!==e.closest('.scrollx, .tabs'))return;
        const st=getComputedStyle(e);if(st.display==='none'||st.visibility==='hidden')return;
        const r=e.getBoundingClientRect();if(r.width<=0||r.height<=0)return;
        if(r.right>nominalW+1.5)hits.push(((e.className&&e.className.toString)||e.tagName).toString().slice(0,28)+' 右边缘 '+Math.round(r.right)+'>'+nominalW);
      });
      return {ok:!hits.length,hits:hits.slice(0,8),sw,cw,iw};
    },W);
    ok(name+' 无横向溢出',r.ok,(r.hits||[]).join('；')||('sw='+r.sw+' cw='+r.cw+' iw='+r.iw));
    return r;
  }
  const views=await p.evaluate(()=>Object.keys(VIEWS).filter(v=>v!=='modeSelect'));
  for(const t of ['home','customers','cashier','ledger','mine']){await p.evaluate(t=>setTab(t),t);await p.waitForTimeout(150);await scan('tab:'+t)}
  await p.evaluate(()=>{UI.cashierTab='orders';setTab('cashier')});await p.waitForTimeout(150);await scan('历史订单');
  const cid=await p.evaluate(()=>(all('customers')[0]||{}).id);
  if(cid){for(const tb of ['ledger','orders','recharges','photos','designs','info']){await p.evaluate(([id,tb])=>{UI.stack=[];go('customer',{id,tab:tb})},[cid,tb]);await p.waitForTimeout(120);await scan('客户:'+tb)}}
  for(const v of views){try{await p.evaluate(v=>{UI.stack=[];go(v,{})},v);await p.waitForTimeout(80);await scan('view:'+v)}catch(e){}}
  await p.evaluate(()=>{UI.stack=[];setTab('ledger')});
  for(const k of ['today','week','month','year','custom']){
    await p.click('[data-act="ledRange"][data-v="'+k+'"]');await p.waitForTimeout(200);
    if(k==='custom'){await p.evaluate(()=>{const a=new Date();const from=new Date(a.getFullYear(),a.getMonth()-8,1);document.getElementById('ledF').value=dstr(from.getTime());document.getElementById('ledT').value=dstr(dayStart(now())-86400000);});await p.click('[data-act="ledQuery"]');await p.waitForTimeout(250)}
    await scan('账本:'+k);
    if(k!=='custom'){await p.click('[data-act="ledPrev"]');await p.waitForTimeout(200);await scan('账本:'+k+' 上一期')}
  }
  await ctx.close();
  const fail=res.filter(r=>!r.pass);
  fs.writeFileSync(__dirname+'/result_overflow_'+W+'.json',JSON.stringify({W,H,isMobile:W<900,total:res.length,failed:fail,res},null,2));
  console.log('[overflow '+W+'x'+H+' isMobile='+(W<900)+'] '+(res.length-fail.length)+'/'+res.length+' 通过');
  process.exit(fail.length?1:0);
})().catch(e=>{console.error(e);process.exit(2)});
