/* ================= 收银 ================= */
VIEWS.cashier=()=>{
  const tabs='<div class="seg"><button class="'+(UI.cashierTab==='new'?'on':'')+'" data-act="cashTab" data-t="new">开单</button><button class="'+(UI.cashierTab==='orders'?'on':'')+'" data-act="cashTab" data-t="orders">历史订单</button></div>';
  if(UI.cashierTab==='orders')return {title:'收银',html:tabs+ordersHtml()};
  const cart=UI.cart;const c=cart.customerId?D.customers[cart.customerId]:null;const q=quote(cart);
  let h=tabs;
  h+='<div class="card"><div class="row"><div class="av">'+(c?esc(c.name.slice(0,1)):'散')+'</div><div class="grow"><div class="t" style="font-weight:600">'+(c?esc(c.name)+' '+memberTags(c):'散客')+'</div><div class="small muted">'+(c?(c.isMember?'余额 '+money((c.principal||0)+(c.gift||0))+(isActiveMember(c)?' · 享会员价/折扣':' · 已过期，不享会员价'):'非会员按原价'):'点右侧选择会员，自动用会员价')+'</div></div><button class="btn sm sec" data-act="cartPickCustomer">'+(c?'换人':'选会员')+'</button></div></div>';
  if(cart.appointmentId)h+='<div class="banner info">来自预约，结账后自动完成预约</div>';
  const cats=sorted('categories').filter(x=>x.enabled&&all('services').some(s=>s.categoryId===x.id&&s.enabled));
  h+='<div class="tabs wrap"><button class="'+(UI.cat==='all'?'on':'')+'" data-act="cashCat" data-c="all">全部</button>'+cats.map(x=>'<button class="'+(UI.cat===x.id?'on':'')+'" data-act="cashCat" data-c="'+x.id+'">'+esc(x.name)+'</button>').join('')+'</div>';
  const svcs=sorted('services').filter(s=>s.enabled&&(UI.cat==='all'||s.categoryId===UI.cat));
  const member=isActiveMember(c);
  const card=sv=>{const n=sum(cart.items.filter(i=>i.serviceId===sv.id),i=>i.qty);const pl=priceLine(sv,1,member);
    const hint=pl.mode==='member'?'会员价':pl.mode==='discount'?'会员'+rateText(pl.rate):(sv.memberPrice!=null?'会员价 '+money(sv.memberPrice):(sv.joinDiscount&&discountRateFor(sv)?'会员'+rateText(discountRateFor(sv)):''));
    return '<div class="svcb '+(n?'on':'')+'" data-act="addItem" data-id="'+sv.id+'"><b>'+esc(sv.name)+'</b><div class="small muted">'+(sv.duration?'约 '+sv.duration+' 分钟':'&nbsp;')+(hint?' · '+hint:'')+'</div><div class="svcf"><span class="pr money">'+money(pl.lineFinal)+(pl.lineFinal!==sv.price?'<span class="op">'+money(sv.price)+'</span>':'')+'</span>'+
      (n?'<span class="step"><button data-act="svcDec" data-id="'+sv.id+'" aria-label="减少">−</button><span class="q">'+n+'</span><button data-act="addItem" data-id="'+sv.id+'" aria-label="增加">＋</button></span>':'<button class="add1" data-act="addItem" data-id="'+sv.id+'" aria-label="加入">＋</button>')+'</div></div>'};
  if(!svcs.length)h+='<div class="empty">没有可用项目，请到「我的 → 服务项目」添加</div>';
  else if(UI.cat==='all')cats.forEach(ct=>{const ss=svcs.filter(x=>x.categoryId===ct.id);if(ss.length)h+='<div class="sec-title">'+esc(ct.name)+' <span class="small">'+ss.length+' 项</span></div><div class="svc">'+ss.map(card).join('')+'</div>'});
  else h+='<div class="svc">'+svcs.map(card).join('')+'</div>';
  const loose=UI.cat==='all'?svcs.filter(x=>!cats.some(ct=>ct.id===x.categoryId)):[];if(loose.length)h+='<div class="sec-title">其他</div><div class="svc">'+loose.map(card).join('')+'</div>';
  h+='<button class="addtile" data-act="go" data-view="services">＋ 添加项目</button>';
  if(cart.items.length){
    h+='<div class="card" style="margin-top:12px"><h3>已选项目<button class="more" data-act="cartClear">清空</button></h3><div class="list">'+cart.items.map((it,i)=>{const l=q.lines[i]||{};const cards=c?custCards(c.id).filter(k=>k.serviceId===it.serviceId):[];
      return '<div class="item"><div class="grow"><div class="t">'+esc(l.name||'')+'</div><div class="d">'+(it.cardId?'<span class="tag gold">次卡抵扣</span>':(l.mode==='member'?'会员价 '+money(D.services[it.serviceId].memberPrice)+' × '+it.qty:l.mode==='discount'?'原价 '+money(l.price)+' × '+it.qty+' · 会员'+rateText(l.rate):'原价 '+money(l.price)+' × '+it.qty))+'</div>'+
      (cards.length?'<label class="small" style="display:flex;align-items:center;gap:6px;margin-top:4px"><input type="checkbox" data-change="useCard" data-i="'+i+'" '+(it.cardId?'checked':'')+'> 用次卡（'+esc(cards[0].name)+' 剩 '+(cards[0].remainingPaid+cards[0].remainingGift)+' 次）</label>':'')+
      '</div><div class="r"><div class="money" style="font-weight:600">'+(it.cardId?'¥0':money(l.lineFinal))+'</div><div class="qty"><button data-act="qtyDec" data-i="'+i+'" aria-label="减少">−</button><span>'+it.qty+'</span><button data-act="qtyInc" data-i="'+i+'" aria-label="增加">+</button></div></div></div>'}).join('')+'</div>'+
      (staffOn()?fld('服务员工',sel('cartStaff',staffOpts(),cart.staffId,'data-change="cartStaff"')):'')+
      '<div class="grid2">'+fld('手动优惠（元）',moneyInp('cartManual',cart.manual||'','data-input="cartManual"'))+fld('订单备注',inp('cartNote',cart.note,'data-input="cartNote" placeholder="选填"'))+'</div>'+
      '<div class="banner bad '+(q.errs.length?'':'hidden')+'" id="cartErr">'+esc(q.errs[0]||'')+'</div></div>';
  }
  const bottom='<div class="cartbar"><div class="grow"><div class="small muted">'+(cart.items.length?'共 '+sum(cart.items,i=>i.qty)+' 项'+(q.memberDiscount+q.manual+q.cardDeduct>0?' · 已优惠 '+money(q.memberDiscount+q.manual):''):'请点选服务项目')+'</div><div style="font-size:22px;font-weight:700" class="money" data-stat="cart.payable">应收 '+money(q.payable)+'</div></div><button class="btn" data-act="checkout" '+(cart.items.length&&!q.errs.length?'':'disabled')+'>去结账</button></div>';
  return {title:'收银',html:h,bottom};
};
ACT.cashTab=el=>{UI.cashierTab=el.dataset.t;render()};
ACT.cashCat=el=>{UI.cat=el.dataset.c;render()};
ACT.cartPickCustomer=()=>pickCustomer({title:'选择顾客',allowGuest:true,onPick:id=>{UI.cart.customerId=id;UI.cart.items.forEach(i=>delete i.cardId);render()}});
ACT.addItem=el=>{const id=el.dataset.id;const it=UI.cart.items.find(i=>i.serviceId===id&&!i.cardId);if(it)it.qty++;else UI.cart.items.push({serviceId:id,qty:1});render()};
ACT.svcDec=el=>{const id=el.dataset.id;const its=UI.cart.items;for(let i=its.length-1;i>=0;i--){if(its[i].serviceId===id){its[i].qty--;if(its[i].qty<=0)its.splice(i,1);break}}render()};
ACT.qtyInc=el=>{UI.cart.items[+el.dataset.i].qty++;render()};
ACT.qtyDec=el=>{const i=+el.dataset.i;const it=UI.cart.items[i];it.qty--;if(it.qty<=0)UI.cart.items.splice(i,1);render()};
ACT.cartClear=()=>{UI.cart.items=[];UI.cart.manual=0;render()};
CHANGE.useCard=el=>{const it=UI.cart.items[+el.dataset.i];if(el.checked){const k=custCards(UI.cart.customerId).filter(k=>k.serviceId===it.serviceId)[0];it.cardId=k?k.id:undefined}else delete it.cardId;render()};
CHANGE.cartStaff=el=>{UI.cart.staffId=el.value};
INPUT.cartNote=el=>{UI.cart.note=el.value};
INPUT.cartManual=el=>{const v=el.value.trim();const c=v===''?0:toCents(v);UI.cart.manual=isNaN(c)?0:c;const q=quote(UI.cart);const pe=$('[data-stat="cart.payable"]');if(pe)pe.textContent='应收 '+money(q.payable);const b=$('.cartbar .btn');if(b)b.disabled=isNaN(c)||!!q.errs.length||!UI.cart.items.length;const e=$('#cartErr');if(e)e.textContent=isNaN(c)?'优惠金额格式不对':(q.errs[0]||'');if(e)e.classList.toggle('hidden',!(isNaN(c)||q.errs.length))};
function syncCartInputs(){const m=$('#cartManual');if(m){const v=m.value.trim();const c=v===''?0:toCents(v);if(isNaN(c))throw new Error('优惠金额格式不对');UI.cart.manual=c}const n=$('#cartNote');if(n)UI.cart.note=n.value.trim();const s=$('#cartStaff');if(s)UI.cart.staffId=s.value}
function summaryHtml(q){
  const memLines=q.lines.filter(l=>l.mode==='member'),disLines=q.lines.filter(l=>l.mode==='discount');
  return '<div class="kv"><span>原价合计</span><span class="money">'+money(q.originalTotal)+'</span></div>'+
   (memLines.length?'<div class="kv"><span>会员价优惠</span><span class="money neg">'+negMoney(sum(memLines,l=>l.lineOriginal-l.lineFinal))+'</span></div>':'')+
   (disLines.length?'<div class="kv"><span>会员折扣优惠</span><span class="money neg">'+negMoney(sum(disLines,l=>l.lineOriginal-l.lineFinal))+'</span></div>':'')+
   (q.cardDeduct?'<div class="kv"><span>次卡抵扣</span><span class="money neg\">'+negMoney(q.cardDeduct)+'</span></div>':'')+
   (q.manual?'<div class="kv"><span>手动优惠</span><span class="money neg\">'+negMoney(q.manual)+'</span></div>':'')+
   '<div class="kv total"><span>应收</span><span class="money" data-stat="co.payable">'+money(q.payable)+'</span></div>';
}
/* 收款组件：单一方式 / 组合支付 */
function payWidget(need,allowBalance,balance){
  const ms=['cash','wechat','alipay'].concat(allowBalance?['balance']:[]);balance=balance||0;
  const def=allowBalance&&balance>=need&&need>0?'balance':'cash';
  return '<div class="payw" data-need="'+need+'" data-bal="'+balance+'"><div class="pay">'+ms.map(m=>'<button data-act="payPick" data-m="'+m+'" class="'+(m===def?'on':'')+'" '+(m==='balance'&&balance<need?'disabled title="余额不够"':'')+'>'+payName(m)+(m==='balance'?'<br><span class="small">'+money(balance)+'</span>':'')+'</button>').join('')+'<button data-act="payCombo">组合支付</button></div>'+
   (allowBalance&&balance<need&&balance>0?'<button class="payhint" data-act="payComboBal" id="balHint">余额不够（剩 '+money(balance)+'），请用组合支付 ›<br><span class="small">点这里：自动填好余额 '+money(balance)+'，其余用现金等补齐</span></button>':'')+
   '<div class="cashgiven '+(def==='cash'?'':'hidden')+'"><div class="payrow"><span>顾客给了</span><input class="inp" inputmode="decimal" id="cashGiven" data-input="cashGivenInput" placeholder="顾客给的现金（选填，算找零）"></div><div class="change" data-change-out></div></div>'+
   '<div class="combo hidden">'+ms.map(m=>'<div class="payrow"><span>'+payName(m)+'</span><input class="inp" inputmode="decimal" data-pm="'+m+'" data-input="comboInput" placeholder="0"></div>').join('')+'<div class="muted" data-combo-left>还差 '+money(need)+'</div></div>'+
   '<p class="small muted" style="margin:6px 0 0">微信、支付宝在本软件里只做记账，没有接入真实支付，请用店里自己的收款码收钱。</p></div>';
}
ACT.payPick=el=>{const w=el.closest('.payw');$$('.pay button',w).forEach(b=>b.classList.remove('on'));el.classList.add('on');$('.combo',w).classList.add('hidden');w.dataset.combo='';$('.cashgiven',w).classList.toggle('hidden',el.dataset.m!=='cash');const bh=$('#balHint',w);if(bh)bh.classList.remove('hidden')};
ACT.payComboBal=el=>{const w=el.closest('.payw');ACT.payCombo($('[data-act="payCombo"]',w));const bi=$('input[data-pm="balance"]',w);if(bi){bi.value=yuanF(+w.dataset.bal).replace(/\.00$/,'');INPUT.comboInput(bi)}};
INPUT.cashGivenInput=el=>{const w=el.closest('.payw');const need=+w.dataset.need;const out=$('[data-change-out]',w);const v=el.value.trim();if(!v){out.textContent='';return}const g=toCents(v);
  out.innerHTML=isNaN(g)?'<span class="neg">金额格式不对</span>':g<need?'<span class="neg">还差 '+money(need-g)+'</span>':'找零 <span data-stat="pay.change">'+money(g-need)+'</span>'};
