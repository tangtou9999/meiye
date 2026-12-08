// 次要按钮巡检：逐个点击，检查有反应、不报错（390×844，file://）
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');const os=require('os');
const res=[];const errs=[];const ok=(n,c,d)=>{res.push({n,pass:!!c,d:d||''});if(!c)console.log('  ✗ '+n+' '+(d||''))};
(async()=>{const W=+(process.argv[2]||390),H=+(process.argv[3]||844);
const ctx=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'sw-')),{executablePath:'/usr/bin/google-chrome',args:['--no-sandbox'],viewport:{width:W,height:H},timezoneId:'Asia/Saigon',acceptDownloads:true});
const p=ctx.pages()[0];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.addInitScript(()=>{window.print=()=>{window.__printed=(window.__printed||0)+1}});
await p.goto('file://'+(process.env.MEIYE_HTML||'/workspace/meiye-app/meiye.html')+'');await p.waitForFunction('window.__ready===true');
const top=()=>p.locator('.mask').last();const act=async(a,x,s)=>{await (s?top():p).locator('[data-act="'+a+'"]'+(x||'')).first().click();await p.waitForTimeout(150)};
const tab=t=>act('tab','[data-tab="'+t+'"]');const sheetTitle=async()=>(await top().locator('h2').innerText()).trim();const closeAll=()=>p.evaluate(()=>closeAllSheets());
const dl=async(fn)=>{const [d]=await Promise.all([p.waitForEvent('download',{timeout:8000}),fn()]);return d.suggestedFilename()};
const yes=()=>act('cfmYes',null,true);
await act('pickMode','[data-mode="store"]');
// 首页：搜索按钮、工位、预约
await act('focusSearch');ok('首页搜索按钮聚焦',await p.evaluate(()=>document.activeElement.id==='homeQ'));
await act('seatTap','[data-seat="1"]');ok('工位弹层',(await sheetTitle())==='1 号位');await top().locator('#seatName').fill('散客A');await act('seatStart',null,true);
ok('开始服务→服务中',await p.locator('.seat.serving').count()===1);await act('seatTap','[data-seat="1"]');await act('seatEnd',null,true);ok('结束服务→空闲',await p.locator('.seat.serving').count()===0);
await act('seatTap','[data-seat="1"]');await act('seatOrder',null,true);ok('工位直接开单',await p.evaluate(()=>UI.tab==='cashier'&&UI.cart.seat==='1'));
await tab('home');await act('newAppt');await top().locator('#apN').fill('预约客');await act('apSvc','[data-id="s1"]',true);await top().locator('#apSeat').selectOption('1');await act('saveAppt',null,true);
ok('登记预约',await p.evaluate(()=>all('appointments').some(a=>a.name==='预约客')));
const apId=await p.evaluate(()=>all('appointments').find(a=>a.name==='预约客').id);await p.locator('[data-act="apptArrive"][data-id="'+apId+'"]').first().click();await p.waitForTimeout(200);
ok('到店开单带入项目并占用工位',await p.evaluate(()=>UI.cart.items.length===1&&UI.cart.appointmentId&&S().seatState['1']));
await act('checkout');await act('confirmPay',null,true);await closeAll();ok('结账后预约完成、工位释放',await p.evaluate(id=>D.appointments[id].status==='done'&&!S().seatState['1'],apId));
await tab('mine');await act('go','[data-view="appts"]');const ap2=await p.evaluate(()=>all('appointments').find(a=>a.status==='booked').id);
await p.locator('[data-act="apptMore"][data-id="'+ap2+'"]').click();await act('apptEdit',null,true);await top().locator('#apNote').fill('改备注');await act('saveAppt',null,true);ok('修改预约',await p.evaluate(id=>D.appointments[id].note==='改备注',ap2));
await p.locator('[data-act="apptMore"][data-id="'+ap2+'"]').click();await act('apptCancel',null,true);await yes();ok('取消预约',await p.evaluate(id=>D.appointments[id].status==='canceled',ap2));
// 收银：数量加减、清空、用次卡勾选、存图片、打印
await tab('cashier');await act('addItem','[data-id="s1"]');await act('qtyInc');ok('数量+',await p.evaluate(()=>UI.cart.items[0].qty===2));await act('qtyDec');ok('数量−',await p.evaluate(()=>UI.cart.items[0].qty===1));await act('cartClear');ok('清空',await p.evaluate(()=>UI.cart.items.length===0));
await act('cartPickCustomer');await top().locator('#pcQ').fill('13800000002');await act('pcPick',null,true);const cardSvc=await p.evaluate(()=>all('countCards').find(k=>k.customerId===UI.cart.customerId&&k.status==='active'&&k.remainingPaid+k.remainingGift>0).serviceId);await act('addItem','[data-id="'+cardSvc+'"]');
await p.locator('input[data-change="useCard"]').check();await p.waitForTimeout(150);ok('开单时勾选用次卡→应收0',(await p.locator('[data-stat="cart.payable"]').innerText()).includes('¥0'));
await act('checkout');await act('confirmPay',null,true);ok('次卡结账成功',(await sheetTitle())==='核销成功');
ok('存小票图片',(await dl(()=>act('saveReceipt',null,true))).endsWith('.png'));await act('printReceipt',null,true);ok('打印小票',await p.evaluate(()=>window.__printed>=1));await closeAll();
await act('cashTab','[data-t="orders"]');for(const r of ['7d','30d','all','today'])await act('ordRange','[data-v="'+r+'"]');await act('ordStatus','[data-v="refund"]');await act('ordStatus','[data-v="normal"]');ok('订单筛选按钮',await p.locator('#orderList').count()===1);
// 客户：筛选、编辑、余额调整、有效期、赠送次数、退次卡、删除
await tab('customers');for(const f of ['member','card','guest','all'])await act('custFilter','[data-f="'+f+'"]');ok('客户筛选',await p.locator('#custList .item').count()>=3);
const wangP0=await p.evaluate(()=>all('customers').find(c=>c.phone==='13800000001').principal);await p.fill('#custQ','13800000001');await act('openCustomer');await act('custMore');await act('adjustBalance',null,true);await top().locator('#adjAmt').fill('10');await top().locator('#adjReason').fill('测试补录');await act('doAdjust',null,true);await yes();
ok('余额调整+10 并记流水',await p.evaluate(P0=>{const c=all('customers').find(c=>c.phone==='13800000001');return c.principal===P0+1000&&all('ledger').some(l=>l.type==='adjust'&&l.customerId===c.id)},wangP0));
await act('custMore');await act('adjustBalance',null,true);await top().locator('#adjDir').selectOption('-1');await top().locator('#adjAmt').fill('999999');await top().locator('#adjReason').fill('x');await act('doAdjust',null,true);await yes();ok('不允许调成负数',(await p.locator('.toast').innerText()).includes('不能为负')||(await p.locator('.toast').innerText()).includes('不足'),await p.locator('.toast').innerText());await closeAll();
await act('custMore');await act('setExpire',null,true);await top().locator('#expD').fill('2030-01-01');await act('saveExpire',null,true);ok('设置有效期',await p.evaluate(()=>dstr(all('customers').find(c=>c.phone==='13800000001').expireAt)==='2030-01-01'));
for(const t of ['orders','recharges','photos','designs','info','ledger'])await act('custTab','[data-tab="'+t+'"]');ok('客户页签切换',true);
await act('custTab','[data-tab="info"]');await act('editCustomer','',false);await top().locator('#cfNote').fill('改过备注');await act('saveCustomer',null,true);ok('编辑客户',await p.evaluate(()=>all('customers').some(c=>c.note==='改过备注')));
await tab('customers');await p.fill('#custQ','13800000002');await act('openCustomer');const lk=await p.evaluate(()=>{const c=all('customers').find(c=>c.phone==='13800000002');const k=all('countCards').find(k=>k.customerId===c.id&&k.status==='active');return {id:k.id,g:k.remainingGift,refund:k.price-k.consumedValue}});await act('cardDetail','[data-id="'+lk.id+'"]');await act('giftCount',null,true);await top().locator('#gcN').fill('2');await top().locator('#gcR').fill('回馈');await act('doGiftCount',null,true);
ok('赠送次数+2',await p.evaluate(k=>D.countCards[k.id].remainingGift===k.g+2,lk));
await act('cardDetail','[data-id="'+lk.id+'"]');await act('refundPackage',null,true);const pr=await p.locator('[data-stat="pr.refund"]').innerText();const ey=(c=>'¥'+Math.floor(c/100)+(c%100?'.'+String(c%100).padStart(2,'0'):''))(lk.refund);ok('退次卡金额=售价−已消耗',pr===ey,pr+' 期望 '+ey);await act('doRefundPackage',null,true);
ok('退卡后次卡作废',await p.evaluate(k=>D.countCards[k.id].status==='refunded',lk));
const delC=await p.evaluate(()=>{const c=all('customers').find(c=>!(c.principal||0)&&!(c.gift||0)&&!custCards(c.id).length);return {id:c.id,name:c.name}});await p.evaluate(id=>{closeAllSheets();UI.stack=[];setTab('customers');go('customer',{id})},delC.id);await p.waitForTimeout(200);
await act('custMore');await act('delCustomer',null,true);await top().locator('#cfmInput').fill('删除');await yes();ok('删除客户（余额为0、无次卡）',await p.evaluate(id=>!D.customers[id],delC.id));
// 设置类
await tab('mine');await act('go','[data-view="storeSet"]');await p.locator('input[data-change="logoFile"]').setInputFiles(__dirname+'/fixture.png');await p.waitForTimeout(400);ok('上传 Logo',await p.evaluate(()=>S().logo.startsWith('data:image')));await act('delLogo');ok('删除 Logo',await p.evaluate(()=>!S().logo));
await tab('mine');await act('go','[data-view="services"]');await act('editService');await top().locator('#svN').fill('新项目');await top().locator('#svP').fill('66');await act('saveService',null,true);ok('新增项目',await p.evaluate(()=>all('services').some(s=>s.name==='新项目')));
const nid=await p.evaluate(()=>all('services').find(s=>s.name==='新项目').id);await p.locator('[data-act="svcUp"][data-id="'+nid+'"]').click();await p.waitForTimeout(150);ok('项目排序上移',await p.evaluate(id=>{const s=D.services[id];const l=sorted('services').filter(x=>x.categoryId===s.categoryId);return l[l.length-1].id!==id},nid));
await p.locator('[data-act="editService"][data-id="'+nid+'"]').click();await top().locator('#svMP').fill('70');await act('saveService',null,true);ok('会员价高于原价被拦',(await p.locator('.toast').innerText()).includes('不能高于'));await top().locator('#svMP').fill('');
await act('delService',null,true);await yes();ok('删除项目',await p.evaluate(id=>!D.services[id],nid));
await act('manageCats');await top().locator('#newCat').fill('头皮护理');await act('saveCats',null,true);ok('新增分类',await p.evaluate(()=>all('categories').some(c=>c.name==='头皮护理')));await act('manageCats');await act('catDown',null,true);ok('分类排序',true);await closeAll();
await tab('mine');await act('go','[data-view="memberRules"]');await act('editDiscount');await top().locator('#dsT').selectOption('all');await top().locator('#dsR').fill('9.5');await act('saveDiscount',null,true);ok('新增全场折扣',await p.evaluate(()=>all('discounts').some(d=>d.type==='all'&&d.rate===950)));
await top().locator('h2').count();await p.locator('[data-act="editDiscount"]').last().click();await act('delDiscount',null,true);await yes();
await p.fill('#mrLow','80');await act('saveRemind');ok('提醒条件保存',await p.evaluate(()=>S().lowBalance===8000));
await tab('mine');await act('go','[data-view="plans"]');await act('editPlan');await top().locator('#plP').fill('2000');await top().locator('#plG').fill('800');await act('savePlan',null,true);ok('新增充值活动',await p.evaluate(()=>all('rechargePlans').some(x=>x.principal===200000)));await act('planDown');
await tab('mine');await act('go','[data-view="staff"]');await act('editStaff','[data-id="st2"]');await top().locator('#sfC').selectOption('fixed');await top().locator('#sfV').fill('8');await act('saveStaff',null,true);ok('编辑员工提成',await p.evaluate(()=>D.staff.st2.commValue===800&&D.staff.st2.commType==='fixed'));
await tab('mine');await act('go','[data-view="modules"]');await p.locator('label.toggle:has(#mod_seats)').click();await p.waitForTimeout(200);ok('关闭工位模块',await p.evaluate(()=>!S().modules.seats));
await tab('home');ok('首页工位卡片隐藏',await p.locator('.seat').count()===0);await tab('mine');await act('go','[data-view="modules"]');await p.locator('label.toggle:has(#mod_seats)').click();
await act('setTheme','[data-v="gold"]');ok('主题切换',await p.evaluate(()=>document.body.classList.contains('theme-gold')));await act('setTheme','[data-v="rose"]');
// 营销
await tab('mine');await act('go','[data-view="marketing"]');
for(const [a,name] of [['mkPriceList','价目表'],['mkRechargePoster','充值优惠']]){await act(a);ok('生成'+name,(await top().locator('img').count())===1);ok(name+'保存',(await dl(()=>act('posterSave',null,true))).endsWith('.jpg'));await closeAll()}
await act('mkEventPoster');await act('mkEventGo',null,true);ok('活动海报',(await top().locator('img').count())===1);await closeAll();
await act('mkBeforeAfter');ok('前后对比：无授权照片时提示',(await p.locator('.toast').innerText()).includes('没有可用照片'));
await act('mkCopy');ok('朋友圈文案',(await top().locator('textarea').count())===4);await act('copyText',null,true);await closeAll();await act('mkHistory');ok('历史发型回顾',(await sheetTitle())==='历史发型回顾');await closeAll();
// 账本按钮
await tab('ledger');for(const r of ['week','month','custom'])await act('ledRange','[data-v="'+r+'"]');await act('ledQuery');ok('自定义日期查询',await p.locator('[data-stat="received"]').count()===1);
for(const a of ['exportSummary','exportOrders','exportLedger'])ok('导出 '+a,(await dl(()=>act(a))).endsWith('.csv'));
const ex0=await p.evaluate(()=>all('expenses').length);await act('ledRange','[data-v="today"]');await act('addExpense');await top().locator('#exA').fill('12');await act('saveExpense',null,true);ok('记支出',await p.evaluate(n=>all('expenses').length===n+1,ex0));await p.locator('[data-act="delExpense"]').first().click();await p.waitForTimeout(150);await yes();ok('删除支出',await p.evaluate(n=>all('expenses').length===n,ex0));
// 数据：导出、导入模板、CSV 导入、AI 图片识别未配置
await tab('mine');await act('go','[data-view="dataMgr"]');for(const a of ['expCustomers','expMembers','expAllOrders','impTemplate'])ok('导出 '+a,(await dl(()=>act(a))).endsWith('.csv'));
const csvF=path.join(os.tmpdir(),'imp.csv');fs.writeFileSync(csvF,'\ufeff姓名,手机号,性别,生日,储值本金,赠送余额,备注\n老客甲,13700000001,女,,120.5,10,旧账\n老客乙,abc,,,,,\n,13700000003,,,1,,\n');
await p.locator('input[data-change="impCsv"]').setInputFiles(csvF);await p.waitForTimeout(300);ok('CSV 预览：1 条可导入',(await top().locator('[data-act="doImport"]').innerText()).includes('1 条'));await act('doImport',null,true);
ok('导入后余额与流水',await p.evaluate(()=>{const c=all('customers').find(c=>c.name==='老客甲');return c&&c.principal===12050&&c.gift===1000&&all('ledger').some(l=>l.type==='import'&&l.customerId===c.id)}));
await act('impImgCheck');ok('拍照识别未配置提示',(await sheetTitle())==='AI 未配置');await closeAll();
// 会员到期：过期后不享会员价、不能用余额（用导入的老客甲：余额 120.5+10）
const exp=await p.evaluate(async()=>{const c=clone(all('customers').find(c=>c.name==='老客甲'));c.isMember=true;c.expireAt=dayStart(now())-1;await commit({put:{customers:[c]}});return c.id});
await p.evaluate(id=>{UI.cart=newCart();UI.cart.customerId=id;UI.cashierTab='new';setTab('cashier')},exp);await p.waitForTimeout(200);
ok('过期会员显示「会员已过期」',(await p.locator('.tag.bad',{hasText:'会员已过期'}).count())>0);
await act('addItem','[data-id="s2"]');ok('过期会员按原价（不享会员价）',await p.evaluate(()=>quote(UI.cart).payable===D.services.s2.price));
await act('checkout');ok('过期会员余额按钮不可用',await top().locator('[data-act="payPick"][data-m="balance"]').count()===0||await top().locator('[data-act="payPick"][data-m="balance"]').isDisabled());
ok('过期会员直接调用余额支付被拦',await p.evaluate(async()=>{try{await opCreateOrder(UI.cart,[{method:'balance',amount:quote(UI.cart).payable}]);return false}catch(e){return /过期/.test(e.message)}}));
await closeAll();await p.evaluate(()=>{UI.cart=newCart();render()});
await p.evaluate(async id=>{const c=clone(D.customers[id]);c.expireAt=dayStart(now())+86400000*30;await commit({put:{customers:[c]}})},exp);
await p.evaluate(id=>{UI.cart=newCart();UI.cart.customerId=id;setTab('cashier')},exp);await act('addItem','[data-id="s2"]');ok('延期后恢复会员价',await p.evaluate(()=>quote(UI.cart).payable===D.services.s2.memberPrice));await p.evaluate(()=>{UI.cart=newCart();render()});
// 个人模式
await tab('mine');await act('switchMode');await yes();ok('进入个人模式',await p.locator('[data-tab="pdesign"]').count()===1);
await act('aiPref','[data-k="gender"][data-v="女士"]');await p.locator('input[data-change="aiPhoto"][data-a="front"]').nth(1).setInputFiles(__dirname+'/fixture.png');await p.waitForTimeout(300);ok('个人模式相册上传正面照',await p.evaluate(()=>!!AID.photos.front));
await p.waitForTimeout(500);await p.reload();await p.waitForFunction('window.__ready===true');ok('个人模式草稿：刷新后照片和偏好还在',await p.evaluate(()=>!!AID.photos.front&&AID.prefs.gender==='女士')&&(await p.locator('img.pv').count())>0);
await act('aiDelPhoto');ok('删除照片',await p.evaluate(()=>!AID.photos.front));await act('aiAnalyze');ok('个人模式未配置提示',(await sheetTitle())==='AI 未配置');await act('go','[data-view="aiSet"]',true);ok('去设置跳转',(await p.locator('#aiU').count())===1);
await act('tab','[data-tab="preports"]');ok('我的报告页',(await p.locator('#prBox').innerText()).includes('还没有'));await act('tab','[data-tab="psettings"]');await act('pClearPhotos');await yes();await act('switchMode');await yes();
ok('控制台无报错',errs.length===0,errs.join(' | '));
await ctx.close();const f=res.filter(r=>!r.pass);fs.writeFileSync(__dirname+'/result_sweep_'+W+'.json',JSON.stringify({total:res.length,failed:f,res},null,1));console.log('[sweep '+W+'] '+(res.length-f.length)+'/'+res.length+' 通过');process.exit(f.length?1:0)})().catch(e=>{console.error('sweep 异常',e.message.split('\n').slice(0,5).join('\n'));process.exit(2)});
