/* ================= 经营账本 ================= */
/* 账本区间：日报 / 周报 / 月报 / 年报 / 自定义；UI.ledgerOff = 0 本期，-1 上一期… */
function periodRange(kind,off){const t0=dayStart(now());const d=new Date(t0);off=off||0;
  if(kind==='today'){const f=new Date(d.getFullYear(),d.getMonth(),d.getDate()+off).getTime();return [f,new Date(d.getFullYear(),d.getMonth(),d.getDate()+off+1).getTime(),off===0?'今天':off===-1?'昨天':dstr(f)]}
  if(kind==='week'){const wd=(d.getDay()+6)%7;const f=new Date(d.getFullYear(),d.getMonth(),d.getDate()-wd+7*off).getTime();return [f,new Date(d.getFullYear(),d.getMonth(),d.getDate()-wd+7*off+7).getTime(),off===0?'本周':off===-1?'上周':dstr(f)+' 起一周']}
  if(kind==='month'){const f=new Date(d.getFullYear(),d.getMonth()+off,1);return [f.getTime(),new Date(d.getFullYear(),d.getMonth()+off+1,1).getTime(),off===0?'本月':(f.getFullYear()+'年'+(f.getMonth()+1)+'月')]}
  if(kind==='year'){const y=d.getFullYear()+off;return [new Date(y,0,1).getTime(),new Date(y+1,0,1).getTime(),off===0?'今年':y+'年']}
  const f=parseDate(UI.ledgerFrom)||t0,tt=(parseDate(UI.ledgerTo)||t0)+86400000;return [f,tt,'自定义']}
/* 开门前看演示：今天/本周/本月/今年刚开始（还没有一单）时，改看上一期供参考 */
function ledgerRefShift(kind){if(kind==='custom'||(UI.ledgerOff||0)!==0||!demoUseYesterdayRef())return 0;const [f]=periodRange(kind,0);return f===dayStart(now())?-1:0}
function ledgerRange(){let off=UI.ledgerRange==='custom'?0:(UI.ledgerOff||0);off+=ledgerRefShift(UI.ledgerRange);return periodRange(UI.ledgerRange,off)}
/* 走势图分桶：今天 → 最近 7 天；本周/本月 → 每天；今年 → 每月；自定义 62 天内按天，否则按月（不再有「每小时」图） */
function chartBuckets(kind,f,t){const b=[];
  if(kind==='today'){for(let i=6;i>=0;i--){const d=new Date(f);const a=new Date(d.getFullYear(),d.getMonth(),d.getDate()-i).getTime(),z=new Date(d.getFullYear(),d.getMonth(),d.getDate()-i+1).getTime();b.push([a,z,i===0?'当天':'日一二三四五六'[new Date(a).getDay()],true])}return b}
  if(kind==='year'||(kind==='custom'&&t-f>62*86400000)){let d=new Date(f);d=new Date(d.getFullYear(),d.getMonth(),1);while(d.getTime()<t){const n=new Date(d.getFullYear(),d.getMonth()+1,1);b.push([Math.max(f,d.getTime()),Math.min(t,n.getTime()),(d.getMonth()+1)+'月',true]);d=n}return b}
  let i=0;for(let x=f;x<t;i++){const d=new Date(x);const n=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1).getTime();const wk='日一二三四五六'[d.getDay()];b.push([x,Math.min(n,t),kind==='week'?wk:String(d.getDate()),kind==='week'||d.getDate()===1||d.getDate()%5===0]);x=n}return b}
