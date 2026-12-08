import pathlib,re,json,base64,sys
d=pathlib.Path(__file__).parent
css=(d/'style.css').read_text()
js='\n'.join((d/f).read_text() for f in sorted(p.name for p in d.glob('*.js')))
# 品牌：只在 src/brand/brand.json + 图标文件里改（换方案只改这一处）
brand=json.loads((d/'brand'/'brand.json').read_text())
svg=(d/'brand'/brand['logo']).read_text()
svg64='data:image/svg+xml;base64,'+base64.b64encode(svg.encode()).decode()
png=d/'brand'/'logo_180.png'
apple=f'<link rel="apple-touch-icon" href="data:image/png;base64,{base64.b64encode(png.read_bytes()).decode()}">' if png.exists() else ''
name=brand['name']
brandjs="const BRAND="+json.dumps({'name':name,'logo':svg64},ensure_ascii=False)+";\n"
js=js.replace("'use strict';","'use strict';\n"+brandjs,1)
html=f'''<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="{brand['themeColor']}">
<meta name="apple-mobile-web-app-title" content="{name}">
<link rel="icon" type="image/svg+xml" href="{svg64}">
{apple}
<title>{name}</title>
<style>{css}</style></head>
<body><div id="app"><div class="modehero"><h1>{name}</h1><p class="muted">正在加载…</p></div></div><div id="printArea"></div>
<script>
{js}
</script></body></html>'''
ver=re.search(r"APP_VERSION='([\d.]+)'",js).group(1)
paths=sys.argv[1:]
if not paths: paths=[str(d.parent/'meiye.html'),str(d.parent/f'meiye_v{ver}.html')]
for n in paths:
    out=pathlib.Path(n)
    out.write_text(html)
    print(out, len(html))
