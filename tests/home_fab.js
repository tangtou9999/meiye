// V1.1.2：首页圆形收银键不压内容（首屏 + 滚到底；演示数据多 / 清空后数据少；常用功能默认 / 全部打开）
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');const os=require('os');
const HTML=process.env.MEIYE_HTML||'/workspace/meiye-app/meiye.html';const ORIGIN=process.argv[2]||'file';
const SHOT='/workspace/meiye-app/screenshots-v1.1.2';fs.mkdirSync(SHOT,{recursive:true});
const res=[];const ok=(n,c,d)=>{res.push({n,pass:!!c,d:d||''});if(!c)console.log('  ✗ '+n+' '+(d||''))};
(async()=>{
for(const [W,H] of [[360,640],[375,667],[390,844],[1440,900]])for(const mode of ['demo','clear'])for(const q of ['default','all']){
const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'hf-')),{executablePath:'/usr/bin/google-chrome',args:['--no-sandbox'],viewport:{width:W,height:H},timezoneId:'Asia/Saigon',isMobile:W<900,deviceScaleFactor:W<900?2:1});
const p=ctx.pages()[0];const url=ORIGIN==='http'?'http://127.0.0.1:8765/'+path.relative('/workspace/meiye-app',HTML):'file://'+HTML;
await p.goto(url);await p.waitForFunction('window.__ready===true',null,{timeout:60000});
await p.click('[data-act="pickMode"][data-mode="store"]');await p.waitForTimeout(600);
if(mode==='clear'){await p.evaluate(async()=>{await clearDemo()});await p.waitForTimeout(300)}
if(q==='all')await p.evaluate(async()=>{const s=S();s.homeQuick=QUICK_POOL.map(x=>x[0]);await commit({put:{settings:[s]}})});
await p.evaluate(()=>{UI.stack=[];setTab('home')});await p.waitForTimeout(300);
const tag=W+'x'+H+' '+mode+' '+q;
for(const st of ['top','bottom']){
  if(st==='bottom'){await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await p.waitForTimeout(200)}
  const r=await p.evaluate(()=>{const b=document.querySelector('.nav .center .bub').getBoundingClientRect();const nav=document.querySelector('.nav').getBoundingClientRect();
    const mobile=innerWidth<900;const visBottom=mobile?nav.top:innerHeight;const topbar=document.querySelector('.topbar').getBoundingClientRect().bottom;
    const rects=[];const w=document.createTreeWalker(document.querySelector('.main'),NodeFilter.SHOW_TEXT);let t;
    while(t=w.nextNode()){if(!t.textContent.trim())continue;const rg=document.createRange();rg.selectNodeContents(t);for(const r of rg.getClientRects())rects.push({n:t.textContent.trim().slice(0,8),r})}
    document.querySelectorAll('.main svg,.main img,.main .ic,.main .rico,.main .mtrend').forEach(e=>{const r=e.getBoundingClientRect();rects.push({n:'图标:'+(e.closest('button,.item,h3,.card')?.textContent||'').trim().slice(0,6),r})});
    const hits=[];for(const x of rects){const r=x.r;if(!r.width||!r.height)continue;
      const top=Math.max(r.top,topbar),bot=Math.min(r.bottom,visBottom);if(bot<=top)continue; // 只看露出来、没被顶栏/底栏盖住的部分
      if(r.left<b.right&&r.right>b.left&&top<b.bottom&&bot>b.top)hits.push(x.n)}
    const last=[...document.querySelectorAll('.main .card,.main .bigbtns')].pop().getBoundingClientRect();
    return {hits,bub:[b.left,b.top,b.right,b.bottom].map(Math.round),navTop:Math.round(nav.top),lastBottom:Math.round(last.bottom),visBottom:Math.round(visBottom),atBottom:Math.abs(scrollY+innerHeight-document.documentElement.scrollHeight)<2}});
  ok('['+tag+' '+(st==='top'?'首屏':'滚到底')+'] 收银键不压任何露出的文字/图标',r.hits.length===0,JSON.stringify(r.hits.slice(0,6))+' bub='+r.bub);
  if(st==='bottom')ok('['+tag+' 滚到底] 最后一块完整露在底栏上方',r.lastBottom<=r.visBottom,'last='+r.lastBottom+' vis='+r.visBottom);
  if(q==='default'&&mode==='demo'&&ORIGIN==='file')await p.screenshot({path:SHOT+'/home_'+W+'x'+H+'_'+(st==='top'?'首屏':'滚到底')+'.png'});
  if(q==='default'&&mode==='clear'&&ORIGIN==='file'&&st==='top')await p.screenshot({path:SHOT+'/home_'+W+'x'+H+'_清空后首屏.png'});
}
await ctx.close()}
const pass=res.filter(x=>x.pass).length;console.log('[home_fab '+ORIGIN+'] '+pass+'/'+res.length+' 通过');
fs.writeFileSync(__dirname+'/result_home_fab_'+ORIGIN+'.json',JSON.stringify(res,null,1));process.exit(pass===res.length?0:1)})();