const METRICS=[['received','营业额',true],['orderCount','订单数',false]];
/* 刻度取整：1、2、2.5、5 × 10 的整数次方 */
function niceTicks(max,n){if(max<=0)return [0,1];const raw=max/(n||3);const p=Math.pow(10,Math.floor(Math.log10(raw)));const st=[1,2,2.5,5,10].map(k=>k*p).find(k=>k>=raw)||10*p;const top=Math.ceil(max/st)*st;const r=[];for(let v=0;v<=top+1e-9;v+=st)r.push(Math.round(v*100)/100);return r}
function fmtTick(v,isMoney){if(!isMoney)return String(v);return v>=10000?(v/10000)+'万':v.toLocaleString('en-US')}
function chartHtml(kind,f,t){const mk=UI.ledgerMetric==='orderCount'?'orderCount':'received';const M=METRICS.find(m=>m[0]===mk);const bs=chartBuckets(kind,f,t);
  const vals=bs.map(x=>stats(x[0],x[1])[mk]);const tot=vals.reduce((a,b)=>a+b,0);const fmt=v=>M[2]?money(v):v+' 单';
  const dv=vals.map(v=>M[2]?Math.max(0,v)/100:Math.max(0,v));const ticks=niceTicks(Math.max(...dv,0),3);const top=ticks[ticks.length-1]||1;
  const W=360,H=190,L=52,R=8,B=28,T=10,fs=14,plotW=W-L-R,plotH=H-B-T,bw=plotW/bs.length;const now0=now();
  let svg='<svg class="chart illus" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+M[1]+'走势图">';
  ticks.forEach(v=>{const y=(H-B-plotH*v/top).toFixed(1);svg+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y+'" y2="'+y+'" stroke="#EDEFF2"/><text class="ytick" x="'+(L-6)+'" y="'+(+y+4)+'" font-size="'+fs+'" fill="#8A909C" text-anchor="end">'+fmtTick(v,M[2])+'</text>'});
  bs.forEach((x,i)=>{const v=dv[i];const h=v>0?Math.max(1.5,plotH*v/top):0;const xx=L+i*bw+bw*0.2;const cur=now0>=x[0]&&now0<x[1];
    svg+='<rect x="'+xx.toFixed(1)+'" y="'+(H-B-h).toFixed(1)+'" width="'+(bw*0.6).toFixed(1)+'" height="'+h.toFixed(1)+'" rx="2" fill="'+(cur?'var(--p)':'var(--chart)')+'"><title>'+esc(x[2]+'：'+fmt(vals[i]))+'</title></rect>';
    if(x[3])svg+='<text class="xtick" x="'+(L+i*bw+bw/2).toFixed(1)+'" y="'+(H-8)+'" font-size="'+fs+'" fill="#5F6675" text-anchor="middle">'+esc(kind==='year'?String(parseInt(x[2],10)):x[2])+'</text>'});
  svg+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+(H-B)+'" y2="'+(H-B)+'" stroke="#D5D9E0"/></svg>';
  if(tot===0)svg='<div class="empty" style="padding:36px 0">这段时间还没有数据</div>';
  const span={today:'最近 7 天',week:'本周每天',month:'本月每天',year:'今年每月',custom:'所选时间'}[kind];
  return '<div class="card"><h3>'+M[1]+'走势<span class="seg sm" style="margin-left:auto">'+METRICS.map(m=>'<button class="'+(m[0]===mk?'on':'')+'" data-act="ledMetric" data-v="'+m[0]+'">'+m[1]+'</button>').join('')+'</span></h3>'+svg+
    '<div class="small muted" style="margin-top:4px">'+span+'合计 <b data-stat="chart.sum">'+fmt(tot)+'</b>　深色是当前这一天（月）</div></div>'}
function sv(k,v,cls){return '<span class="money '+(cls||'')+'" data-stat="'+k+'">'+money(v)+'</span>'}
function qmark(k){return '<button class="qm" data-act="tip" data-k="'+k+'" aria-label="说明">?</button>'}
function donutHtml(r){const parts=[['wechat','微信','#22B573'],['balP','会员余额','#E3A83B'],['cash','现金','#4C7DF0'],['alipay','支付宝','#1AA1E6']].map(x=>[x[1],Math.max(0,x[0]==='balP'?r.balP:r.byMethod[x[0]]),x[2],x[0]]);
  const tot=sum(parts,x=>x[1]);const C=2*Math.PI*36;let acc=0;
  let svg='<svg viewBox="0 0 100 100" class="donut illus"><circle cx="50" cy="50" r="36" fill="none" stroke="#EDEFF2" stroke-width="14"/>';
  if(tot>0)parts.forEach(x=>{if(!x[1])return;const len=C*x[1]/tot;svg+='<circle cx="50" cy="50" r="36" fill="none" stroke="'+x[2]+'" stroke-width="14" stroke-dasharray="'+len.toFixed(2)+' '+(C-len).toFixed(2)+'" stroke-dashoffset="'+(-acc).toFixed(2)+'" transform="rotate(-90 50 50)"/>';acc+=len});
  svg+='</svg>';
  const key={wechat:'m.wechat',balP:'m.balP',cash:'m.cash',alipay:'m.alipay'};
  return '<div class="donutwrap">'+svg+'<div class="legend">'+parts.map(x=>'<div class="lg"><i style="background:'+x[2]+'"></i><span class="grow">'+x[0]+'</span>'+sv(key[x[3]],x[3]==='balP'?r.balP:r.byMethod[x[3]])+'<span class="pct">'+(tot>0?Math.round(x[1]*100/tot)+'%':'')+'</span></div>').join('')+'</div></div>'}
