/* ================= 启动 ================= */
window.addEventListener('error',e=>{console.error('页面错误',e.message)});
window.addEventListener('unhandledrejection',e=>{console.error('未处理',e.reason);});
async function boot(){
  await openDB();
  try{await loadAll()}catch(e){DB.mode='memory';DB.error=e.message;CACHED.forEach(s=>D[s]={})}
  if(!D.settings.main){await loadDemoWithProgress('第一次打开：正在生成演示数据')}
  if(DB.mode==='idb'&&navigator.storage&&navigator.storage.persist){try{await navigator.storage.persist()}catch(e){}}
  UI.tab=S().mode==='personal'?'pdesign':'home';
  await loadDraft();
  render();
  window.__ready=true;
}
boot().catch(e=>{console.error(e);document.getElementById('app').innerHTML='<div class="modehero"><h1>启动失败</h1><p>'+esc(e.message)+'</p><p class="muted">请刷新页面重试，或用 Chrome / Edge 浏览器打开。</p></div>'});
