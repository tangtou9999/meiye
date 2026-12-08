/* ================= 会员：充值、次卡、核销、退款 ================= */
function rechargeSheet(cid){const c=D.customers[cid];if(!c)return;
  const plans=sorted('rechargePlans').filter(p=>p.enabled);
  const m=openSheet({title:'会员充值 · '+c.name,body:
    '<div class="muted" style="margin-bottom:8px">当前余额：本金 '+money(c.principal||0)+'，赠送 '+money(c.gift||0)+(c.isMember?'':'（首次充值自动开卡）')+'</div>'+
    (plans.length?'<div class="sec-title">充值活动（点选自动填写）</div><div class="chips">'+plans.map(p=>'<button class="chip" data-act="pickPlan" data-id="'+p.id+'">'+esc(p.name)+'</button>').join('')+'<button class="chip" data-act="pickPlan" data-id="">自定义</button></div>':'')+
    '<div class="grid2">'+fld('充值本金（元）*',moneyInp('rcP','','data-input="rcCalc"'))+fld('赠送金额（元）',moneyInp('rcG','','data-input="rcCalc"'))+'</div>'+
    '<div class="grid2">'+fld('会员有效期至（选填）','<input type="date" class="inp" id="rcExp" value="'+(c.expireAt?dstr(c.expireAt):'')+'">')+(staffOn()?fld('经办员工',sel('rcStaff',staffOpts(),'')):'<span></span>')+'</div>'+
    '<div class="sec-title">收款方式</div><div id="rcPay">'+payWidget(0,false,0)+'</div>',
    foot:'<button class="btn ghost" data-act="closeSheet">取消</button><button class="btn" data-act="doRecharge" id="rcOk">确认充值</button>'});
  m._cid=cid;m._plan=null;
}
ACT.pickPlan=el=>{const m=el.closest('.mask');$$('.chip',m).forEach(b=>b.classList.toggle('on',b===el));const p=D.rechargePlans[el.dataset.id];m._plan=p||null;
  $('#rcP',m).value=p?yuanF(p.principal).replace(/\.00$/,''):'';$('#rcG',m).value=p?yuanF(p.gift).replace(/\.00$/,''):'';INPUT.rcCalc($('#rcP',m))};
INPUT.rcCalc=el=>{const m=el.closest('.mask');const p=toCents($('#rcP',m).value);const w=$('.payw',m);w.dataset.need=isNaN(p)?0:p;
  const g=toCents($('#rcG',m).value||'0');$('#rcOk',m).textContent='确认充值'+(isNaN(p)?'':' '+money(p))+(!isNaN(g)&&g?' 送 '+money(g):'');
  if(m._plan&&(p!==m._plan.principal||g!==m._plan.gift)){m._plan=null;$$('.chip',m).forEach(b=>b.classList.remove('on'))}
  const ci=$('.combo input',m);if(ci)INPUT.comboInput(ci)};
ACT.doRecharge=async el=>{const m=el.closest('.mask');const p=readMoney('rcP','充值本金');const g=readMoney('rcG','赠送金额');if(!p)throw new Error('请输入充值金额');
  const pays=readPay(m);const e=val('rcExp');const cid=m._cid;
  const plan=m._plan;el.disabled=true;
  try{const r=await opRecharge(cid,p,g,pays,{planId:plan?plan.id:'',planName:plan?plan.name:'',staffId:val('rcStaff'),expireAt:e?parseDate(e)+86400000-1:(D.customers[cid].expireAt||null)});
    closeSheet(m);render();const c=D.customers[cid];
    openSheet({title:'充值成功',body:'<div class="receipt"><div class="c"><b>'+esc(S().storeName)+'</b><div class="small muted">充值凭条</div></div><hr><div class="kv"><span>单号</span><span>'+r.no+'</span></div><div class="kv"><span>会员</span><span>'+esc(c.name)+'</span></div><div class="kv"><span>充值本金</span><span class="money">'+money(r.principal)+'</span></div><div class="kv"><span>赠送金额</span><span class="money">'+money(r.gift)+'</span></div>'+r.payments.map(x=>'<div class="kv"><span>'+payName(x.method)+'</span><span>'+money(x.amount)+'</span></div>').join('')+(pays.change?'<div class="kv"><span>顾客给了 / 找零</span><span>'+money(pays.given)+' / <b data-stat="rc.change">'+money(pays.change)+'</b></span></div>':'')+'<hr><div class="kv total"><span>当前余额</span><span class="money" data-stat="rc.after">'+money(c.principal+c.gift)+'</span></div><div class="small muted">其中本金 '+money(c.principal)+'，赠送 '+money(c.gift)+'</div></div>',foot:'<button class="btn" data-act="closeSheet">完成</button>'})}
  finally{el.disabled=false}};