function foldCard(k,title,numHtml,body,extra){return '<details class="card fold" data-fold="'+k+'"'+((UI.folds||{})[k]?' open':'')+'><summary><span class="ft">'+title+'</span>'+numHtml+'<span class="chev">'+ic('chev')+'</span></summary><div class="fb">'+body+'</div>'+(extra||'')+'</details>'}
function cmpText(kind,f,t,cur){/* 本期还没过完：和上一期「同样时长」比 */
  let [pf,pt]=kind==='custom'?[f-(t-f),f]:periodRange(kind,(UI.ledgerOff||0)+ledgerRefShift(kind)-1);const nw=now();const running=nw>=f&&nw<t;
  if(running)pt=Math.min(pt,pf+(nw-f));
  const name={today:running?'昨天同时段':'前一天',week:running?'上周同期':'上一周',month:running?'上月同期':'上一个月',year:running?'去年同期':'上一年',custom:'前一段'}[kind];
  const first=Math.min(Infinity,...all('orders').map(o=>o.time));
  if(!isFinite(first))return {html:'<span id="ledCmp">还没有订单</span>'};
  if(first>pf+86400000)return {html:'<span id="ledCmp">'+name+'没有数据，不做对比</span>'};
  const pr=stats(pf,pt);const d=cur-pr.received;
  return {html:'<span id="ledCmp">比'+name+(d>=0?'多 ':'少 ')+money(Math.abs(d))+(pr.received>0?'（'+(d>=0?'+':'−')+Math.abs(Math.round(d*1000/pr.received)/10)+'%）':'')+' · '+name+' '+money(pr.received)+'</span>',prev:pr}}
