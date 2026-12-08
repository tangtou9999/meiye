// 把 src/brand/logo.svg 渲染成 PNG（桌面图标用）：node render_logo.js
const {chromium}=require('playwright-core');const fs=require('fs');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const svg=fs.readFileSync('/workspace/meiye-app/src/brand/logo.svg','utf8');
for(const n of [180,512]){const p=await b.newPage({viewport:{width:n,height:n}});await p.setContent('<html><body style="margin:0;background:transparent"><img src="data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64')+'" width="'+n+'" height="'+n+'"></body></html>');
await p.screenshot({path:'/workspace/meiye-app/src/brand/logo_'+n+'.png',omitBackground:true});await p.close()}
await b.close()})();