ACT.payCombo=el=>{const w=el.closest('.payw');$$('.pay button',w).forEach(b=>b.classList.remove('on'));el.classList.add('on');$('.combo',w).classList.remove('hidden');$('.cashgiven',w).classList.add('hidden');w.dataset.combo='1';const bh=$('#balHint',w);if(bh)bh.classList.add('hidden');INPUT.comboInput($('.combo input',w))};
function comboSums(w){let cash=0,other=0,bad=false;$$('input[data-pm]',w).forEach(i=>{const v=i.value.trim();if(!v)return;const c=toCents(v);if(isNaN(c)){bad=true;return}if(i.dataset.pm==='cash')cash+=c;else other+=c});return {cash,other,total:cash+other,bad}}
INPUT.comboInput=el=>{const w=el.closest('.payw');const need=+w.dataset.need;const s=comboSums(w);
  const l=$('[data-combo-left]',w);l.innerHTML=s.bad?'<span class="neg">有金额格式不对</span>':s.other>need?'<span class="neg">多填了 '+money(s.other-need)+'（只有现金可以多收找零），请改小</span>':s.total===need?'<span class="pos">✓ 金额已凑齐</span>':s.total<need?'还差 <b>'+money(need-s.total)+'</b>':'<span class="pos">✓ 已凑齐，现金找零 <b data-stat="combo.change">'+money(s.total-need)+'</b></span>'};
