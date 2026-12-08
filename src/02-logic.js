/* ================= 业务逻辑（全部整数分） ================= */
function clone(o){return JSON.parse(JSON.stringify(o))}
function isActiveMember(c){return !!(c&&c.isMember&&(!c.expireAt||c.expireAt>=dayStart(now())))}
function memberExpired(c){return !!(c&&c.isMember&&c.expireAt&&c.expireAt<dayStart(now()))}
function discountRateFor(svc){
  const ds=all('discounts').filter(d=>d.enabled&&d.rate>0&&d.rate<1000);
  const d=ds.find(d=>d.type==='service'&&d.target===svc.id)||ds.find(d=>d.type==='category'&&d.target===svc.categoryId)||ds.find(d=>d.type==='all');
  return d?d.rate:null;
}
/* 价格规则（不叠加）：会员价 > 会员折扣 > 原价；手动优惠最后减 */
function priceLine(svc,qty,member){
  const lineOriginal=svc.price*qty;let mode='original',rate=null,lineFinal=lineOriginal;
  if(member){
    if(svc.memberPrice!=null&&svc.memberPrice!==''){mode='member';lineFinal=svc.memberPrice*qty}
    else if(svc.joinDiscount){const r=discountRateFor(svc);if(r){mode='discount';rate=r;lineFinal=applyRate(lineOriginal,r)}}
  }
  return {serviceId:svc.id,name:svc.name,qty,price:svc.price,memberPrice:svc.memberPrice==null?null:svc.memberPrice,mode,rate,lineOriginal,lineFinal};
}
function quote(cart){
  const c=cart.customerId?D.customers[cart.customerId]:null;const member=isActiveMember(c);
  const lines=[];const errs=[];
  for(const it of cart.items){const svc=D.services[it.serviceId];if(!svc){errs.push('项目不存在');continue}
    const l=priceLine(svc,it.qty,member);
    if(it.cardId){const card=D.countCards[it.cardId];
      if(!card||card.customerId!==cart.customerId||card.serviceId!==svc.id)errs.push(svc.name+'：次卡不匹配');
      else if(card.remainingPaid+card.remainingGift<it.qty)errs.push(svc.name+'：次卡剩余次数不够');
      else if(card.expireAt&&card.expireAt<dayStart(now()))errs.push(svc.name+'：次卡已过期');
      l.cardId=it.cardId;l.cardName=card?card.name:''}
    lines.push(l)}
  const originalTotal=sum(lines,l=>l.lineOriginal);
  const memberDiscount=sum(lines,l=>l.lineOriginal-l.lineFinal);
  const cardDeduct=sum(lines.filter(l=>l.cardId),l=>l.lineFinal);
  const subtotal=sum(lines.filter(l=>!l.cardId),l=>l.lineFinal);
  const manual=cart.manual||0;
  if(manual<0)errs.push('手动优惠不能是负数');
  if(manual>subtotal)errs.push('手动优惠不能超过应付金额');
  const payable=Math.max(0,subtotal-manual);
  return {lines,originalTotal,memberDiscount,cardDeduct,subtotal,manual,payable,member,errs};
}
function cardRedeemCalc(card,qty){
  const paidUsed=Math.min(qty,card.remainingPaid);const giftUsed=qty-paidUsed;
  if(giftUsed>card.remainingGift)throw new Error('次卡剩余次数不够');
  let value=0,consumed=card.consumedValue,rem=card.remainingPaid;const per=Math.floor(card.price/card.paidTimes);
  for(let i=0;i<paidUsed;i++){rem--;const v=rem===0?card.price-consumed:per;value+=v;consumed+=v}
  return {paidUsed,giftUsed,value};
}
function lotsOf(cid,map){
  const src=map?Object.values(map):all('recharges');
  return src.filter(r=>r.customerId===cid&&r.kind!=='package'&&r.status==='active').sort((a,b)=>a.time-b.time);
}
function balanceOf(cid){const l=lotsOf(cid);return {principal:sum(l,x=>x.principalLeft),gift:sum(l,x=>x.giftLeft)}}
function deductOrder(){return S().deductOrder==='gift'?['gift','principal']:['principal','gift']}
/* 从批次里扣余额，返回分配明细 */
function allocate(cid,amount,lotMap,buckets){
  const lots=lotsOf(cid,lotMap);const alloc=[];let rem=amount;
  for(const b of (buckets||deductOrder())){for(const lot of lots){if(rem<=0)break;const take=Math.min(rem,lot[b+'Left']);if(take>0){lot[b+'Left']-=take;rem-=take;alloc.push({lotId:lot.id,b,amt:take,back:0})}}}
  if(rem>0)throw new Error('会员余额不足');
  return alloc;
}
function restoreAlloc(alloc,amount,lotMap,cid,extraPuts){
  let rem=amount;const got={principal:0,gift:0};
  for(let i=alloc.length-1;i>=0&&rem>0;i--){const a=alloc[i];const can=a.amt-a.back;const r=Math.min(can,rem);if(r<=0)continue;
    let lot=lotMap[a.lotId];
    if(!lot||lot.status!=='active'){ // 原批次已退款，退回到新的“退回”批次
      lot=Object.values(lotMap).find(x=>x.kind==='return'&&x.customerId===cid&&x.status==='active'&&x._new);
      if(!lot){lot={id:uid(),kind:'return',customerId:cid,time:now(),principal:0,gift:0,principalLeft:0,giftLeft:0,status:'active',note:'退款退回',_new:true};lotMap[lot.id]=lot}
    }
    lot[a.b+'Left']+=r;if(lot.kind==='return')lot[a.b]+=r;a.back+=r;got[a.b]+=r;rem-=r}
  if(rem>0)throw new Error('退回余额超出原扣款');
  return got;
}
function lotMapFor(cid){const m={};all('recharges').filter(r=>r.customerId===cid&&r.kind!=='package').forEach(r=>m[r.id]=clone(r));return m}
function lotPuts(map){return Object.values(map).map(l=>{const x=Object.assign({},l);delete x._new;return x})}
function ledgerEntry(o){return Object.assign({id:uid(),time:now(),principalDelta:0,giftDelta:0,countDelta:0,consumeValue:0,cashRefund:0,note:''},o)}
let BUSY=false;
async function runOp(fn){ // 防重复点击
  if(BUSY)throw new Error('上一个操作还在处理，请稍候');
  BUSY=true;try{return await fn()}finally{BUSY=false}
}
function checkPayments(payments,need,allowBalance){
  const ps=payments.filter(p=>p.amount>0);
  for(const p of payments){if(!Number.isInteger(p.amount)||p.amount<0)throw new Error('金额格式不对')}
  for(const p of ps){if(!['cash','wechat','alipay','balance'].includes(p.method))throw new Error('收款方式不对');if(p.method==='balance'&&!allowBalance)throw new Error('这里不能用会员余额支付')}
  const tot=sum(ps,p=>p.amount);
  if(tot!==need)throw new Error('收款合计 '+money(tot)+'，应收 '+money(need)+'，还差 '+money(need-tot));
  const merged={};ps.forEach(p=>merged[p.method]=(merged[p.method]||0)+p.amount);
  return Object.keys(merged).map(m=>({method:m,amount:merged[m]}));
}
/* ---------- 开单 / 核销 ---------- */
async function opCreateOrder(cart,payments){return runOp(async()=>{
  const q=quote(cart);if(q.errs.length)throw new Error(q.errs[0]);
  if(!q.lines.length)throw new Error('请先选择服务项目');
  const c=cart.customerId?clone(D.customers[cart.customerId]):null;
  const pays=checkPayments(payments,q.payable,true);
  const balPay=sum(pays.filter(p=>p.method==='balance'),p=>p.amount);
  if(balPay>0){if(!c)throw new Error('散客不能用会员余额');if(memberExpired(c))throw new Error('会员已过期，不能用余额，请先在客户详情延期');}
  const t=now();const {rec,no}=await nextNo('D');const oid=uid();
  const puts={orders:[],ledger:[],meta:[rec]};
  let alloc=[];let lotMap=null;
  if(balPay>0){lotMap=lotMapFor(c.id);alloc=allocate(c.id,balPay,lotMap);
    const dp=sum(alloc.filter(a=>a.b==='principal'),a=>a.amt),dg=sum(alloc.filter(a=>a.b==='gift'),a=>a.amt);
    c.principal-=dp;c.gift-=dg;if(c.principal<0||c.gift<0)throw new Error('余额异常，已阻止');
    puts.ledger.push(ledgerEntry({time:t,customerId:c.id,type:'consume',principalDelta:-dp,giftDelta:-dg,principalAfter:c.principal,giftAfter:c.gift,refType:'order',refId:oid,refNo:no,staffId:cart.staffId||'',note:'消费扣款'}));
    puts.recharges=lotPuts(lotMap)}
  const cardPuts={};let consumeTotal=0;
  for(const l of q.lines){if(!l.cardId)continue;const card=cardPuts[l.cardId]||clone(D.countCards[l.cardId]);
    const r=cardRedeemCalc(card,l.qty);card.remainingPaid-=r.paidUsed;card.remainingGift-=r.giftUsed;card.consumedValue+=r.value;cardPuts[l.cardId]=card;
    l.redeem=r;consumeTotal+=r.value;
    puts.ledger.push(ledgerEntry({time:t,customerId:c.id,type:'redeem',countDelta:-l.qty,cardId:card.id,serviceId:l.serviceId,countAfter:card.remainingPaid+card.remainingGift,consumeValue:r.value,refType:'order',refId:oid,refNo:no,staffId:cart.staffId||'',note:'计次核销 '+l.name+'（付费'+r.paidUsed+'次、赠送'+r.giftUsed+'次，消耗 '+money(r.value)+'）'}))}
  if(Object.keys(cardPuts).length)puts.countCards=Object.values(cardPuts);
  const order={id:oid,no,time:t,customerId:c?c.id:null,customerName:c?c.name:'散客',lines:q.lines,originalTotal:q.originalTotal,memberDiscount:q.memberDiscount,cardDeduct:q.cardDeduct,subtotal:q.subtotal,manual:q.manual,payable:q.payable,payments:pays,alloc,consumeValue:consumeTotal,staffId:cart.staffId||'',note:cart.note||'',status:'normal',refunds:[],refunded:0,appointmentId:cart.appointmentId||'',isDemo:!!cart.isDemo,cashGiven:cart.cashGiven||0,change:cart.change||0};
  puts.orders.push(order);
  if(c){c.totalSpent=(c.totalSpent||0)+q.payable+consumeTotal;c.lastVisit=t;puts.customers=[c]}
  if(cart.appointmentId&&D.appointments[cart.appointmentId]){const ap=clone(D.appointments[cart.appointmentId]);ap.status='done';ap.orderId=oid;puts.appointments=[ap]}
  await commit({put:puts});return order;
})}
function allocSum(o,b){return sum((o.alloc||[]).filter(a=>a.b===b),a=>a.amt)}
function refundSplit(f,b){if(f.method!=='balance')return 0;if(f.p==null&&f.g==null)return b==='principal'?f.amount:0;return b==='principal'?(f.p||0):(f.g||0)}
/* 一张订单的实收 = 应收 − 退款 − 赠送金净支付（赠送金不算实收） */
function orderReceived(o){return o.payable-o.refunded-(allocSum(o,'gift')-sum(o.refunds,f=>refundSplit(f,'gift')))}
function orderGiftNet(o){return allocSum(o,'gift')-sum(o.refunds,f=>refundSplit(f,'gift'))}
function orderPaid(o,m){return sum(o.payments.filter(p=>p.method===m),p=>p.amount)}
function orderRefunded(o,m){return sum(o.refunds.filter(r=>r.method===m),r=>r.amount)}
/* 部分退款（按收款方式原路退） */
async function opRefundOrder(oid,method,amount,reason){return runOp(async()=>{
  const o=clone(D.orders[oid]);if(!o)throw new Error('订单不存在');if(o.status==='revoked')throw new Error('订单已撤销');
  if(!Number.isInteger(amount)||amount<=0)throw new Error('请输入正确的退款金额');
  const can=orderPaid(o,method)-orderRefunded(o,method);if(amount>can)throw new Error(payName(method)+' 最多可退 '+money(can));
  const t=now();const puts={orders:[o],ledger:[]};let split=null;
  const c=o.customerId?clone(D.customers[o.customerId]):null;
  if(method==='balance'){const lotMap=lotMapFor(c.id);const got=restoreAlloc(o.alloc,amount,lotMap,c.id);c.principal+=got.principal;c.gift+=got.gift;
    split={p:got.principal,g:got.gift};puts.recharges=lotPuts(lotMap);puts.ledger.push(ledgerEntry({time:t,customerId:c.id,type:'refund_order',principalDelta:got.principal,giftDelta:got.gift,principalAfter:c.principal,giftAfter:c.gift,refType:'order',refId:o.id,refNo:o.no,note:'订单退款退回余额'+(reason?'：'+reason:'')}))}
  o.refunds.push(Object.assign({time:t,method,amount,type:'refund',reason:reason||''},split||{}));o.refunded+=amount;
  o.status=o.refunded>=o.payable&&!o.lines.some(l=>l.cardId)?'refunded':'partial';
  if(c){c.totalSpent=Math.max(0,(c.totalSpent||0)-amount);puts.customers=[c]}
  await commit({put:puts});return o;
})}
/* 撤销整单：余额、次数、现金全部原路退回 */
async function opRevokeOrder(oid,reason){return runOp(async()=>{
  const o=clone(D.orders[oid]);if(!o)throw new Error('订单不存在');if(o.status==='revoked')throw new Error('订单已经撤销过了');
  const t=now();const puts={orders:[o],ledger:[]};const c=o.customerId?clone(D.customers[o.customerId]):null;let back=0;
  for(const p of o.payments){const rem=p.amount-orderRefunded(o,p.method);if(rem<=0)continue;let split=null;
    if(p.method==='balance'){split={};const lotMap=lotMapFor(c.id);const got=restoreAlloc(o.alloc,rem,lotMap,c.id);split.p=got.principal;split.g=got.gift;c.principal+=got.principal;c.gift+=got.gift;puts.recharges=lotPuts(lotMap);
      puts.ledger.push(ledgerEntry({time:t,customerId:c.id,type:'revoke_order',principalDelta:got.principal,giftDelta:got.gift,principalAfter:c.principal,giftAfter:c.gift,refType:'order',refId:o.id,refNo:o.no,note:'撤销订单退回余额'}))}
    o.refunds.push(Object.assign({time:t,method:p.method,amount:rem,type:'revoke',reason:reason||''},split||{}));o.refunded+=rem;back+=rem}
  const cards={};let cv=0;
  for(const l of o.lines){if(!l.cardId||!l.redeem)continue;const card=cards[l.cardId]||clone(D.countCards[l.cardId]);
    card.remainingPaid+=l.redeem.paidUsed;card.remainingGift+=l.redeem.giftUsed;card.consumedValue-=l.redeem.value;if(card.status==='refunded')throw new Error('次卡已退卡，不能撤销该核销单');cards[l.cardId]=card;cv+=l.redeem.value;
    puts.ledger.push(ledgerEntry({time:t,customerId:c.id,type:'revoke_redeem',countDelta:l.qty,cardId:card.id,serviceId:l.serviceId,countAfter:card.remainingPaid+card.remainingGift,consumeValue:-l.redeem.value,refType:'order',refId:o.id,refNo:o.no,note:'撤销核销 '+l.name+'，次数退回'}))}
  if(Object.keys(cards).length)puts.countCards=Object.values(cards);
  o.status='revoked';o.revokeTime=t;o.revokeReason=reason||'';
  if(c){c.totalSpent=Math.max(0,(c.totalSpent||0)-back-cv);puts.customers=[c]}
  await commit({put:puts});return o;
})}
/* ---------- 充值 ---------- */
async function opRecharge(cid,principal,gift,payments,opt){return runOp(async()=>{
  opt=opt||{};const c=clone(D.customers[cid]);if(!c)throw new Error('请选择客户');
  if(!Number.isInteger(principal)||principal<=0)throw new Error('充值金额要大于 0');
  if(!Number.isInteger(gift)||gift<0)throw new Error('赠送金额不能为负');
  const pays=checkPayments(payments,principal,false);const t=now();const {rec,no}=await nextNo('C');
  const r={id:uid(),no,kind:'balance',customerId:cid,customerName:c.name,time:t,principal,gift,principalLeft:principal,giftLeft:gift,payments:pays,planId:opt.planId||'',planName:opt.planName||'',staffId:opt.staffId||'',status:'active',refunds:[],isDemo:!!opt.isDemo};
  const first=!c.isMember;c.isMember=true;if(first)c.memberSince=t;c.principal=(c.principal||0)+principal;c.gift=(c.gift||0)+gift;
  if(opt.expireAt!==undefined)c.expireAt=opt.expireAt;
  const le=ledgerEntry({time:t,customerId:cid,type:'recharge',principalDelta:principal,giftDelta:gift,principalAfter:c.principal,giftAfter:c.gift,refType:'recharge',refId:r.id,refNo:no,staffId:opt.staffId||'',note:(first?'开卡充值':'充值')+(opt.planName?'（'+opt.planName+'）':'')});
  await commit({put:{recharges:[r],customers:[c],ledger:[le],meta:[rec]}});return r;
})}
/* 充值退款规则：实退 = 剩余本金 − 已用赠送金（不小于0），剩余赠送金作废 */
function rechargeRefundCalc(r){const X=r.principalLeft;const Y=r.gift-r.giftLeft;return {X,Y,giftLeft:r.giftLeft,refund:Math.max(0,X-Y)}}
async function opRefundRecharge(rid,method,reason){return runOp(async()=>{
  const r=clone(D.recharges[rid]);if(!r||r.kind!=='balance')throw new Error('充值记录不存在');if(r.status!=='active')throw new Error('这笔充值已经退过了');
  if(!['cash','wechat','alipay'].includes(method))throw new Error('请选择退款方式');
  const k=rechargeRefundCalc(r);const c=clone(D.customers[r.customerId]);const t=now();
  c.principal-=k.X;c.gift-=k.giftLeft;if(c.principal<0||c.gift<0)throw new Error('余额异常，已阻止');
  r.principalLeft=0;r.giftLeft=0;r.status='refunded';r.refunds.push({time:t,method,amount:k.refund,reason:reason||'',X:k.X,Y:k.Y,giftVoid:k.giftLeft});
  const le=ledgerEntry({time:t,customerId:c.id,type:'refund_recharge',principalDelta:-k.X,giftDelta:-k.giftLeft,principalAfter:c.principal,giftAfter:c.gift,cashRefund:k.refund,refType:'recharge',refId:r.id,refNo:r.no,note:'充值退款：剩余本金'+money(k.X)+' − 已用赠送'+money(k.Y)+' = 实退'+money(k.refund)+'，作废赠送'+money(k.giftLeft)});
  await commit({put:{recharges:[r],customers:[c],ledger:[le]}});return k;
})}
/* ---------- 次卡 ---------- */
async function opBuyPackage(cid,pkgId,payments,opt){return runOp(async()=>{
  opt=opt||{};const c=clone(D.customers[cid]);const p=D.packages[pkgId];if(!c||!p)throw new Error('请选择客户和套餐');
  if(!p.enabled)throw new Error('该套餐已停用');const svc=D.services[p.serviceId];if(!svc)throw new Error('套餐对应的项目不存在');
  const pays=checkPayments(payments,p.price,false);const t=now();const {rec,no}=await nextNo('K');
  const saleId=uid();const cardId=uid();
  const card={id:cardId,customerId:cid,serviceId:p.serviceId,packageId:p.id,name:p.name,price:p.price,paidTimes:p.times,giftTimes:p.giftTimes||0,remainingPaid:p.times,remainingGift:p.giftTimes||0,consumedValue:0,expireAt:p.validDays?dayStart(t)+p.validDays*86400000:null,saleId,time:t,status:'active',isDemo:!!opt.isDemo};
  const sale={id:saleId,no,kind:'package',customerId:cid,customerName:c.name,time:t,amount:p.price,cardId,packageName:p.name,payments:pays,staffId:opt.staffId||'',status:'active',refunds:[],isDemo:!!opt.isDemo};
  const first=!c.isMember;c.isMember=true;if(first)c.memberSince=t;
  const le=ledgerEntry({time:t,customerId:cid,type:'buy_package',countDelta:card.paidTimes+card.giftTimes,cardId,serviceId:p.serviceId,countAfter:card.paidTimes+card.giftTimes,refType:'recharge',refId:saleId,refNo:no,staffId:opt.staffId||'',note:'购买次卡 '+p.name+'（付费'+p.times+'次'+(p.giftTimes?'+赠送'+p.giftTimes+'次':'')+'，预收 '+money(p.price)+'）'});
  await commit({put:{recharges:[sale],countCards:[card],customers:[c],ledger:[le],meta:[rec]}});return card;
})}
function packageRefundCalc(card){return {price:card.price,consumed:card.consumedValue,refund:card.price-card.consumedValue,paidLeft:card.remainingPaid,giftLeft:card.remainingGift}}
async function opRefundPackage(cardId,method,reason){return runOp(async()=>{
  const card=clone(D.countCards[cardId]);if(!card||card.status!=='active')throw new Error('次卡不可退');
  if(!['cash','wechat','alipay'].includes(method))throw new Error('请选择退款方式');
  const sale=clone(D.recharges[card.saleId]);const k=packageRefundCalc(card);const t=now();
  const cnt=card.remainingPaid+card.remainingGift;card.remainingPaid=0;card.remainingGift=0;card.status='refunded';card.consumedValue=card.price;card.refundAmount=k.refund;
  sale.status='refunded';sale.refunds.push({time:t,method,amount:k.refund,reason:reason||''});
  const le=ledgerEntry({time:t,customerId:card.customerId,type:'refund_package',countDelta:-cnt,cardId,serviceId:card.serviceId,countAfter:0,cashRefund:k.refund,refType:'recharge',refId:sale.id,refNo:sale.no,note:'退次卡：售价'+money(k.price)+' − 已消耗'+money(k.consumed)+' = 实退'+money(k.refund)+'，剩余'+cnt+'次作废'});
  await commit({put:{countCards:[card],recharges:[sale],ledger:[le]}});return k;
})}
/* ---------- 调整 ---------- */
async function opAdjustBalance(cid,bucket,delta,reason){return runOp(async()=>{
  if(!reason||!reason.trim())throw new Error('请填写调整原因');if(!Number.isInteger(delta)||delta===0)throw new Error('请输入调整金额');
  const c=clone(D.customers[cid]);const t=now();const puts={customers:[c],ledger:[]};
  if(delta>0){const lot={id:uid(),kind:'adjust',customerId:cid,time:t,principal:bucket==='principal'?delta:0,gift:bucket==='gift'?delta:0,principalLeft:bucket==='principal'?delta:0,giftLeft:bucket==='gift'?delta:0,status:'active',note:reason};puts.recharges=[lot]}
  else{const m=lotMapFor(cid);allocate(cid,-delta,m,[bucket]);puts.recharges=lotPuts(m)}
  c[bucket]+=delta;if(c[bucket]<0)throw new Error('调整后余额不能为负');
  if(!c.isMember){c.isMember=true;c.memberSince=t}
  puts.ledger.push(ledgerEntry({time:t,customerId:cid,type:'adjust',principalDelta:bucket==='principal'?delta:0,giftDelta:bucket==='gift'?delta:0,principalAfter:c.principal,giftAfter:c.gift,note:(bucket==='gift'?'赠送金':'本金')+'调整：'+reason}));
  await commit({put:puts});
})}
async function opGiftCount(cardId,delta,reason){return runOp(async()=>{
  if(!reason||!reason.trim())throw new Error('请填写原因');if(!Number.isInteger(delta)||delta===0)throw new Error('请输入次数');
  const card=clone(D.countCards[cardId]);if(!card||card.status!=='active')throw new Error('次卡不可用');
  if(delta<0&&-delta>card.remainingGift)throw new Error('只能扣减赠送次数（剩'+card.remainingGift+'次）；付费次数请用核销或退卡');
  card.remainingGift+=delta;card.giftTimes+=delta;
  const le=ledgerEntry({customerId:card.customerId,type:delta>0?'gift_count':'adjust_count',countDelta:delta,cardId,serviceId:card.serviceId,countAfter:card.remainingPaid+card.remainingGift,note:(delta>0?'赠送次数：':'扣减赠送次数：')+reason});
  await commit({put:{countCards:[card],ledger:[le]}});
})}
/* ---------- 经营统计 ---------- */
function stats(from,to){
  const inR=t=>t>=from&&t<to;
  const orders=all('orders');const r={};
  const created=orders.filter(o=>inR(o.time));
  r.salesGross=sum(created,o=>o.payable);
  const refundEv=[];orders.forEach(o=>o.refunds.forEach(f=>{if(inR(f.time))refundEv.push(Object.assign({orderId:o.id},f))}));
  r.salesRefund=sum(refundEv,f=>f.amount);
  r.serviceNet=r.salesGross-r.salesRefund;
  r.byMethod={};['cash','wechat','alipay','balance'].forEach(m=>{r.byMethod[m]=sum(created,o=>orderPaid(o,m))-sum(refundEv.filter(f=>f.method===m),f=>f.amount)});
  const led=all('ledger').filter(l=>inR(l.time));
  r.cardConsume=sum(led.filter(l=>l.type==='redeem'||l.type==='revoke_redeem'),l=>l.consumeValue);
  r.balP=sum(created,o=>allocSum(o,'principal'))-sum(refundEv,f=>refundSplit(f,'principal'));
  r.giftPaid=sum(created,o=>allocSum(o,'gift'))-sum(refundEv,f=>refundSplit(f,'gift'));
  /* 营业额（received）= 现金+微信+支付宝+会员本金（已减退款），不含赠送金和次卡 */
  r.received=r.byMethod.cash+r.byMethod.wechat+r.byMethod.alipay+r.balP;
  r.serviceTotal=r.received+r.giftPaid+r.cardConsume;r.actualService=r.serviceTotal;
  const recs=all('recharges').filter(x=>x.kind==='balance'||x.kind==='package');
  r.rechargeIn=sum(recs.filter(x=>x.kind==='balance'&&inR(x.time)),x=>x.principal);
  r.rechargeGift=sum(recs.filter(x=>x.kind==='balance'&&inR(x.time)),x=>x.gift);
  r.packageIn=sum(recs.filter(x=>x.kind==='package'&&inR(x.time)),x=>x.amount);
  const prRef=[];recs.forEach(x=>x.refunds.forEach(f=>{if(inR(f.time))prRef.push(f)}));
  r.prepaidRefund=sum(prRef,f=>f.amount);
  r.prepaidNet=r.rechargeIn+r.packageIn-r.prepaidRefund;
  const nonBal=p=>p.method!=='balance';
  r.cashIn=sum(created,o=>sum(o.payments.filter(nonBal),p=>p.amount))+sum(recs.filter(x=>inR(x.time)),x=>sum(x.payments,p=>p.amount));
  r.cashOut=sum(refundEv.filter(f=>f.method!=='balance'),f=>f.amount)+r.prepaidRefund;
  r.expense=sum(all('expenses').filter(e=>inR(e.time)),e=>e.amount);
  r.netCash=r.cashIn-r.cashOut-r.expense;
  const valid=created.filter(o=>o.status!=='revoked');
  r.customerCount=new Set(valid.map(o=>o.customerId||('g'+o.id))).size;
  r.orderCount=valid.length;r.paidOrderCount=valid.filter(o=>o.payable>0).length;r.redeemOrderCount=valid.filter(o=>o.payable===0&&o.lines.some(l=>l.cardId)).length;
  r.avgTicket=AVG_TICKET_MODE==='all'?(r.orderCount?Math.round(r.received/r.orderCount):0):(r.paidOrderCount?Math.round(r.received/r.paidOrderCount):0);
  r.newMembers=all('customers').filter(c=>c.memberSince&&inR(c.memberSince)).length;
  const cs=all('customers');r.balPrincipal=sum(cs,c=>c.principal||0);r.balGift=sum(cs,c=>c.gift||0);
  r.cardRemainValue=sum(all('countCards').filter(c=>c.status==='active'),c=>c.price-c.consumedValue);
  r.cardRemainCount=sum(all('countCards').filter(c=>c.status==='active'),c=>c.remainingPaid+c.remainingGift);
  const svc={};valid.forEach(o=>o.lines.forEach(l=>{const k=l.serviceId;svc[k]=svc[k]||{name:l.name,qty:0,amount:0,cardQty:0};svc[k].qty+=l.qty;if(l.cardId)svc[k].cardQty+=l.qty;else svc[k].amount+=l.lineFinal}));
  r.services=Object.values(svc).sort((a,b)=>b.qty-a.qty);
  const st={};const sOf=id=>{const k=id||'_';if(!st[k]){const s=D.staff[id];st[k]={id:k,name:s?s.name:'未指定员工',orders:0,perf:0,items:0,commission:0}}return st[k]};
  valid.forEach(o=>{const x=sOf(o.staffId);x.orders++;x.perf+=o.payable-o.refunded;x.items+=sum(o.lines,l=>l.qty)});
  led.filter(l=>l.type==='redeem'||l.type==='revoke_redeem').forEach(l=>{sOf(l.staffId).perf+=l.consumeValue});
  Object.values(st).forEach(x=>{const s=D.staff[x.id];if(!s)return;x.commission=s.commType==='fixed'?(s.commValue||0)*x.items:Math.round(x.perf*(s.commValue||0)/10000)});
  r.staff=Object.values(st).sort((a,b)=>b.perf-a.perf);
  return r;
}
