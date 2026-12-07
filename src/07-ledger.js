/* ================= 经营账本 ================= */
/* 账本区间：日报 / 周报 / 月报 / 年报 / 自定义；UI.ledgerOff = 0 本期，-1 上一期… */
function periodRange(kind,off){const t0=dayStart(now());const d=new Date(t0);off=off||0;
  if(kind==='today'){const f=new Date(d.getFullYear(),d.getMonth(),d.getDate()+off).getTime();return [f,new Date(d.getFullYear(),d.getMonth(),d.getDate()+off+1).getTime(),off===0?'今天':off===-1?'昨天':dstr(f)]}
  if(kind==='week'){const wd=(d.getDay()+6)%7;const f=new Date(d.getFullYear(),d.getMonth(),d.getDate()-wd+7*off).getTime();return [f,new Date(d.getFullYear(),d.getMonth(),d.getDate()-wd+7*off+7).getTime(),off===0?'本周':off===-1?'上周':dstr(f)+' 起一周']}
  if(kind==='month'){const f=new Date(d.getFullYear(),d.getMonth()+off,1);return [f.getTime(),new Date(d.getFullYear(),d.getMonth()+off+1,1).getTime(),off===0?'本月':(f.getFullYear()+'年'+(f.getMonth()+1)+'月')]}
  if(kind==='year'){const y=d.getFullYear()+off;return [new Date(y,0,1).getTime(),new Date(y+1,0,1).getTime(),off===0?'今年':y+'年']}
  const f=parseDate(UI.ledgerFrom)||t0,tt=(parseDate(UI.ledgerTo)||t0)+86400000;return [f,tt,'自定义']}
function ledgerRange(){let off=UI.ledgerRange==='custom'?0:(UI.ledgerOff||0);if(UI.ledgerRange==='today'&&demoUseYesterdayRef())off=off-1;return periodRange(UI.ledgerRange,off)}
/* 图表分桶：日报按小时、周/月按天、年报按月；自定义 62 天内按天，否则按月 */
function chartBuckets(kind,f,t){const b=[];
  if(kind==='today'){for(let h=8;h<=22;h++){const a=h===8?f:f+h*3600000,z=h===22?t:f+(h+1)*3600000;b.push([a,z,h+'时',h%3===2])}return b}
  if(kind==='year'||(kind==='custom'&&t-f>62*86400000)){let d=new Date(f);d=new Date(d.getFullYear(),d.getMonth(),1);while(d.getTime()<t){const n=new Date(d.getFullYear(),d.getMonth()+1,1);b.push([Math.max(f,d.getTime()),Math.min(t,n.getTime()),(d.getMonth()+1)+'月',true]);d=n}return b}
  let i=0;for(let x=f;x<t;i++){const d=new Date(x);const n=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1).getTime();const wk='日一二三四五六'[d.getDay()];b.push([x,Math.min(n,t),kind==='week'?'周'+wk:(d.getMonth()+1)+'/'+d.getDate(),kind==='week'||d.getDate()===1||d.getDate()%5===0]);x=n}return b}