/* 读取收款：只有现金可以多收，多收部分算找零，账上只记应收 */
function readPay(root){const w=$('.payw',root);if(!w)return [];const need=+w.dataset.need;
  if(w.dataset.combo){const s=comboSums(w);if(s.bad)throw new Error('有金额格式不对');if(s.other>need)throw new Error('多填了 '+money(s.other-need)+'：只有现金可以多收找零，请改小微信/支付宝/余额');if(s.total<need)throw new Error('还差 '+money(need-s.total));
    const ps=[];$$('input[data-pm]',w).forEach(i=>{const c=toCents(i.value.trim()||'0');if(c>0)ps.push({method:i.dataset.pm,amount:c})});
    if(sum(ps.filter(p=>p.method==='balance'),p=>p.amount)>+w.dataset.bal)throw new Error('会员余额不够');
    const change=s.total-need;const cp=ps.find(p=>p.method==='cash');if(cp){cp.amount-=change}const out=ps.filter(p=>p.amount>0);out.change=change;out.given=s.cash;return out}
  const b=$('.pay button.on',w);const out=[{method:b.dataset.m,amount:need}];
  if(b.dataset.m==='cash'){const gi=$('#cashGiven',w);const v=gi?gi.value.trim():'';if(v){const g=toCents(v);if(isNaN(g))throw new Error('顾客给的现金金额格式不对');if(g<need)throw new Error('顾客给的现金不够，还差 '+money(need-g));out.given=g;out.change=g-need}}
  return out}