function packageSheet(cid){const c=D.customers[cid];const pk=all('packages').filter(p=>p.enabled&&D.services[p.serviceId]);
  if(!pk.length)throw new Error('还没有启用的次卡套餐，请到「我的 → 计次套餐」添加');
  const m=openSheet({title:'买次卡 · '+c.name,body:'<div class="list">'+pk.map((p,i)=>'<label class="item" style="cursor:pointer"><input type="radio" name="pkR" value="'+p.id+'" '+(i===0?'checked':'')+' data-change="pkPick" style="width:20px;height:20px"><div class="grow"><div class="t">'+esc(p.name)+'</div><div class="d">'+esc(D.services[p.serviceId].name)+' · 付费 '+p.times+' 次'+(p.giftTimes?' + 赠送 '+p.giftTimes+' 次':'')+(p.validDays?' · '+p.validDays+'天有效':'')+'</div></div><div class="r money" style="font-weight:600">'+money(p.price)+'</div></label>').join('')+'</div>'+
    (staffOn()?fld('经办员工',sel('pkStaff',staffOpts(),'')):'')+'<div class="sec-title">收款方式</div>'+payWidget(pk[0].price,false,0)+'<p class="small muted">买次卡和充值一样记作「预收」，不算服务消费；每次核销时按 售价÷付费次数 计入「次卡消耗」。</p>',
    foot:'<button class="btn ghost" data-act="closeSheet">取消</button><button class="btn" data-act="doPackage">确认收款</button>'});m._cid=cid}
CHANGE.pkPick=el=>{const m=el.closest('.mask');const p=D.packages[el.value];$('.payw',m).dataset.need=p.price;const ci=$('.combo input',m);if(ci)INPUT.comboInput(ci)};
ACT.doPackage=async el=>{const m=el.closest('.mask');const r=$('input[name=pkR]:checked',m);if(!r)throw new Error('请选择套餐');el.disabled=true;
  const pays=readPay(m);try{const card=await opBuyPackage(m._cid,r.value,pays,{staffId:val('pkStaff')});closeSheet(m);render();toast('已开次卡：'+card.name+'，共 '+(card.paidTimes+card.giftTimes)+' 次'+(pays.change?'，现金找零 '+money(pays.change):''))}finally{el.disabled=false}};
function redeemSheet(cid){const c=D.customers[cid];const cards=custCards(cid);
  if(!cards.length)throw new Error('该客户没有可用的次卡');
  const m=openSheet({title:'消费核销 · '+c.name,body:'<div class="list">'+cards.map((k,i)=>{const exp=k.expireAt&&k.expireAt<dayStart(now());return '<label class="item" style="cursor:pointer"><input type="radio" name="rdR" value="'+k.id+'" '+(i===0&&!exp?'checked':'')+' '+(exp?'disabled':'')+' style="width:20px;height:20px"><div class="grow"><div class="t">'+esc(k.name)+(exp?' <span class="tag bad">已过期</span>':'')+'</div><div class="d">'+esc(D.services[k.serviceId]?D.services[k.serviceId].name:'')+' · 付费剩 '+k.remainingPaid+' · 赠送剩 '+k.remainingGift+'</div></div><div class="r"><b style="font-size:22px">'+(k.remainingPaid+k.remainingGift)+'</b> 次</div></label>'}).join('')+'</div>'+
    '<div class="grid2">'+fld('核销次数','<div class="qty"><button data-act="rdDec">−</button><input class="inp" id="rdQty" value="1" inputmode="numeric" style="width:64px;text-align:center"><button data-act="rdInc">+</button></div>')+(staffOn()?fld('服务员工',sel('rdStaff',staffOpts(),'')):'<span></span>')+'</div>'+fld('备注',inp('rdNote','','placeholder="选填"')),
    foot:'<button class="btn ghost" data-act="closeSheet">取消</button><button class="btn" data-act="doRedeem">确认核销</button>'});m._cid=cid}