const METRICS=[['received','实收',true],['serviceTotal','服务总值',true],['prepaidNet','会员预收',true],['orderCount','订单数',false]];
function chartHtml(kind,f,t){const mk=UI.ledgerMetric||'received';const M=METRICS.find(m=>m[0]===mk);const bs=chartBuckets(kind,f,t);
  const vals=bs.map(x=>stats(x[0],x[1])[mk]);const tot=vals.reduce((a,b)=>a+b,0);const max=Math.max(1,...vals);const fmt=v=>M[2]?money(v):v+' 单';
  /* 坐标字号 14（按 360 宽卡片约 296px 绘制，实际显示 ≥11px）；纵轴刻度在绘图区左侧，不被柱子挡住 */
  const W=360,H=200,L=96,R=8,B=32,T=14,fs=14,plotW=W-L-R,bw=plotW/bs.length;
  let svg='<svg class="chart illus" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+M[1]+'走势图">';
  if(tot===0&&!vals.some(v=>v))svg+='<text x="'+W/2+'" y="'+(H/2)+'" font-size="'+fs+'" fill="#aaa" text-anchor="middle">这段时间还没有数据</text>';
  else [0.5,1].forEach(r=>{const y=T+(H-B-T)*(1-r);svg+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y+'" y2="'+y+'" stroke="#eee"/><text class="ytick" x="'+(L-6)+'" y="'+(y+4)+'" font-size="'+fs+'" fill="#666" text-anchor="end">'+esc(M[2]?money(Math.round(max*r)):String(Math.round(max*r)))+'</text>'});
  const mi=vals.indexOf(Math.max(...vals));
  bs.forEach((x,i)=>{const v=vals[i];const h=v>0?Math.max(1.5,(H-B-T)*v/max):0;const xx=L+i*bw+bw*0.18;
    svg+='<rect x="'+xx.toFixed(1)+'" y="'+(H-B-h).toFixed(1)+'" width="'+(bw*0.64).toFixed(1)+'" height="'+h.toFixed(1)+'" rx="2" fill="'+(i===mi&&v>0?'var(--p)':'#e8a5bd')+'"><title>'+esc(x[2]+'：'+fmt(v))+'</title></rect>';
    if(x[3])svg+='<text class="xtick" x="'+(L+i*bw+bw/2).toFixed(1)+'" y="'+(H-8)+'" font-size="'+fs+'" fill="#666" text-anchor="middle">'+esc(kind==='year'?String(parseInt(x[2],10)):x[2])+'</text>'});
  svg+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+(H-B)+'" y2="'+(H-B)+'" stroke="#ccc"/></svg>';
  const nz=vals.filter(v=>v>0).length;
  return '<div class="card"><h3>'+M[1]+'走势</h3><div class="chips" style="margin-bottom:6px">'+METRICS.map(m=>'<button class="chip '+(m[0]===mk?'on':'')+'" data-act="ledMetric" data-v="'+m[0]+'">'+m[1]+'</button>').join('')+'</div>'+svg+
    '<div class="small muted" style="margin-top:6px">图中合计 <b data-stat="chart.sum">'+fmt(tot)+'</b>（'+bs.length+' 格，'+nz+' 格有数）'+(vals[mi]>0?' · 最高：'+esc(bs[mi][2])+' '+fmt(vals[mi]):'')+'</div></div>'}