ACT.checkout=()=>{syncCartInputs();const q=quote(UI.cart);if(q.errs.length)throw new Error(q.errs[0]);if(!q.lines.length)throw new Error('请先选择项目');
  const c=UI.cart.customerId?D.customers[UI.cart.customerId]:null;const bal=c&&!memberExpired(c)?(c.principal||0)+(c.gift||0):0;
  openSheet({title:'结账',body:'<div class="card" style="margin-bottom:12px">'+q.lines.map(lineHtml).join('')+'<hr style="border:none;border-top:1px dashed var(--line)">'+summaryHtml(q)+'</div>'+(q.payable>0?'<div class="sec-title">收款方式</div>'+payWidget(q.payable,!!c&&c.isMember,bal):'<div class="banner info">全部用次卡抵扣，本单 0 元，点确认完成核销。</div>'),
    foot:'<button class="btn ghost" data-act="closeSheet">返回修改</button><button class="btn" data-act="confirmPay">'+(q.payable>0?'确认收款 '+money(q.payable):'确认核销')+'</button>'})};
function lineHtml(l){let d;
  if(l.mode==='member')d='原价 '+money(l.lineOriginal)+' → 会员价 '+money(l.lineFinal);
  else if(l.mode==='discount')d='原价 '+money(l.lineOriginal)+' → 会员'+rateText(l.rate)+' '+money(l.lineFinal);
  else d='原价 '+money(l.lineOriginal);
  if(l.cardId)d+=' · 次卡抵扣'+(l.redeem?'（付费'+l.redeem.paidUsed+'次、赠送'+l.redeem.giftUsed+'次）':'');
  return '<div class="kv" style="align-items:flex-start"><span style="color:var(--tx)">'+esc(l.name)+' ×'+l.qty+'<br><span class="small muted">'+d+'</span></span><span class="money">'+(l.cardId?'¥0':money(l.lineFinal))+'</span></div>'}
