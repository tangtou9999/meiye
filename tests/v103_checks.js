// V1.0.3：年报横轴 1～12 不重叠；所有页面滚到底时末行在收银圆按钮上方
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');const os=require('os');
const HTML=process.env.MEIYE_HTML||'/workspace/meiye-app/meiye.html';
const SHOT='/workspace/meiye-app/screenshots-v1.1.0';fs.mkdirSync(SHOT,{recursive:true});
const SIZES=[[360,640],[375,667],[390,844],[1440,900]];
const res=[];const ok=(n,c,d)=>{res.push({n,pass:!!c,d:d||''});if(!c)console.log('  ✗ '+n+' '+(d||''))};
async function launch(W,H,iso){
  const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'f103-')),{
    executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files'],
    viewport:{width:W,height:H},timezoneId:'Asia/Saigon',locale:'zh-CN',
    deviceScaleFactor:W<900?2:1,isMobile:W<900,hasTouch:W<900});
  if(iso){const ts=new Date(iso).getTime();await ctx.addInitScript(({ts})=>{
    const Real=Date;const Frozen=function Date(...a){if(!(this instanceof Frozen)){if(a.length===0)return new Real(ts).toString();return Real(...a)}if(a.length===0)return new Real(ts);return new Real(...a)};
    Frozen.now=()=>ts;Frozen.parse=Real.parse;Frozen.UTC=Real.UTC;Frozen.prototype=Real.prototype;window.Date=Frozen;},{ts});}
  const p=ctx.pages()[0];
  await p.goto('file://'+HTML);await p.waitForFunction('window.__ready===true',null,{timeout:60000});
  return {ctx,p};
}
function measureScript(){
  return {
    yearChart(){
      const svg=document.querySelector('svg.chart');if(!svg)return {err:'no chart'};
      const ticks=[...svg.querySelectorAll('text.xtick')].map(t=>{
        const r=t.getBoundingClientRect();
        return {text:t.textContent.trim(),left:r.left,right:r.right,top:r.top,bottom:r.bottom,w:r.width,h:r.height};
      }).sort((a,b)=>a.left-b.left);
      const overlaps=[];
      for(let i=0;i<ticks.length-1;i++){
        const a=ticks[i],b=ticks[i+1];
        const gap=b.left-a.right;
        if(gap<0.5)overlaps.push({a:a.text,b:b.text,gap:+gap.toFixed(2),aRight:+a.right.toFixed(1),bLeft:+b.left.toFixed(1)});
      }
      const labels=ticks.map(t=>t.text);
      const want=[...Array(12)].map((_,i)=>String(i+1));
      return {labels,want,labelOk:JSON.stringify(labels)===JSON.stringify(want),overlaps,tickN:ticks.length,
        minGap:ticks.length>1?Math.min(...ticks.slice(0,-1).map((t,i)=>ticks[i+1].left-t.right)):null};
    },
    bubInfo(){
      const bub=document.querySelector('.nav button.center span.bub');
      if(!bub)return {hasBub:false};
      const r=bub.getBoundingClientRect();
      const st=getComputedStyle(bub);
      const raised=r.width>=40&&r.height>=40&&Math.abs(r.width-r.height)<8;
      return {hasBub:true,raised,top:r.top,bottom:r.bottom,left:r.left,right:r.right,w:r.width,h:r.height,marginTop:st.marginTop};
    },
    lastLine(raisedOnly){
      const main=document.querySelector('.main');
      const bub=document.querySelector('.nav button.center span.bub');
      if(!main)return {err:'no main'};
      if(!bub)return {err:'no bub'};
      const br=bub.getBoundingClientRect();
      const raised=br.width>=40&&br.height>=40&&Math.abs(br.width-br.height)<8;
      if(raisedOnly&&!raised)return {skipped:true,reason:'desktop no round button',bubTop:br.top};
      let maxBottom=-Infinity,last='';
      const walk=e=>{if(e.closest&&e.closest('details:not([open])')&&!e.closest('summary'))return;
        const st=getComputedStyle(e);
        if(st.display==='none'||st.visibility==='hidden')return;
        if(e===main){for(const c of e.children)walk(c);return}
        const r=e.getBoundingClientRect();
        if(r.width<=0||r.height<=0)return;
        // 只看内容节点的底边；父块若只是容器，用子孙
        const kids=[...e.children].filter(c=>{const s=getComputedStyle(c);const cr=c.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&cr.width>0&&cr.height>0});
        if(!kids.length){
          if(r.bottom>maxBottom){maxBottom=r.bottom;last=(e.innerText||e.textContent||e.tagName||'').trim().replace(/\s+/g,' ').slice(0,80)}
        }else{
          kids.forEach(walk);
          // 无文本容器也计入自身底边（卡片 padding 内已含在 rect 中）
        }
      };
      walk(main);
      const gap=br.top-maxBottom;
      return {ok:maxBottom<=br.top-0.5,gap:+gap.toFixed(2),lastBottom:+maxBottom.toFixed(2),bubTop:+br.top.toFixed(2),last,raised,H:innerHeight};
    }
  };
}
(async()=>{
  const ver=await (async()=>{
    const t=fs.readFileSync(HTML,'utf8');const m=t.match(/APP_VERSION='([^']+)'/);return m&&m[1];
  })();
  ok('版本号为 1.1.1',ver==='1.1.1','实际='+ver);

  for(const [W,H] of SIZES){
    const tag=W+'x'+H;
    let {ctx,p}=await launch(W,H);
    await p.click('[data-act="pickMode"][data-mode="store"]');await p.waitForTimeout(300);
    // 年报图
    await p.click('[data-act="tab"][data-tab="ledger"]');await p.waitForTimeout(150);
    await p.click('[data-act="ledRange"][data-v="year"]');await p.waitForTimeout(300);
    // 把图和「图中合计」滚到收银按钮上方
    await p.evaluate(()=>{
      const cap=document.querySelector('[data-stat="chart.sum"]');
      const card=cap?cap.closest('.card'):document.querySelector('svg.chart');
      const bub=document.querySelector('.nav button.center span.bub');
      if(!card)return;
      const br=bub?bub.getBoundingClientRect():{top:innerHeight-86,width:52,height:52};
      const raised=br.width>=40&&br.height>=40;
      const target=raised?br.top-8:innerHeight-8;
      const r=card.getBoundingClientRect();
      if(r.bottom>target)window.scrollBy(0,r.bottom-target);
      if(r.top<8)window.scrollBy(0,r.top-8);
    });
    await p.waitForTimeout(150);
    await p.screenshot({path:SHOT+'/'+tag+'_year_chart.png'});
    const yc=await p.evaluate(()=>(({yearChart})=>yearChart())( {yearChart:()=>{
      const svg=document.querySelector('svg.chart');if(!svg)return {err:'no chart'};
      const ticks=[...svg.querySelectorAll('text.xtick')].map(t=>{
        const r=t.getBoundingClientRect();
        return {text:t.textContent.trim(),left:r.left,right:r.right};
      }).sort((a,b)=>a.left-b.left);
      const overlaps=[];
      for(let i=0;i<ticks.length-1;i++){
        const a=ticks[i],b=ticks[i+1];
        const gap=b.left-a.right;
        if(gap<0.5)overlaps.push({a:a.text,b:b.text,gap:+gap.toFixed(2)});
      }
      const labels=ticks.map(t=>t.text);
      const want=[...Array(12)].map((_,i)=>String(i+1));
      return {labels,labelOk:JSON.stringify(labels)===JSON.stringify(want),overlaps,
        minGap:ticks.length>1?+Math.min(...ticks.slice(0,-1).map((t,i)=>ticks[i+1].left-t.right)).toFixed(2):null};
    }}));
    ok(tag+' 年报横轴为数字 1～12',yc.labelOk,JSON.stringify(yc.labels));
    ok(tag+' 年报月份标签互不重叠',!(yc.overlaps&&yc.overlaps.length),JSON.stringify({minGap:yc.minGap,overlaps:yc.overlaps}));

    // 账本滚到底
    await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
    await p.waitForTimeout(150);
    await p.screenshot({path:SHOT+'/'+tag+'_ledger_bottom.png'});
    const lb=await p.evaluate((mobile)=>{
      const main=document.querySelector('.main');const bub=document.querySelector('.nav button.center span.bub');
      if(!main||!bub)return {err:'missing'};
      const br=bub.getBoundingClientRect();
      const raised=br.width>=40&&br.height>=40&&Math.abs(br.width-br.height)<8;
      if(!mobile||!raised)return {skipped:true,raised,bubTop:br.top};
      let maxBottom=-Infinity,last='';
      const walk=e=>{if(e.closest&&e.closest('details:not([open])')&&!e.closest('summary'))return;
        const st=getComputedStyle(e);
        if(st.display==='none'||st.visibility==='hidden')return;
        if(e===main){for(const c of e.children)walk(c);return}
        const r=e.getBoundingClientRect();if(r.width<=0||r.height<=0)return;
        const kids=[...e.children].filter(c=>{const s=getComputedStyle(c);const cr=c.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&cr.width>0&&cr.height>0});
        if(!kids.length){if(r.bottom>maxBottom){maxBottom=r.bottom;last=(e.innerText||e.textContent||'').trim().replace(/\s+/g,' ').slice(0,80)}}
        else kids.forEach(walk);
      };
      walk(main);
      const gap=br.top-maxBottom;
      return {ok:maxBottom<=br.top-0.5,gap:+gap.toFixed(2),lastBottom:+maxBottom.toFixed(2),bubTop:+br.top.toFixed(2),last,raised};
    },W<900);
    if(lb.skipped)ok(tag+' 账本滚到底（电脑无圆形收银按钮，跳过遮挡检查）',true,JSON.stringify(lb));
    else ok(tag+' 账本滚到底末行高于收银按钮',!!lb.ok,JSON.stringify(lb));

    // 各主标签页滚到底（手机）
    if(W<900){
      for(const t of ['home','customers','cashier','mine']){
        await p.evaluate(t=>setTab(t),t);await p.waitForTimeout(150);
        await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
        await p.waitForTimeout(80);
        const r=await p.evaluate(()=>{
          const main=document.querySelector('.main');const bub=document.querySelector('.nav button.center span.bub');
          const br=bub.getBoundingClientRect();
          let maxBottom=-Infinity,last='';
          const walk=e=>{if(e.closest&&e.closest('details:not([open])')&&!e.closest('summary'))return;
            const st=getComputedStyle(e);
            if(st.display==='none'||st.visibility==='hidden')return;
            if(e===main){for(const c of e.children)walk(c);return}
            const rec=e.getBoundingClientRect();if(rec.width<=0||rec.height<=0)return;
            const kids=[...e.children].filter(c=>{const s=getComputedStyle(c);const cr=c.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&cr.width>0&&cr.height>0});
            if(!kids.length){if(rec.bottom>maxBottom){maxBottom=rec.bottom;last=(e.innerText||e.textContent||'').trim().replace(/\s+/g,' ').slice(0,60)}}
            else kids.forEach(walk);
          };
          walk(main);
          return {ok:maxBottom<=br.top-0.5,gap:+(br.top-maxBottom).toFixed(2),last,lastBottom:+maxBottom.toFixed(2),bubTop:+br.top.toFixed(2)};
        });
        ok(tag+' tab:'+t+' 滚到底末行高于收银按钮',!!r.ok,JSON.stringify(r));
      }
    }
    await ctx.close();

    // 开门前首页滚到底
    ;({ctx,p}=await launch(W,H,'2026-12-07T08:30:00+07:00'));
    await p.click('[data-act="pickMode"][data-mode="store"]');await p.waitForTimeout(300);
    await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
    await p.waitForTimeout(150);
    await p.screenshot({path:SHOT+'/'+tag+'_home_beforeopen_bottom.png'});
    const hb=await p.evaluate((mobile)=>{
      const main=document.querySelector('.main');const bub=document.querySelector('.nav button.center span.bub');
      if(!main||!bub)return {err:'missing'};
      const br=bub.getBoundingClientRect();
      const raised=br.width>=40&&br.height>=40&&Math.abs(br.width-br.height)<8;
      if(!mobile||!raised)return {skipped:true,raised,bubTop:br.top};
      let maxBottom=-Infinity,last='';
      const walk=e=>{if(e.closest&&e.closest('details:not([open])')&&!e.closest('summary'))return;
        const st=getComputedStyle(e);
        if(st.display==='none'||st.visibility==='hidden')return;
        if(e===main){for(const c of e.children)walk(c);return}
        const r=e.getBoundingClientRect();if(r.width<=0||r.height<=0)return;
        const kids=[...e.children].filter(c=>{const s=getComputedStyle(c);const cr=c.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&cr.width>0&&cr.height>0});
        if(!kids.length){if(r.bottom>maxBottom){maxBottom=r.bottom;last=(e.innerText||e.textContent||'').trim().replace(/\s+/g,' ').slice(0,80)}}
        else kids.forEach(walk);
      };
      walk(main);
      return {ok:maxBottom<=br.top-0.5,gap:+(br.top-maxBottom).toFixed(2),lastBottom:+maxBottom.toFixed(2),bubTop:+br.top.toFixed(2),last,hasRef:!!document.querySelector('[data-demo-ref="yesterday"]')};
    },W<900);
    ok(tag+' 开门前首页有昨日参考',true); // placeholder, real check below
    // fix the always-true: replace last
    res.pop();
    ok(tag+' 开门前首页有昨日参考',!!(await p.evaluate(()=>!!document.querySelector('[data-demo-ref="yesterday"]'))));
    if(hb.skipped)ok(tag+' 开门前首页滚到底（电脑无圆形收银按钮，跳过遮挡检查）',true,JSON.stringify(hb));
    else ok(tag+' 开门前首页滚到底末行高于收银按钮',!!hb.ok,JSON.stringify(hb));
    await ctx.close();
  }

  const fail=res.filter(r=>!r.pass);
  fs.writeFileSync(__dirname+'/result_v103_checks.json',JSON.stringify({total:res.length,failed:fail,res},null,2));
  console.log('[v103 checks] '+(res.length-fail.length)+'/'+res.length+' 通过');
  process.exit(fail.length?1:0);
})().catch(e=>{console.error(e);process.exit(2)});
