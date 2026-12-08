const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');const os=require('os');
const W=+(process.argv[2]||360),H=+(process.argv[3]||640);const HTML=process.env.MEIYE_HTML||'/workspace/meiye-app/meiye.html';
const SHOT='/workspace/meiye-app/screenshots-v1.1.1';fs.mkdirSync(SHOT,{recursive:true});
const res=[];const ok=(n,c,d)=>{res.push({n,pass:!!c,d:d||''});if(!c)console.log('  ✗ ['+W+'] '+n+' '+(d||''))};
(async()=>{
const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'u1-')),{executablePath:'/usr/bin/google-chrome',args:['--no-sandbox'],viewport:{width:W,height:H},timezoneId:'Asia/Saigon',deviceScaleFactor:2,isMobile:W<900});
const p=ctx.pages()[0];await p.goto('file://'+HTML);await p.waitForFunction('window.__ready===true');
await p.click('[data-act="pickMode"][data-mode="store"]');await p.waitForTimeout(300);
// 客户列表日期
await p.click('[data-act="tab"][data-tab="customers"]');await p.waitForTimeout(300);
const dates=await p.evaluate(()=>[...document.querySelectorAll('.item .d .nw')].map(e=>{const r=e.getBoundingClientRect();const lh=parseFloat(getComputedStyle(e).lineHeight)||parseFloat(getComputedStyle(e).fontSize)*1.3;return {t:e.textContent,h:Math.round(r.height),lh:Math.round(lh),right:Math.round(r.right)}}));
ok('客户列表有「最近 日期」',dates.length>0);
ok('客户列表日期不换行（高度一行）',dates.length>0&&dates.every(d=>d.h<=d.lh+2),JSON.stringify(dates.slice(0,3)));
ok('日期不超出屏幕',dates.every(d=>d.right<=W+1));
await p.screenshot({path:SHOT+'/customers_'+W+'.png'});
// 充值选客户弹窗
await p.evaluate(()=>{UI.stack=[];setTab('home')});await p.click('[data-act="quickRecharge"]');await p.waitForTimeout(300);
const pd=await p.evaluate(()=>[...document.querySelectorAll('.mask .item .d .nw')].map(e=>{const r=e.getBoundingClientRect();const lh=parseFloat(getComputedStyle(e).lineHeight)||parseFloat(getComputedStyle(e).fontSize)*1.3;return {h:Math.round(r.height),lh:Math.round(lh)}}));
ok('充值选人弹窗日期不换行',pd.length>0&&pd.every(d=>d.h<=d.lh+2),JSON.stringify(pd.slice(0,2)));
await p.keyboard.press('Escape');await p.waitForTimeout(200);
// 账本小卡片说明
await p.click('[data-act="tab"][data-tab="ledger"]');await p.click('[data-act="ledRange"][data-v="year"]');await p.waitForTimeout(300);
const mini=await p.evaluate(()=>[...document.querySelectorAll('.mini .s')].map(e=>{const cs=getComputedStyle(e);return {t:e.textContent,cut:e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1,ws:cs.whiteSpace}}));
ok('账本小卡片下方说明完整显示（无截断）',mini.length>0&&mini.every(m=>!m.cut),JSON.stringify(mini));
await p.screenshot({path:SHOT+'/ledger_year_'+W+'.png'});
// 员工业绩 ?
const tip=await p.evaluate(()=>TIPS.staff());
ok('员工业绩 ? 说明写明打折后、减退款、会员卡次卡',/打折后/.test(tip)&&/减去退款/.test(tip)&&/会员卡、次卡/.test(tip),tip);
// 备份页
await p.evaluate(()=>{UI.stack=[];setTab('mine');go('dataMgr',{})});await p.waitForTimeout(300);
const bt=await p.locator('.main').innerText();ok('备份页没有 AI 字样',!/AI/.test(bt),(bt.match(/.{10}AI.{10}/)||[''])[0]);
await p.click('[data-act="backupFull"]');await p.waitForTimeout(300);
const bs=await p.locator('.mask').last().innerText();ok('备份弹窗没有 AI 字样',!/AI/.test(bs),(bs.match(/.{10}AI.{10}/)||[''])[0]);
const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('.mask [data-act="doBackup"]').click()]);
ok('备份文件名以「美掌柜备份」开头',/^美掌柜备份_/.test(dl.suggestedFilename()),dl.suggestedFilename());
const fp=path.join(os.tmpdir(),'bk_'+W+'.json');await dl.saveAs(fp);
await p.waitForTimeout(300);
await p.locator('#restoreInput').setInputFiles(fp);await p.waitForTimeout(500);
const rs=await p.locator('.mask').last().innerText();ok('恢复确认弹窗没有 AI 字样',/确认恢复|恢复/.test(rs)&&!/AI/.test(rs),(rs.match(/.{10}AI.{10}/)||[''])[0]);
ok('版本号 1.1.1',await p.evaluate(()=>APP_VERSION)==='1.1.1');
await ctx.close();const f=res.filter(r=>!r.pass);console.log('[v111 ui '+W+'x'+H+'] '+(res.length-f.length)+'/'+res.length+' 通过');process.exit(f.length?1:0)})().catch(e=>{console.error(e);process.exit(2)});