ACT.confirmPay=async el=>{const m=el.closest('.mask');const q=quote(UI.cart);const pays=q.payable>0?readPay(m):[];UI.cart.cashGiven=pays.given||0;UI.cart.change=pays.change||0;el.disabled=true;
  try{const o=await opCreateOrder(UI.cart,pays);closeSheet(m);UI.cart=newCart();render();showReceipt(o.id,true)}finally{el.disabled=false}};
/* ---------- 小票 ---------- */
function receiptHtml(o){const st=S();const c=o.customerId?D.customers[o.customerId]:null;
  return '<div class="receipt" id="rcpt"><div class="c"><b style="font-size:17px">'+esc(st.storeName)+'</b><div class="small muted">消费小票'+(o.isDemo?'（演示）':'')+'</div></div><hr>'+
  '<div class="kv"><span>单号</span><span>'+o.no+'</span></div><div class="kv"><span>时间</span><span>'+tstr(o.time)+'</span></div><div class="kv"><span>顾客</span><span>'+esc(o.customerName)+'</span></div>'+(o.staffId&&D.staff[o.staffId]?'<div class="kv"><span>服务员工</span><span>'+esc(D.staff[o.staffId].name)+'</span></div>':'')+'<hr>'+
  o.lines.map(lineHtml).join('')+'<hr>'+summaryHtml(o)+
  o.payments.map(p=>'<div class="kv"><span>'+payName(p.method)+'</span><span class="money">'+money(p.amount)+'</span></div>').join('')+
  (o.change?'<div class="kv"><span>顾客给了 / 找零</span><span class="money">'+money(o.cashGiven)+' / <b data-stat="rcpt.change">'+money(o.change)+'</b></span></div>':'')+
  (o.alloc&&o.alloc.length?'<div class="small muted">余额扣款：本金 '+money(sum(o.alloc.filter(a=>a.b==='principal'),a=>a.amt))+'，赠送 '+money(sum(o.alloc.filter(a=>a.b==='gift'),a=>a.amt))+'</div>':'')+
  (c&&c.isMember?'<div class="small muted">当前余额：本金 '+money(c.principal||0)+'，赠送 '+money(c.gift||0)+'</div>':'')+
  (o.lines.some(l=>l.cardId)&&c?'<div class="small muted">'+o.lines.filter(l=>l.cardId).map(l=>{const k=D.countCards[l.cardId];return k?esc(k.name)+' 剩 '+(k.remainingPaid+k.remainingGift)+' 次':''}).join('；')+'</div>':'')+
  (o.refunds.length?'<hr>'+o.refunds.map(r=>'<div class="kv"><span class="neg">'+(r.type==='revoke'?'撤销退回':'退款')+' · '+payName(r.method)+'</span><span class="money neg\">'+negMoney(r.amount)+'</span></div><div class="small muted">'+tstr(r.time)+(r.reason?' · '+esc(r.reason):'')+'</div>').join(''):'')+
  (o.note?'<hr><div class="small">备注：'+esc(o.note)+'</div>':'')+
  (o.status==='revoked'?'<div class="c" style="margin-top:8px"><span class="tag bad" style="font-size:15px">已撤销</span></div>':'')+
  '<hr><div class="c small muted">'+esc(st.address||'')+' '+esc(st.phone||'')+'<br>谢谢光临</div></div>'}
