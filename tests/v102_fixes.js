// V1.0.2 五条建议改的截图与断言
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');const os=require('os');
const HTML=process.env.MEIYE_HTML||'/workspace/meiye-app/meiye.html';
const SHOT='/workspace/meiye-app/screenshots-v1.1.0';fs.mkdirSync(SHOT,{recursive:true});
const res=[];const ok=(n,c,d)=>{res.push({n,pass:!!c,d:d||''});if(!c)console.log('  ✗ '+n+' '+(d||''))};
async function launch(W,H,iso){
  const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'f102-')),{
    executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files'],
    viewport:{width:W,height:H},timezoneId:'Asia/Saigon',locale:'zh-CN',deviceScaleFactor:2,isMobile:true,hasTouch:true});
  if(iso){const ts=new Date(iso).getTime();await ctx.addInitScript(({ts})=>{
    const Real=Date;const Frozen=function Date(...a){if(!(this instanceof Frozen)){if(a.length===0)return new Real(ts).toString();return Real(...a)}if(a.length===0)return new Real(ts);return new Real(...a)};
    Frozen.now=()=>ts;Frozen.parse=Real.parse;Frozen.UTC=Real.UTC;Frozen.prototype=Real.prototype;window.Date=Frozen;},{ts});}
  const p=ctx.pages()[0];
  await p.goto('file://'+HTML);await p.waitForFunction('window.__ready===true',null,{timeout:60000});
  return {ctx,p};
}
(async()=>{
  // 1+2+3+4 at 360, current time (after open likely)
  let {ctx,p}=await launch(360,640);
  await p.click('[data-act="pickMode"][data-mode="store"]');await p.waitForTimeout(250);
  // #2 customers
  await p.click('[data-act="tab"][data-tab="customers"]');await p.waitForTimeout(250);
  await p.screenshot({path:SHOT+'/after_2_customers_360.png'});
  const tags=await p.evaluate((nominalW)=>{
    const rows=[...document.querySelectorAll('#custList .item, .card .item.tap')];
    const info=rows.slice(0,8).map(row=>{
      const tags=[...row.querySelectorAll('.tag')].map(t=>{
        const r=t.getBoundingClientRect();
        return {text:t.textContent.trim(),w:Math.round(r.width),h:Math.round(r.height),right:Math.round(r.right),clipped:t.scrollWidth>t.clientWidth+1,shrink:getComputedStyle(t).flexShrink};
      });
      const nm=row.querySelector('.nm');
      return {name:nm?nm.textContent:'',tags,nameEllipsis:nm&&getComputedStyle(nm).textOverflow==='ellipsis'};
    });
    const de=document.documentElement;
    return {info,overflow:Math.max(de.scrollWidth,document.body.scrollWidth)>nominalW+1,memberVisible:info.some(r=>r.tags.some(t=>t.text==='会员'&&!t.clipped&&t.w>20&&t.shrink==='0'))};
  },360);
  ok('客户列表无横向溢出',!tags.overflow);
  ok('会员标签完整可见且不压缩',tags.memberVisible,JSON.stringify(tags.info[0]));
  ok('有「会员」标签未被挤成省略号',tags.info.every(r=>r.tags.filter(t=>t.text==='会员'||t.text==='演示').every(t=>!t.clipped&&t.w>16)),JSON.stringify(tags.info.slice(0,3)));

  // #1 custom dates
  await p.click('[data-act="tab"][data-tab="ledger"]');await p.waitForTimeout(150);
  await p.click('[data-act="ledRange"][data-v="custom"]');await p.waitForTimeout(200);
  await p.evaluate(()=>{const a=new Date();const from=new Date(a.getFullYear(),a.getMonth()-8,1);
    document.getElementById('ledF').value=dstr(from.getTime());document.getElementById('ledT').value=dstr(dayStart(now())-86400000);});
  await p.click('[data-act="ledQuery"]');await p.waitForTimeout(300);
  await p.screenshot({path:SHOT+'/after_1_custom_360.png'});
  const ov=await p.evaluate((nominalW)=>{const de=document.documentElement,body=document.body;
    const sw=Math.max(de.scrollWidth,body.scrollWidth);const cw=de.clientWidth;const iw=innerWidth;
    const end=document.getElementById('ledT');const r=end?end.getBoundingClientRect():{right:0};
    return {sw,cw,iw,nominalW,endRight:Math.round(r.right),overflow:sw>nominalW+1||sw>cw+1||iw>nominalW+2||r.right>nominalW+1};},360);
  ok('自定义日期不撑宽页面',!ov.overflow,JSON.stringify(ov));

  // #4 chart font + ticks not covered (custom 9m has many bars; also week)
  const chart=await p.evaluate(()=>{
    const svg=document.querySelector('svg.chart');if(!svg)return {err:'no chart'};
    const vb=svg.viewBox.baseVal;const wr=svg.getBoundingClientRect();
    const scale=wr.width/vb.width;
    const texts=[...svg.querySelectorAll('text')].map(t=>{
      const r=t.getBoundingClientRect();const fs=parseFloat(t.getAttribute('font-size')||0)*scale;
      return {cls:t.getAttribute('class')||'',text:t.textContent,fs:+fs.toFixed(2),left:r.left,right:r.right,top:r.top,bottom:r.bottom,x:+t.getAttribute('x'),y:+t.getAttribute('y')};
    });
    const bars=[...svg.querySelectorAll('rect')].map(b=>{const r=b.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom}});
    const yticks=texts.filter(t=>t.cls==='ytick');
    const overlap=yticks.some(t=>bars.some(b=>!(t.right<=b.left+0.5||t.left>=b.right-0.5||t.bottom<=b.top+0.5||t.top>=b.bottom-0.5)));
    const small=texts.filter(t=>t.text.trim()&&t.fs<11);
    return {scale:+scale.toFixed(3),minFs:Math.min(...texts.filter(t=>t.text.trim()).map(t=>t.fs)),small,overlap,yticks:yticks.map(t=>({text:t.text,fs:t.fs,right:Math.round(t.right)})),firstBarLeft:bars[0]?Math.round(bars[0].left):null,lastYRight:yticks[0]?Math.round(yticks[0].right):null};
  });
  ok('自定义图坐标实际字号 ≥11px',chart.minFs>=11,JSON.stringify({minFs:chart.minFs,small:chart.small,scale:chart.scale}));
  ok('自定义图纵轴刻度不被柱子盖住',!chart.overlap,JSON.stringify(chart));
  await p.click('[data-act="ledRange"][data-v="week"]');await p.waitForTimeout(200);
  await p.click('[data-act="ledPrev"]');await p.waitForTimeout(200);
  await p.click('[data-act="ledPrev"]');await p.waitForTimeout(250);
  await p.screenshot({path:SHOT+'/after_4_chart_week_360.png'});
  const chart2=await p.evaluate(()=>{
    const svg=document.querySelector('svg.chart');const vb=svg.viewBox.baseVal;const wr=svg.getBoundingClientRect();const scale=wr.width/vb.width;
    const texts=[...svg.querySelectorAll('text')].map(t=>{const r=t.getBoundingClientRect();return {cls:t.getAttribute('class')||'',text:t.textContent,fs:parseFloat(t.getAttribute('font-size')||0)*scale,left:r.left,right:r.right,top:r.top,bottom:r.bottom}});
    const bars=[...svg.querySelectorAll('rect')].map(b=>{const r=b.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom}});
    const yticks=texts.filter(t=>t.cls==='ytick');
    const overlap=yticks.some(t=>bars.some(b=>!(t.right<=b.left+0.5||t.left>=b.right-0.5||t.bottom<=b.top+0.5||t.top>=b.bottom-0.5)));
    return {minFs:Math.min(...texts.filter(t=>t.text.trim()).map(t=>t.fs)),overlap};
  });
  ok('周报图坐标实际字号 ≥11px',chart2.minFs>=11,JSON.stringify(chart2));
  ok('周报图纵轴刻度不被柱子盖住',!chart2.overlap,JSON.stringify(chart2));

  // #3 clear confirm at 360x640
  await p.click('[data-act="tab"][data-tab="mine"]');await p.waitForTimeout(200);
  if(await p.locator('#btnClearAll').count())await p.click('#btnClearAll');
  else{await p.evaluate(()=>go('dataMgr',{}));await p.waitForTimeout(200);await p.click('[data-act="clearAllData"]')}
  await p.waitForTimeout(400);
  await p.screenshot({path:SHOT+'/after_3_clear_confirm_360.png'});
  const cf=await p.evaluate((H)=>{
    const inp=document.getElementById('cfmInput');const lab=document.getElementById('cfmLab');const sf=document.querySelector('.mask:last-child .sf');const sb=document.querySelector('.mask:last-child .sb');
    if(!inp)return {err:'no input'};
    const ir=inp.getBoundingClientRect(),fr=sf?sf.getBoundingClientRect():{top:H},sr=sb.getBoundingClientRect();
    const visible=ir.height>0&&ir.top>=sr.top-1&&ir.bottom<=Math.min(sr.bottom,fr.top,H)-1;
    return {visible,focused:document.activeElement===inp,ir:{top:Math.round(ir.top),bottom:Math.round(ir.bottom)},frTop:Math.round(fr.top),srBottom:Math.round(sr.bottom),H,banners:document.querySelectorAll('.mask .banner').length,text:(document.querySelector('.mask .sb')||{}).innerText};
  },640);
  ok('清除确认框输入框在 360×640 首屏可见，不被底栏挡住',cf.visible,JSON.stringify(cf));
  ok('弹出后输入框自动聚焦',cf.focused,JSON.stringify(cf));
  await p.click('[data-act="cfmNo"]');
  await ctx.close();

  // #4 also 375 week (reviewer size) and #1 390 custom
  ;({ctx,p}=await launch(375,667));
  await p.click('[data-act="pickMode"][data-mode="store"]');await p.waitForTimeout(200);
  await p.click('[data-act="tab"][data-tab="ledger"]');await p.click('[data-act="ledRange"][data-v="week"]');await p.waitForTimeout(200);
  await p.click('[data-act="ledPrev"]');await p.waitForTimeout(150);await p.click('[data-act="ledPrev"]');await p.waitForTimeout(250);
  await p.screenshot({path:SHOT+'/after_4_chart_375.png'});
  const c375=await p.evaluate(()=>{const svg=document.querySelector('svg.chart');const scale=svg.getBoundingClientRect().width/svg.viewBox.baseVal.width;
    const texts=[...svg.querySelectorAll('text')].map(t=>{const r=t.getBoundingClientRect();return {cls:t.getAttribute('class')||'',fs:parseFloat(t.getAttribute('font-size')||0)*scale,left:r.left,right:r.right,top:r.top,bottom:r.bottom,text:t.textContent}});
    const bars=[...svg.querySelectorAll('rect')].map(b=>b.getBoundingClientRect());
    const yticks=texts.filter(t=>t.cls==='ytick');
    const overlap=yticks.some(t=>bars.some(b=>!(t.right<=b.left+0.5||t.left>=b.right-0.5||t.bottom<=b.top+0.5||t.top>=b.bottom-0.5)));
    return {minFs:Math.min(...texts.filter(t=>t.text.trim()).map(t=>t.fs)),overlap};});
  ok('375 周报坐标字号 ≥11px 且刻度不被盖住',c375.minFs>=11&&!c375.overlap,JSON.stringify(c375));
  await ctx.close();

  ;({ctx,p}=await launch(390,844));
  await p.click('[data-act="pickMode"][data-mode="store"]');await p.waitForTimeout(200);
  await p.click('[data-act="tab"][data-tab="ledger"]');await p.click('[data-act="ledRange"][data-v="custom"]');await p.waitForTimeout(200);
  await p.evaluate(()=>{const a=new Date();const from=new Date(a.getFullYear(),a.getMonth()-8,1);
    document.getElementById('ledF').value=dstr(from.getTime());document.getElementById('ledT').value=dstr(dayStart(now())-86400000);});
  await p.click('[data-act="ledQuery"]');await p.waitForTimeout(300);
  await p.screenshot({path:SHOT+'/after_1_custom_390.png'});
  const ov390=await p.evaluate((n)=>{const de=document.documentElement;const sw=Math.max(de.scrollWidth,document.body.scrollWidth);const end=document.getElementById('ledT').getBoundingClientRect();
    return {sw,iw:innerWidth,endRight:end.right,overflow:sw>n+1||innerWidth>n+2||end.right>n+1};},390);
  ok('390 自定义日期不撑宽',!ov390.overflow,JSON.stringify(ov390));
  await ctx.close();

  // #5 before open home 360
  ;({ctx,p}=await launch(360,640,'2026-12-07T08:30:00+07:00'));
  await p.click('[data-act="pickMode"][data-mode="store"]');await p.waitForTimeout(300);
  await p.screenshot({path:SHOT+'/after_5_home_beforeopen_360.png'});
  const home=await p.evaluate((H)=>{
    const banners=document.querySelectorAll('.main .banner, .main .demostrip');
    const rec=document.querySelector('[data-stat="home.received"]');
    const rr=rec.getBoundingClientRect();
    const nav=64;
    return {bannerN:banners.length,bannerText:[...banners].map(b=>b.innerText).join(' | '),
      recTop:Math.round(rr.top),recBottom:Math.round(rr.bottom),visible:rr.top>=0&&rr.bottom<=H-nav-2,
      text:rec.textContent,merged:/还没开门/.test((banners[0]||{}).innerText||'')&&/演示/.test((banners[0]||{}).innerText||'')};
  },640);
  ok('开门前首页只有一条提示（演示+还没开门合并）',home.bannerN===1&&home.merged,JSON.stringify(home));
  ok('360×640 首屏能看到昨日实收',home.visible,JSON.stringify(home));
  await ctx.close();

  const fail=res.filter(r=>!r.pass);
  fs.writeFileSync(__dirname+'/result_v102_fixes.json',JSON.stringify({total:res.length,failed:fail,res},null,2));
  console.log('[v102 fixes] '+(res.length-fail.length)+'/'+res.length+' 通过');
  process.exit(fail.length?1:0);
})().catch(e=>{console.error(e);process.exit(2)});