ACT.rdInc=el=>{const i=$('#rdQty',el.closest('.mask'));i.value=(parseInt(i.value,10)||0)+1};
ACT.rdDec=el=>{const i=$('#rdQty',el.closest('.mask'));i.value=Math.max(1,(parseInt(i.value,10)||1)-1)};
ACT.doRedeem=async el=>{const m=el.closest('.mask');const r=$('input[name=rdR]:checked',m);if(!r)throw new Error('请选择次卡');const qty=parseInt(val('rdQty'),10);if(!(qty>=1))throw new Error('核销次数至少 1 次');
  const card=D.countCards[r.value];el.disabled=true;
  try{const o=await opCreateOrder({customerId:m._cid,items:[{serviceId:card.serviceId,qty,cardId:card.id}],staffId:val('rdStaff'),note:val('rdNote'),manual:0},[]);closeSheet(m);render();showReceipt(o.id,true)}finally{el.disabled=false}};
ACT.rechargeDetail=el=>{const r=D.recharges[el.dataset.id];if(r.kind==='package')return cardDetailSheet(r.cardId);
  const k=rechargeRefundCalc(r);
  openSheet({title:'充值记录',body:'<div class="card">'+[['单号',r.no],['时间',tstr(r.time)],['活动',r.planName||'自定义'],['充值本金',money(r.principal)],['赠送金额',money(r.gift)],['这笔剩余本金',money(r.principalLeft)],['这笔剩余赠送',money(r.giftLeft)],['收款',r.payments.map(p=>payName(p.method)+' '+money(p.amount)).join(' + ')],['状态',r.status==='refunded'?'已退款':'正常']].map(x=>'<div class="kv"><span>'+x[0]+'</span><span>'+esc(x[1])+'</span></div>').join('')+
    r.refunds.map(f=>'<div class="banner warn" style="margin-top:8px">'+tstr(f.time)+' 退款：剩余本金 '+money(f.X)+' − 已用赠送 '+money(f.Y)+' = 实退 '+money(f.amount)+'（'+payName(f.method)+'），作废赠送 '+money(f.giftVoid)+'</div>').join('')+'</div>'+
    '<p class="small muted">说明：系统按“先充先用”记录每笔充值剩多少。退款只退这笔还没用掉的本金；如果这笔送的钱已经用了，要从退款里扣回。</p>',
    foot:r.status==='active'?'<button class="btn ghost" data-act="closeSheet">关闭</button><button class="btn danger" data-act="refundRecharge" data-id="'+r.id+'">退这笔充值</button>':'<button class="btn" data-act="closeSheet">关闭</button>'})};
ACT.refundRecharge=async el=>{const r=D.recharges[el.dataset.id];const k=rechargeRefundCalc(r);
  const m=openSheet({title:'充值退款',body:'<div class="card" style="font-size:16px;line-height:1.8">'+
    '这笔充值：本金 '+money(r.principal)+'，送了 '+money(r.gift)+'。<br>'+
    '· 本金还剩 <b>'+money(k.X)+'</b>（X）<br>· 送的钱已经用掉 <b>'+money(k.Y)+'</b>（Y）<br>· 送的钱还剩 '+money(k.giftLeft)+'，退款后<b>作废</b><br>'+
    '<div style="margin-top:8px;padding:10px;background:var(--p2);border-radius:10px"><b>实退 = X − Y = '+yuan(k.X)+' − '+yuan(k.Y)+' = <span data-stat="rr.refund" style="font-size:22px">'+money(k.refund)+'</span></b>'+(k.X<k.Y?'<br><span class="small">（用掉的赠送比剩余本金还多，按 0 元退，不会出现负数）</span>':'')+'</div>'+
    '<div class="small muted" style="margin-top:6px">规则：送的钱是因为充值才送的，退充值时，已经用掉的赠送金要从退款里扣回。</div></div>'+
    fld('退款方式',sel('rrM',[['cash','现金'],['wechat','微信'],['alipay','支付宝']],r.payments[0]&&r.payments[0].method!=='balance'?r.payments[0].method:'cash'))+fld('原因',inp('rrReason','','placeholder="选填"')),
    foot:'<button class="btn ghost" data-act="closeSheet">取消</button><button class="btn danger" data-act="doRefundRecharge" data-id="'+r.id+'">确认退 '+money(k.refund)+'</button>'})};