function showReceipt(oid,fresh){const o=D.orders[oid];
  const canRefund=o.status!=='revoked'&&o.payments.some(p=>p.amount-orderRefunded(o,p.method)>0);
  openSheet({title:fresh?(o.payable>0?'收款成功':'核销成功'):'订单详情',body:receiptHtml(o),
    foot:'<button class="btn ghost" data-act="printReceipt" data-id="'+oid+'">打印</button><button class="btn ghost" data-act="saveReceipt" data-id="'+oid+'">存图片</button>'+(fresh?'<button class="btn" data-act="closeSheet">完成</button>':(o.status!=='revoked'?(canRefund?'<button class="btn sec" data-act="refundOrder" data-id="'+oid+'">退款</button>':'')+'<button class="btn danger" data-act="revokeOrder" data-id="'+oid+'">撤销</button>':''))})}
ACT.printReceipt=el=>{const o=D.orders[el.dataset.id];printHtml(receiptHtml(o))};
function printHtml(html){let pa=$('#printArea');pa.innerHTML='<div style="max-width:380px;margin:0 auto;font-family:sans-serif">'+html+'</div>';setTimeout(()=>window.print(),50)}
ACT.saveReceipt=el=>{const o=D.orders[el.dataset.id];const st=S();
  const rows=[[st.storeName,'c',true],['消费小票'+(o.isDemo?'（演示）':''),'c'],'-',['单号 '+o.no],['时间 '+tstr(o.time)],['顾客 '+o.customerName],'-'];
  o.lines.forEach(l=>{rows.push([l.name+' ×'+l.qty,'l',false,l.cardId?'¥0':money(l.lineFinal)]);rows.push(['  原价'+money(l.lineOriginal)+(l.mode==='member'?' → 会员价'+money(l.lineFinal):l.mode==='discount'?' → 会员'+rateText(l.rate)+' '+money(l.lineFinal):'')+(l.cardId?' 次卡抵扣':''),'s'])});
  rows.push('-');rows.push(['原价合计','l',false,money(o.originalTotal)]);if(o.memberDiscount)rows.push(['会员优惠','l',false,negMoney(o.memberDiscount)]);if(o.cardDeduct)rows.push(['次卡抵扣','l',false,negMoney(o.cardDeduct)]);if(o.manual)rows.push(['手动优惠','l',false,negMoney(o.manual)]);
  rows.push(['应收','l',true,money(o.payable)]);o.payments.forEach(p=>rows.push([payName(p.method),'l',false,money(p.amount)]));o.refunds.forEach(r=>rows.push([(r.type==='revoke'?'撤销退回 ':'退款 ')+payName(r.method),'l',false,negMoney(r.amount)]));if(o.change)rows.push(['顾客给了'+money(o.cashGiven)+' 找零','l',false,money(o.change)]);
  if(o.status==='revoked')rows.push(['【已撤销】','c',true]);rows.push('-');rows.push(['谢谢光临','c']);
  const W=600,lh=40;const cv=document.createElement('canvas');cv.width=W;cv.height=rows.length*lh+60;const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,W,cv.height);g.fillStyle='#222';let y=50;
  rows.forEach(r=>{if(r==='-'){g.strokeStyle='#ccc';g.setLineDash([6,4]);g.beginPath();g.moveTo(30,y-12);g.lineTo(W-30,y-12);g.stroke();y+=lh*0.6;return}
    g.font=(r[2]?'bold 26px':r[1]==='s'?'20px':'24px')+' sans-serif';g.fillStyle=r[1]==='s'?'#888':'#222';g.textAlign=r[1]==='c'?'center':'left';g.fillText(r[0],r[1]==='c'?W/2:30,y);if(r[3]){g.textAlign='right';g.fillText(r[3],W-30,y)}y+=lh});
  cv.toBlob(b=>download('小票_'+o.no+'.png',b),'image/png')};