function sv(k,v,cls){return '<span class="money '+(cls||'')+'" data-stat="'+k+'">'+money(v)+'</span>'}
VIEWS.ledger=()=>{let [f,t,label]=ledgerRange();const r=stats(f,t);
  let h='<div class="tabs">'+[['today','日报'],['week','周报'],['month','月报'],['year','年报'],['custom','自定义']].map(x=>'<button class="'+(UI.ledgerRange===x[0]?'on':'')+'" data-act="ledRange" data-v="'+x[0]+'">'+x[1]+'</button>').join('')+'</div>';
  if(UI.ledgerRange!=='custom'){const off=UI.ledgerOff||0;h+='<div class="pnav"><button class="btn sm ghost" data-act="ledPrev" aria-label="上一期">‹ 上一期</button><span class="lbl" id="ledLbl">'+esc(label)+'</span><button class="btn sm ghost" data-act="ledNext" aria-label="下一期" '+(off>=0?'disabled':'')+'>下一期 ›</button></div>'}
  if(UI.ledgerRange==='custom')h+='<div class="card"><div class="stackf">'+fld('开始日期','<input type="date" class="inp" id="ledF" value="'+esc(UI.ledgerFrom||dstr(now()))+'">')+fld('结束日期','<input type="date" class="inp" id="ledT" value="'+esc(UI.ledgerTo||dstr(now()))+'">')+'</div><button class="btn sec block" data-act="ledQuery">查询</button></div>';
  if(UI.ledgerRange==='today'&&!(UI.ledgerOff||0)&&demoUseYesterdayRef()){h+='<div class="banner info" data-demo-ref="yesterday"><div class="grow">还没开门，下面是昨天的数据供参考。</div></div>';label='昨天（供参考）'}
  h+='<p class="muted small">'+label+'：'+dstr(f)+(t-f>86400000?' 至 '+dstr(t-1):'')+'</p>';
  {/* 和上一期比：本期还没过完时，只和上一期「同样天数」比，避免拿 7 天比 30 天 */
    let [pf,pt]=UI.ledgerRange==='custom'?[f-(t-f),f]:periodRange(UI.ledgerRange,(UI.ledgerOff||0)-1);const nw=now();const running=nw>=f&&nw<t;
    let cur=r.received,lbl='上一期';if(running&&UI.ledgerRange!=='today'){pt=Math.min(pt,pf+(nw-f));cur=r.received;lbl='上一期同期（前 '+Math.max(1,Math.ceil((nw-f)/86400000))+' 天）'}
    const first=Math.min(Infinity,...all('orders').map(o=>o.time));
    if(!isFinite(first)||first>pf+86400000)h+='<p class="small muted" id="ledCmp">'+(isFinite(first)?'上一期没有完整数据，不做对比。':'')+'</p>';
    else{const pr=stats(pf,pt);const d=cur-pr.received;h+='<p class="small muted" id="ledCmp">'+lbl+'实收 '+money(pr.received)+(pr.received>0?'，本期'+(d>=0?'多 ':'少 ')+money(Math.abs(d))+'（'+(d>=0?'+':'−')+Math.abs(Math.round(d*1000/pr.received)/10)+'%）':'')+'</p>'}}
  h+='<div class="cols"><div>';
  h+=chartHtml(UI.ledgerRange,f,t);
  h+='<div class="card"><h3>实收</h3><div class="big" style="color:var(--p)">'+sv('received',r.received)+'</div><div class="muted small">实收 = 顾客为服务实际付的钱：现金 + 微信 + 支付宝 + 会员储值本金，已减退款和撤销。和首页「今日实收」是同一个数。赠送金、次卡都不算实收。</div>'+
    '<div class="kv"><span>　其中 现金</span>'+sv('m.cash',r.byMethod.cash)+'</div><div class="kv"><span>　其中 微信</span>'+sv('m.wechat',r.byMethod.wechat)+'</div><div class="kv"><span>　其中 支付宝</span>'+sv('m.alipay',r.byMethod.alipay)+'</div><div class="kv"><span>　其中 会员余额（本金）</span>'+sv('m.balP',r.balP)+'</div>'+
    '<div class="kv"><span>退款/撤销（已从上面扣除）</span>'+sv('salesRefund',r.salesRefund,'neg')+'</div></div>';
  h+='<div class="card"><h3>不算实收的服务</h3><div class="kv"><span>会员余额（赠送金）抵扣</span>'+sv('giftPaid',r.giftPaid)+'</div><div class="kv"><span>次卡消耗（核销折算）</span>'+sv('cardConsume',r.cardConsume)+'</div><div class="kv total"><span>服务总值</span>'+sv('serviceTotal',r.serviceTotal)+'</div><div class="muted small">服务总值 = 实收 + 赠送金抵扣 + 次卡消耗，表示这段时间一共做了多少钱的服务。赠送金是送的，次卡的钱在卖卡时已记为预收，所以都不算实收。</div></div>';
  h+='<div class="card"><h3>会员预收（不算营业额）</h3><div class="big">'+sv('prepaidNet',r.prepaidNet)+'</div><div class="muted small">充值和买次卡收的钱是“预收”，顾客用余额或次卡消费时才计入服务消费，避免重复计算。</div>'+
    '<div class="kv"><span>储值充值本金</span>'+sv('rechargeIn',r.rechargeIn)+'</div><div class="kv"><span>赠送金额（不是收入）</span>'+sv('rechargeGift',r.rechargeGift)+'</div><div class="kv"><span>次卡售卖</span>'+sv('packageIn',r.packageIn)+'</div><div class="kv"><span>预收退款</span>'+sv('prepaidRefund',r.prepaidRefund,'neg')+'</div></div>';
  h+='<div class="card"><h3>现金流<button class="more" data-act="addExpense">+ 记支出</button></h3><div class="kv"><span>实际收到（现金+微信+支付宝）</span>'+sv('cashIn',r.cashIn)+'</div><div class="kv"><span>退给顾客</span>'+sv('cashOut',r.cashOut,'neg')+'</div><div class="kv"><span>支出</span>'+sv('expense',r.expense,'neg')+'</div><div class="kv total"><span>净现金流</span>'+sv('netCash',r.netCash)+'</div><div class="muted small">会员用余额付款不产生现金流。</div>'+expenseList(f,t)+'</div>';
  h+='</div><div>';
  h+='<div class="card"><h3>客户</h3><div class="stats"><div class="stat"><div class="l">客户数量</div><div class="v" data-stat="customerCount">'+r.customerCount+'</div></div><div class="stat"><div class="l">订单数</div><div class="v" data-stat="orderCount">'+r.orderCount+'</div></div><div class="stat"><div class="l">新增会员</div><div class="v" data-stat="newMembers">'+r.newMembers+'</div></div><div class="stat"><div class="l">客单价</div><div class="v money" data-stat="avgTicket">'+money(r.avgTicket)+'</div><div class="s">实收 ÷ 有收款的单（'+r.paidOrderCount+' 单），不算0元核销单和撤销单</div></div></div></div>';
  h+='<div class="card"><h3>会员资产（当前）</h3><div class="kv"><span>剩余储值本金</span>'+sv('balPrincipal',r.balPrincipal)+'</div><div class="kv"><span>剩余赠送金</span>'+sv('balGift',r.balGift)+'</div><div class="kv"><span>次卡未消耗金额</span>'+sv('cardRemainValue',r.cardRemainValue)+'</div><div class="kv"><span>次卡剩余次数</span><span data-stat="cardRemainCount">'+r.cardRemainCount+' 次</span></div></div>';
  h+='<div class="card"><h3>项目销售</h3>'+(r.services.length?'<div class="scrollx"><table class="tb"><tr><th>项目</th><th class="n">次数</th><th class="n">其中次卡</th><th class="n">金额</th></tr>'+r.services.map(s=>'<tr><td>'+esc(s.name)+'</td><td class="n">'+s.qty+'</td><td class="n">'+s.cardQty+'</td><td class="n">'+money(s.amount)+'</td></tr>').join('')+'</table></div><p class="small muted">金额为会员价/折扣后的项目金额（未分摊手动优惠），不含撤销单。</p>':'<div class="empty">暂无</div>')+'</div>';
  if(staffOn())h+='<div class="card"><h3>员工业绩</h3>'+(r.staff.length?'<div class="scrollx"><table class="tb"><tr><th>员工</th><th class="n">单数</th><th class="n">业绩</th><th class="n">提成</th></tr>'+r.staff.map(s=>'<tr><td>'+esc(s.name)+'</td><td class="n">'+s.orders+'</td><td class="n">'+money(s.perf)+'</td><td class="n">'+money(s.commission)+'</td></tr>').join('')+'</table></div><p class="small muted">业绩 = 订单金额（减退款，含赠送金支付）+ 次卡消耗。</p>':'<div class="empty">暂无</div>')+'</div>';
  h+='<div class="card"><h3>导出（Excel 可打开的 CSV 表格）</h3><div class="btns"><button class="btn sec" data-act="exportSummary">汇总表</button><button class="btn sec" data-act="exportOrders">订单明细</button><button class="btn sec" data-act="exportLedger">余额次数流水</button></div></div>';
  h+='</div></div>';
  return {title:'经营账本',html:h};
};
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
  const rows=[['项目','金额（元）'],['统计区间',dstr(f)+' 至 '+dstr(t-1)],['实收',yuanF(r.received)],['现金',yuanF(r.byMethod.cash)],['微信',yuanF(r.byMethod.wechat)],['支付宝',yuanF(r.byMethod.alipay)],['会员余额（本金）',yuanF(r.balP)],['赠送金抵扣（不算实收）',yuanF(r.giftPaid)],['服务总值',yuanF(r.serviceTotal)],['订单退款',yuanF(r.salesRefund)],['次卡消耗',yuanF(r.cardConsume)],['储值充值本金',yuanF(r.rechargeIn)],['赠送金额',yuanF(r.rechargeGift)],['次卡售卖',yuanF(r.packageIn)],['预收退款',yuanF(r.prepaidRefund)],['预收净额',yuanF(r.prepaidNet)],['实际收到',yuanF(r.cashIn)],['退给顾客',yuanF(r.cashOut)],['支出',yuanF(r.expense)],['净现金流',yuanF(r.netCash)],['客户数量',r.customerCount],['新增会员',r.newMembers],['剩余储值本金',yuanF(r.balPrincipal)],['剩余赠送金',yuanF(r.balGift)],['次卡未消耗金额',yuanF(r.cardRemainValue)]];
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
