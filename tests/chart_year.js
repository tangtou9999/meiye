// 年报、月报图表在窄屏上坐标不重叠、不溢出
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');const os=require('os');
const HTML=process.env.MEIYE_HTML||'/workspace/meiye-app/meiye.html';
const W=+(process.argv[2]||390),H=+(process.argv[3]||844);
const SHOT='/workspace/meiye-app/screenshots-v1.1.0';
(async()=>{
const res=[];const ok=(n,c,d)=>{res.push({n,pass:!!c,d:d||''});if(!c)console.log('  ✗ ['+W+'] '+n+' '+(d||''))};
const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'cy-')),{executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files'],viewport:{width:W,height:H},timezoneId:'Asia/Saigon',locale:'zh-CN',deviceScaleFactor:2,isMobile:true,hasTouch:true});
const p=ctx.pages()[0];const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+HTML);await p.waitForFunction('window.__ready===true',null,{timeout:60000});
await p.click('[data-act="pickMode"][data-mode="store"]');await p.waitForTimeout(200);
await p.click('[data-act="tab"][data-tab="ledger"]');
for(const k of ['month','year']){
  await p.click('[data-act="ledRange"][data-v="'+k+'"]');await p.waitForTimeout(300);
  await p.screenshot({path:SHOT+'/chart_'+k+'_'+W+'x'+H+'.png'});
  const r=await p.evaluate((W)=>{
    const svg=document.querySelector('svg.chart');if(!svg)return {err:'no chart'};
    const box=svg.getBoundingClientRect();
    const ticks=[...svg.querySelectorAll('.xtick,.ytick')].map(t=>{const b=t.getBoundingClientRect();return {c:t.getAttribute('class'),text:t.textContent,left:b.left,right:b.right,top:b.top,bottom:b.bottom,fs:parseFloat(getComputedStyle(t).fontSize)}});
    const xt=ticks.filter(t=>/\bxtick\b/.test(t.c));
    const overlaps=[];for(let i=0;i<xt.length;i++)for(let j=i+1;j<xt.length;j++){if(!(xt[i].right+0.5<xt[j].left||xt[j].right+0.5<xt[i].left||xt[i].bottom<xt[j].top||xt[j].bottom<xt[i].top))overlaps.push(xt[i].text+'+'+xt[j].text)}
    const overflow=ticks.filter(t=>t.right>W+1||t.left<-1);
    const sw=document.documentElement.scrollWidth;
    const empty=/这段时间还没有数据/.test(document.querySelector('.main').innerText);
    const rec=(document.querySelector('[data-stat="received"]')||{}).textContent;
    return {n:xt.length,overlaps,overflow:overflow.map(t=>t.text+':'+Math.round(t.left)+'-'+Math.round(t.right)),sw,empty,rec,minFs:Math.min(...ticks.map(t=>t.fs)),labels:xt.map(t=>t.text),boxW:Math.round(box.width)};
  },W);
  ok(k+'报有图且有营业额',!r.err&&!r.empty&&r.n>0&&r.rec&&r.rec!=='¥0',JSON.stringify(r));
  ok(k+'报横轴标签互不重叠',!(r.overlaps&&r.overlaps.length),JSON.stringify(r.overlaps));
  ok(k+'报坐标不超出屏幕',!(r.overflow&&r.overflow.length)&&r.sw<=W+1,'overflow='+JSON.stringify(r.overflow)+' sw='+r.sw);
  ok(k+'报坐标字号 ≥11px',r.minFs>=11,'minFs='+r.minFs);
}
ok('控制台无报错',errs.length===0,errs.join('|'));
await ctx.close();const f=res.filter(r=>!r.pass);
console.log('[chart '+W+'x'+H+'] '+(res.length-f.length)+'/'+res.length+' 通过');
process.exit(f.length?1:0)})().catch(e=>{console.error(e);process.exit(2)});