/* ---------- 订单 ---------- */
function ordersHtml(){const f=UI.orderFilter;const t0=dayStart(now());
  let os=all('orders').sort((a,b)=>b.time-a.time);
  if(f.range==='today')os=os.filter(o=>o.time>=t0);if(f.range==='7d')os=os.filter(o=>o.time>=t0-6*86400000);if(f.range==='30d')os=os.filter(o=>o.time>=t0-29*86400000);
  if(f.status!=='all')os=os.filter(o=>f.status==='refund'?o.status==='partial'||o.status==='refunded':o.status===f.status);
  if(f.q){const q=f.q.trim();os=os.filter(o=>o.no.includes(q)||(o.customerName||'').includes(q)||(o.customerId&&D.customers[o.customerId]&&(D.customers[o.customerId].phone||'').includes(q)))}
  const fk=JSON.stringify(f);if(UI.orderKey!==fk){UI.orderKey=fk;UI.orderShow=100}const show=UI.orderShow||100;
  const valid=os.filter(o=>o.status!=='revoked');const rec=sum(valid,orderReceived),gift=sum(valid,orderGiftNet);const rv=os.filter(o=>o.status==='revoked');
  const foot=f.status==='revoked'?'<p class="muted small" style="text-align:center" id="ordTotal">共 '+os.length+' 单已撤销 · 合计营业额 <span data-stat="orders.received">¥0</span><br>已撤销金额 <span data-stat="orders.revoked">'+money(sum(rv,o=>o.payable))+'</span>（已全部退回顾客，不是收入）</p>':'<p class="muted small" style="text-align:center" id="ordTotal">共 '+os.length+' 单'+(rv.length?'（含已撤销 '+rv.length+' 单）':'')+' · <b>合计营业额 <span data-stat="orders.received">'+money(rec)+'</span></b><br>已去掉撤销单、减去退款；'+(gift?'会员赠送金付的 '+money(gift)+' 不算营业额；':'')+'次卡核销单是 0 元</p>';
  return '<div class="search">'+ic('search')+'<input id="ordQ" value="'+esc(f.q)+'" placeholder="单号 / 顾客姓名 / 手机号" data-input="ordQ" autocomplete="off"></div>'+
  '<div class="chips">'+[['today','今天'],['7d','近7天'],['30d','近30天'],['all','全部']].map(x=>'<button class="chip '+(f.range===x[0]?'on':'')+'" data-act="ordRange" data-v="'+x[0]+'">'+x[1]+'</button>').join('')+'</div>'+
  '<div class="chips">'+[['all','全部状态'],['normal','正常'],['refund','有退款'],['revoked','已撤销']].map(x=>'<button class="chip '+(f.status===x[0]?'on':'')+'" data-act="ordStatus" data-v="'+x[0]+'">'+x[1]+'</button>').join('')+'</div>'+
  '<div class="card"><div class="list" id="orderList">'+(os.length?os.slice(0,show).map(orderRow).join(''):'<div class="empty">没有符合条件的订单</div>')+'</div>'+(os.length>show?'<button class="btn sec block" data-act="ordMore" style="margin-top:10px">再显示 100 单（还有 '+(os.length-show)+' 单）</button>':'')+'</div>'+foot}
ACT.ordMore=()=>{UI.orderShow=(UI.orderShow||100)+100;render()};
function orderRow(o){const st={normal:'',partial:'<span class="tag warn">部分退款</span>',refunded:'<span class="tag warn">已退款</span>',revoked:'<span class="tag bad">已撤销</span>'}[o.status];
  return '<div class="item tap" data-act="openOrder" data-id="'+o.id+'" data-no="'+o.no+'"><div class="grow"><div class="t">'+esc(o.customerName)+' '+st+(o.lines.some(l=>l.cardId)?'<span class="tag gold">核销</span>':'')+'</div><div class="d">'+tstr(o.time)+' · '+o.no+'</div><div class="d">'+esc(o.lines.map(l=>l.name+'×'+l.qty).join('、'))+'</div></div><div class="r"><div class="money" style="font-weight:600">'+money(o.payable)+'</div><div class="small muted">'+esc(o.payments.map(p=>payName(p.method)).join('+')||'次卡')+'</div></div></div>'}