VIEWS.ledger=()=>{let [f,t,label]=ledgerRange();const r=stats(f,t);const kind=UI.ledgerRange;const shift=ledgerRefShift(kind);
  const RN={today:'今天',week:'本周',month:'本月',year:'今年',custom:'自定义'};
  let h='<div class="seg full">'+Object.keys(RN).map(k=>'<button class="'+(kind===k?'on':'')+'" data-act="ledRange" data-v="'+k+'">'+RN[k]+'</button>').join('')+'</div>';
  if(kind!=='custom'){const off=UI.ledgerOff||0;h+='<div class="pnav"><button class="btn sm ghost" data-act="ledPrev" aria-label="上一期">‹ 上一期</button><span class="lbl" id="ledLbl">'+esc(shift?label+'（参考）':label)+'</span><button class="btn sm ghost" data-act="ledNext" aria-label="下一期" '+(off>=0?'disabled':'')+'>下一期 ›</button></div>'}
  if(kind==='custom')h+='<div class="card"><div class="grid2">'+fld('开始日期','<input type="date" class="inp" id="ledF" value="'+esc(UI.ledgerFrom||dstr(now()))+'">')+fld('结束日期','<input type="date" class="inp" id="ledT" value="'+esc(UI.ledgerTo||dstr(now()))+'">')+'</div><button class="btn sec block" data-act="ledQuery">查询</button></div>';
  if(shift)h+='<div class="banner info" data-demo-ref="yesterday"><div class="grow">还没开门，'+RN[kind]+'还没有数据，下面是'+esc(label)+'的数据供参考。</div></div>';
  const nm=(kind==='today'&&!shift&&!(UI.ledgerOff))?'今日营业额':esc(label)+'营业额';
  const cmp=cmpText(kind,f,t,r.received);
  h+='<div class="cols"><div>';
  h+='<div class="card hero"><div class="hl">'+nm+qmark('revenue')+'<span class="small muted" style="margin-left:auto">'+dstr(f)+(t-f>86400000?' 至 '+dstr(t-1):'')+'</span></div><div class="hv">'+sv('received',r.received)+'</div><div class="hc small">'+cmp.html+'</div></div>';
  h+='<div class="minis"><div class="mini"><div class="l">订单'+qmark('orders')+'</div><div class="v"><span data-stat="orderCount">'+r.orderCount+'</span> 单</div><div class="s" data-stat="redeemOrders">含 '+r.redeemOrderCount+' 单次卡核销</div></div>'+
    '<div class="mini"><div class="l">到店人数</div><div class="v"><span data-stat="customerCount">'+r.customerCount+'</span> 人</div><div class="s">'+(cmp.prev?'上期 '+cmp.prev.customerCount+' 人':'&nbsp;')+'</div></div>'+
    '<div class="mini"><div class="l">客单价'+qmark('avg')+'</div><div class="v money" data-stat="avgTicket">'+money(r.avgTicket)+'</div><div class="s">'+(AVG_TICKET_MODE==='all'?'按全部 '+r.orderCount+' 单算':'按付了钱的 '+r.paidOrderCount+' 单算')+'</div></div>'+
    '<div class="mini"><div class="l">新增会员</div><div class="v"><span data-stat="newMembers">'+r.newMembers+'</span> 人</div><div class="s">'+(cmp.prev?'上期 '+cmp.prev.newMembers+' 人':'&nbsp;')+'</div></div></div>';
  h+=chartHtml(kind,f,t);
  h+='<div class="card"><h3>付款方式'+qmark('pay')+'</h3>'+donutHtml(r)+(r.salesRefund?'<div class="kv small"><span>退款/撤销（已从上面扣除）</span>'+sv('salesRefund',r.salesRefund,'neg')+'</div>':'<span class="hidden">'+sv('salesRefund',r.salesRefund)+'</span>')+'</div>';
  h+='</div><div>';
  const top5=r.services.slice(0,5);const maxQ=Math.max(1,...top5.map(s=>s.qty));
  h+='<div class="card"><h3>项目排行'+(r.services.length>5?'<button class="more" data-act="svcAll">全部 '+r.services.length+' 项 ›</button>':'')+'</h3>'+(top5.length?'<div class="rank">'+top5.map((s,i)=>'<div class="rk"><span class="no">'+(i+1)+'</span><span class="nm">'+esc(s.name)+'</span><span class="bar"><i style="width:'+Math.round(s.qty*100/maxQ)+'%"></i></span><span class="q">'+s.qty+' 次</span><span class="money a">'+money(s.amount)+'</span></div>').join('')+'</div><p class="small muted" style="margin:8px 0 0">按次数排；金额不含次卡核销。</p>':'<div class="empty">这段时间还没有项目</div>')+'</div>';
  if(staffOn()){const tp=sum(r.staff,s=>s.perf);
    h+=foldCard('staff','员工业绩'+qmark('staff'),'<span class="fn money">'+money(tp)+'</span>',r.staff.length?'<div class="scrollx"><table class="tb"><tr><th>员工</th><th class="n">单数</th><th class="n">业绩</th><th class="n">提成</th></tr>'+r.staff.map(s=>'<tr><td>'+esc(s.name)+'</td><td class="n">'+s.orders+'</td><td class="n">'+money(s.perf)+'</td><td class="n">'+yuanF(s.commission).replace(/^/,'¥')+'</td></tr>').join('')+'</table></div>':'<div class="empty">暂无</div>')}
  h+=foldCard('card','会员与卡'+qmark('card'),'<span class="fn">'+sv('prepaidNet',r.prepaidNet)+'</span>',
    '<div class="kv"><span>充值（本金）</span>'+sv('rechargeIn',r.rechargeIn)+'</div><div class="kv"><span>充值赠送（送的，不是收入）</span>'+sv('rechargeGift',r.rechargeGift)+'</div><div class="kv"><span>卖次卡</span>'+sv('packageIn',r.packageIn)+'</div><div class="kv"><span>退卡/退充值</span>'+sv('prepaidRefund',r.prepaidRefund,'neg')+'</div>'+
    '<div class="kv"><span>用掉的赠送金</span>'+sv('giftPaid',r.giftPaid)+'</div><div class="kv"><span>次卡核销（折算）</span>'+sv('cardConsume',r.cardConsume)+'</div>'+
    '<div class="kv total"><span>现在会员余额合计</span><span class="money">'+money(r.balPrincipal+r.balGift)+'</span></div><div class="kv small"><span>　其中本金 / 赠送</span><span>'+sv('balPrincipal',r.balPrincipal)+' / '+sv('balGift',r.balGift)+'</span></div><div class="kv small"><span>　次卡剩余</span><span><span data-stat="cardRemainCount">'+r.cardRemainCount+' 次</span> · 价值 '+sv('cardRemainValue',r.cardRemainValue)+'</span></div>');
  h+=foldCard('cash','实际到手'+qmark('cash'),'<span class="fn">'+sv('netCash',r.netCash)+'</span>',
    '<div class="kv"><span>收到的钱（现金、微信、支付宝，含充值卖卡）</span>'+sv('cashIn',r.cashIn)+'</div><div class="kv"><span>退给顾客</span>'+sv('cashOut',r.cashOut,'neg')+'</div><div class="kv"><span>支出</span>'+sv('expense',r.expense,'neg')+'</div><div class="kv total"><span>实际到手</span><span class="money">'+money(r.netCash)+'</span></div>'+
    '<button class="btn sm sec" data-act="addExpense" style="margin-top:8px">＋ 记支出</button>'+expenseList(f,t));
  h+='<div class="card"><h3>导出表格</h3><div class="btns"><button class="btn sec" data-act="exportSummary">汇总表</button><button class="btn sec" data-act="exportOrders">订单表</button><button class="btn sec" data-act="exportLedger">流水表</button></div></div>';
  h+='</div></div>';
  return {title:'账本',html:h};
};
const TIPS={
  revenue:()=>'<p><b>营业额</b> = 现金 + 微信 + 支付宝 + 会员用余额付的<b>本金</b>，已减去退款和撤销。</p><p>不算在内：</p><ul><li>赠送金（是送的，不是收的钱）</li><li>次卡核销（卖卡时已经收过钱）</li><li>充值、卖次卡（是预收，顾客以后消费时才算）</li></ul><p>首页「今日营业额」和账本「今天」是同一个数。</p>',
  orders:r=>'<p>订单数 = 这段时间开的单（不含撤销的单），<b>包含次卡核销的 0 元单</b>。</p><p>本期 '+r.orderCount+' 单，其中次卡核销 '+r.redeemOrderCount+' 单。</p>',
  avg:r=>AVG_TICKET_MODE==='all'?'<p><b>客单价 = 营业额 ÷ 全部订单数</b></p><p>本期：'+money(r.received)+' ÷ '+r.orderCount+' 单 = <b>'+money(r.avgTicket)+'</b></p><p>全部订单含次卡核销单，不含撤销单。</p>':'<p><b>客单价 = 营业额 ÷ 付了钱的订单数</b></p><p>本期：'+money(r.received)+' ÷ '+r.paidOrderCount+' 单 = <b>'+money(r.avgTicket)+'</b></p><p>次卡核销的 0 元单、撤销的单不算在内（本期另有 '+r.redeemOrderCount+' 单次卡核销）。</p>',
  pay:()=>'<p>营业额按付款方式分开：现金、微信、支付宝、会员余额（只算本金）。四项加起来就是营业额，已减退款。</p>',
  staff:()=>'<p><b>员工业绩按打折后的服务价格算，退款会减掉；会员卡、赠送金、次卡付的也算，所以会比营业额多。</b></p><p><b>提成</b>按「我的 → 员工提成」里设的比例或每项固定金额算，显示到分。</p>',
  card:()=>'<p>右边的数是这段时间<b>充值和卖次卡净收的钱</b>（已减退卡）。这些钱是预收，不算营业额；顾客用余额或次卡消费时才算。</p><p>赠送金、次卡核销也列在这里，它们都不算营业额。</p>',
  cash:()=>'<p><b>实际到手</b> = 收到的钱（现金、微信、支付宝，包括充值和卖次卡）− 退给顾客的钱 − 支出。</p><p>会员用余额付款不产生新的到手钱（充值时已经收过）。</p>'
};
ACT.tip=(el,e)=>{if(e){e.preventDefault();e.stopPropagation()}const [f,t]=UI.tab==='ledger'&&curView().name==='ledger'?ledgerRange():todayRange();const r=stats(f,t);const fn=TIPS[el.dataset.k];if(!fn)return;openSheet({title:'说明',body:'<div class="tipbody">'+fn(r)+'</div>',foot:'<button class="btn" data-act="closeSheet">知道了</button>'})};
ACT.svcAll=()=>{const [f,t]=ledgerRange();const r=stats(f,t);openSheet({title:'项目销售（全部）',body:'<div class="scrollx"><table class="tb"><tr><th>项目</th><th class="n">次数</th><th class="n">其中次卡</th><th class="n">金额</th></tr>'+r.services.map(s=>'<tr><td>'+esc(s.name)+'</td><td class="n">'+s.qty+'</td><td class="n">'+s.cardQty+'</td><td class="n">'+money(s.amount)+'</td></tr>').join('')+'</table></div><p class="small muted">金额为会员价/折扣后的项目金额（未分摊手动优惠），不含撤销单和次卡核销。</p>'})};
function expenseList(f,t){const all_=all('expenses').filter(e=>e.time>=f&&e.time<t).sort((a,b)=>b.time-a.time);if(!all_.length)return '';const es=all_.slice(0,20);return (all_.length>20?'<p class="small muted">共 '+all_.length+' 笔支出，下面只列最近 20 笔；完整明细请导出汇总表。</p>':'')+'<div class="list" style="margin-top:8px">'+es.map(e=>'<div class="item"><div class="grow"><div class="t">'+esc(e.category)+'</div><div class="d">'+tstr(e.time)+' '+esc(e.note||'')+'</div></div><div class="r money neg\">'+negMoney(e.amount)+'</div><button class="btn sm ghost" data-act="delExpense" data-id="'+e.id+'">删除</button></div>').join('')+'</div>'}
ACT.ledRange=el=>{UI.ledgerRange=el.dataset.v;UI.ledgerOff=0;render()};
ACT.ledPrev=()=>{UI.ledgerOff=(UI.ledgerOff||0)-1;render()};ACT.ledNext=()=>{UI.ledgerOff=Math.min(0,(UI.ledgerOff||0)+1);render()};
ACT.ledMetric=el=>{UI.ledgerMetric=el.dataset.v;render()};
ACT.ledQuery=()=>{UI.ledgerFrom=val('ledF');UI.ledgerTo=val('ledT');if(parseDate(UI.ledgerTo)<parseDate(UI.ledgerFrom))throw new Error('结束日期不能早于开始日期');render()};
ACT.addExpense=()=>openSheet({title:'记一笔支出',body:fld('金额（元）*',moneyInp('exA',''))+fld('类别',sel('exC',[['房租水电','房租水电'],['进货耗材','进货耗材'],['工资','工资'],['其他','其他']],'进货耗材'))+fld('日期','<input type="date" class="inp" id="exD" value="'+dstr(now())+'">')+fld('备注',inp('exN','','placeholder="选填"')),foot:'<button class="btn ghost" data-act="closeSheet">取消</button><button class="btn" data-act="saveExpense">保存</button>'});
ACT.saveExpense=async el=>{const a=readMoney('exA');if(!a)throw new Error('请输入金额');const d=parseDate(val('exD'))||dayStart(now());const t=d===dayStart(now())?now():d+12*3600000;
  await commit({put:{expenses:[{id:uid(),time:t,date:dstr(t),amount:a,category:val('exC'),note:val('exN')}]}});closeSheet(el.closest('.mask'));toast('已记录支出');render()};