ACT.doRefundRecharge=async el=>{const m=el.closest('.mask');el.disabled=true;try{const k=await opRefundRecharge(el.dataset.id,val('rrM'),val('rrReason'));closeAllSheets();toast('已退款 '+money(k.refund)+'，已记流水');render()}finally{el.disabled=false}};
ACT.cardDetail=el=>cardDetailSheet(el.dataset.id);
function cardDetailSheet(id){const k=D.countCards[id];const sale=D.recharges[k.saleId];const per=Math.floor(k.price/k.paidTimes);const rf=packageRefundCalc(k);
  openSheet({title:'次卡详情',body:'<div class="card">'+[['名称',k.name],['项目',D.services[k.serviceId]?D.services[k.serviceId].name:''],['售价（预收）',money(k.price)],['付费次数',k.remainingPaid+' / '+k.paidTimes+' 剩余'],['赠送次数',k.remainingGift+' / '+k.giftTimes+' 剩余（赠送次数不折钱）'],['每次消耗',money(per)+(k.price%k.paidTimes?'（最后一次付费核销补齐余数 '+money(k.price-per*(k.paidTimes-1))+'）':'')],['已计入次卡消耗',money(k.consumedValue)],['有效期',k.expireAt?dstr(k.expireAt):'长期'],['状态',k.status==='refunded'?'已退卡':'正常'],['购买单号',sale?sale.no:'']].map(x=>'<div class="kv"><span>'+x[0]+'</span><span>'+esc(x[1])+'</span></div>').join('')+'</div>',
    foot:k.status==='active'?'<button class="btn ghost" data-act="giftCount" data-id="'+id+'">赠送/扣减次数</button><button class="btn danger" data-act="refundPackage" data-id="'+id+'">退卡</button>':'<button class="btn" data-act="closeSheet">关闭</button>'})}
ACT.giftCount=el=>{const id=el.dataset.id;const m=openSheet({title:'赠送 / 扣减赠送次数',body:'<div class="banner info">赠送次数不折钱。扣减只能扣赠送次数，付费次数请走核销或退卡。会写入流水。</div>'+fld('操作',sel('gcDir',[['1','赠送次数'],['-1','扣减赠送次数']],'1'))+fld('次数',inp('gcN','1','inputmode="numeric"'))+fld('原因（必填）',inp('gcR','','placeholder="如：老客户回馈"')),foot:'<button class="btn ghost" data-act="closeSheet">取消</button><button class="btn" data-act="doGiftCount" data-id="'+id+'">确认</button>'})};
ACT.doGiftCount=async el=>{const n=parseInt(val('gcN'),10);if(!(n>0))throw new Error('次数要大于 0');await opGiftCount(el.dataset.id,n*(+val('gcDir')),val('gcR'));closeAllSheets();toast('已记录');render()};
ACT.refundPackage=el=>{const k=D.countCards[el.dataset.id];const rf=packageRefundCalc(k);
  openSheet({title:'退次卡',body:'<div class="card" style="font-size:16px;line-height:1.8">售价 '+money(rf.price)+'，已核销计入消耗 '+money(rf.consumed)+'。<br>剩余付费 '+rf.paidLeft+' 次、赠送 '+rf.giftLeft+' 次，退卡后全部作废（赠送次数不折钱）。<div style="margin-top:8px;padding:10px;background:var(--p2);border-radius:10px"><b>实退 = 售价 − 已消耗 = '+yuan(rf.price)+' − '+yuan(rf.consumed)+' = <span data-stat="pr.refund">'+money(rf.refund)+'</span></b></div></div>'+fld('退款方式',sel('prM',[['cash','现金'],['wechat','微信'],['alipay','支付宝']],'cash'))+fld('原因',inp('prR','','placeholder="选填"')),
    foot:'<button class="btn ghost" data-act="closeSheet">取消</button><button class="btn danger" data-act="doRefundPackage" data-id="'+k.id+'">确认退 '+money(rf.refund)+'</button>'})};
ACT.doRefundPackage=async el=>{const k=await opRefundPackage(el.dataset.id,val('prM'),val('prR'));closeAllSheets();toast('已退卡，实退 '+money(k.refund));render()};