ACT.ordRange=el=>{UI.orderFilter.range=el.dataset.v;render()};
ACT.ordStatus=el=>{UI.orderFilter.status=el.dataset.v;render()};
INPUT.ordQ=el=>{UI.orderFilter.q=el.value;const pos=el.selectionStart;render();const n=$('#ordQ');if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(e){}}};
ACT.openOrder=el=>showReceipt(el.dataset.id,false);
ACT.refundOrder=el=>{const o=D.orders[el.dataset.id];const ms=o.payments.filter(p=>p.amount-orderRefunded(o,p.method)>0);
  const m=openSheet({title:'订单退款',body:'<div class="banner info">按原收款方式退回。退回会员余额时，本金和赠送金按当初扣的原路退回，并写入流水。</div>'+fld('退回方式',sel('rfM',ms.map(p=>[p.method,payName(p.method)+'（最多可退 '+money(p.amount-orderRefunded(o,p.method))+'）']),ms[0]&&ms[0].method))+fld('退款金额（元）',moneyInp('rfAmt',ms[0]?ms[0].amount-orderRefunded(o,ms[0].method):0,'data-input="rfCheck" data-id="'+o.id+'"'))+'<div class="small" id="rfHint" style="margin:-6px 0 10px"></div>'+fld('原因',inp('rfReason','','placeholder="选填"')),
    foot:'<button class="btn ghost" data-act="closeSheet">取消</button><button class="btn danger" data-act="doRefund" data-id="'+o.id+'">确认退款</button>'});
  const sm=$('#rfM',m);if(sm){sm.setAttribute('data-change','rfCheck');sm.dataset.id=o.id}rfCheck(m,o.id)};
/* 输入退款金额时就提示「最多可退」，超了立刻标红、按钮变灰 */
function rfCheck(m,oid){const o=D.orders[oid];const method=$('#rfM',m).value;const can=orderPaid(o,method)-orderRefunded(o,method);const v=$('#rfAmt',m).value.trim();const c=toCents(v);const h=$('#rfHint',m);const b=$('[data-act="doRefund"]',m);
  const bad=v!==''&&(isNaN(c)||c>can||c<=0);h.className='small '+(bad?'neg':'muted');h.textContent=isNaN(c)&&v!==''?'金额格式不对':(c>can?'超过了！'+payName(method)+'最多可退 '+money(can):payName(method)+'最多可退 '+money(can));if(b)b.disabled=bad}
INPUT.rfCheck=el=>rfCheck(el.closest('.mask'),el.dataset.id);CHANGE.rfCheck=el=>rfCheck(el.closest('.mask'),el.dataset.id);
ACT.doRefund=async el=>{const m=el.closest('.mask');const amt=readMoney('rfAmt');const method=val('rfM');
  if(!await confirmBox({title:'确认退款',html:'从<b>'+payName(method)+'</b>退给顾客 <b>'+money(amt)+'</b>。'+(method==='balance'?'<br>钱会退回到会员余额里。':'<br>请你实际把钱退给顾客。'),danger:true,ok:'确认退款'}))return;
  await opRefundOrder(el.dataset.id,method,amt,val('rfReason',m));closeAllSheets();toast('退款完成，已记流水');render();showReceipt(el.dataset.id,false)};
ACT.revokeOrder=async el=>{const o=D.orders[el.dataset.id];const parts=[];
  o.payments.forEach(p=>{const r=p.amount-orderRefunded(o,p.method);if(r>0)parts.push(payName(p.method)+' '+money(r)+(p.method==='balance'?'（退回会员余额）':''))});
  o.lines.filter(l=>l.cardId).forEach(l=>parts.push(l.name+' '+l.qty+' 次（退回次卡）'));
  const ok=await confirmBox({title:'撤销整单',html:'撤销后这单作废，以下内容原路退回：<br>· '+(parts.join('<br>· ')||'无')+'<br><span class="small muted">撤销会写入流水，不能再恢复。</span>',input:'撤销原因（选填）',danger:true,ok:'确认撤销'});
  if(ok===false)return;await opRevokeOrder(o.id,typeof ok==='string'?ok:'');closeAllSheets();toast('订单已撤销');render();showReceipt(o.id,false)};