ACT.delExpense=async el=>{if(!await confirmBox({text:'删除这笔支出记录？',danger:true,ok:'删除'}))return;await commit({del:{expenses:[el.dataset.id]}});render()};
ACT.exportSummary=()=>{const [f,t,label]=ledgerRange();const r=stats(f,t);
  const rows=[['项目','金额（元）'],['统计区间',dstr(f)+' 至 '+dstr(t-1)],['营业额',yuanF(r.received)],['现金',yuanF(r.byMethod.cash)],['微信',yuanF(r.byMethod.wechat)],['支付宝',yuanF(r.byMethod.alipay)],['会员余额（本金）',yuanF(r.balP)],['赠送金抵扣（不算营业额）',yuanF(r.giftPaid)],['订单退款',yuanF(r.salesRefund)],['次卡消耗',yuanF(r.cardConsume)],['储值充值本金',yuanF(r.rechargeIn)],['赠送金额',yuanF(r.rechargeGift)],['次卡售卖',yuanF(r.packageIn)],['预收退款',yuanF(r.prepaidRefund)],['预收净额',yuanF(r.prepaidNet)],['收到的钱',yuanF(r.cashIn)],['退给顾客',yuanF(r.cashOut)],['支出',yuanF(r.expense)],['实际到手',yuanF(r.netCash)],['到店人数',r.customerCount],['订单数',r.orderCount],['其中次卡核销单',r.redeemOrderCount],['客单价',yuanF(r.avgTicket)],['新增会员',r.newMembers],['剩余储值本金',yuanF(r.balPrincipal)],['剩余赠送金',yuanF(r.balGift)],['次卡未消耗金额',yuanF(r.cardRemainValue)]];
  rows.push([]);rows.push(['项目销售','次数','其中次卡','金额']);r.services.forEach(s=>rows.push([s.name,s.qty,s.cardQty,yuanF(s.amount)]));
  rows.push([]);rows.push(['员工','单数','业绩','提成']);r.staff.forEach(s=>rows.push([s.name,s.orders,yuanF(s.perf),yuanF(s.commission)]));
  download('经营汇总_'+dstr(f)+'.csv',csv(rows),'text/csv')};
ACT.exportOrders=()=>{const [f,t]=ledgerRange();exportOrdersCsv(all('orders').filter(o=>o.time>=f&&o.time<t),'订单明细_'+dstr(f)+'.csv')};
function exportOrdersCsv(os,name){const rows=[['单号','时间','顾客','项目','原价合计','会员优惠','次卡抵扣','手动优惠','应收','收款方式','退款','状态','员工','备注']];
  os.sort((a,b)=>a.time-b.time).forEach(o=>rows.push([o.no,tstr(o.time),o.customerName,o.lines.map(l=>l.name+'×'+l.qty+(l.cardId?'(次卡)':'')).join(' '),yuanF(o.originalTotal),yuanF(o.memberDiscount),yuanF(o.cardDeduct),yuanF(o.manual),yuanF(o.payable),o.payments.map(p=>payName(p.method)+yuanF(p.amount)).join(' '),yuanF(o.refunded),{normal:'正常',partial:'部分退款',refunded:'已退款',revoked:'已撤销'}[o.status],D.staff[o.staffId]?D.staff[o.staffId].name:'',o.note]));
  download(name,csv(rows),'text/csv')}
ACT.exportLedger=()=>{const [f,t]=ledgerRange();const rows=[['时间','客户','类型','本金变动','赠送变动','次数变动','变动后本金','变动后赠送','变动后次数','次卡消耗','实退','单号','说明']];
  all('ledger').filter(l=>l.time>=f&&l.time<t).sort((a,b)=>a.time-b.time).forEach(l=>rows.push([tstr(l.time),custName(l.customerId),LTYPE[l.type]||l.type,yuanF(l.principalDelta),yuanF(l.giftDelta),l.countDelta,l.principalAfter!=null?yuanF(l.principalAfter):'',l.giftAfter!=null?yuanF(l.giftAfter):'',l.countAfter!=null?l.countAfter:'',yuanF(l.consumeValue),yuanF(l.cashRefund),l.refNo||'',l.note]));
  download('流水_'+dstr(f)+'.csv',csv(rows),'text/csv')};

/* 折叠块记住开合（记支出后不会自己收起来） */
document.addEventListener('toggle',e=>{const d=e.target;if(d&&d.dataset&&d.dataset.fold){UI.folds=UI.folds||{};UI.folds[d.dataset.fold]=d.open}},true);
