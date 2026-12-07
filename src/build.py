import pathlib,re
d=pathlib.Path(__file__).parent
css=(d/'style.css').read_text()
js='\n'.join((d/f).read_text() for f in sorted(p.name for p in d.glob('*.js')))
html=f'''<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#D04A7A">
<link rel="icon" href="data:,">
<title>AI 美业经营助手</title>
<style>{css}</style></head>
<body><div id="app"><div class="modehero"><h1>AI 美业经营助手</h1><p class="muted">正在加载…</p></div></div><div id="printArea"></div>
<script>
{js}
</script></body></html>'''
ver=re.search(r"APP_VERSION='([\d.]+)'",js).group(1)
import sys
paths=sys.argv[1:]
if not paths: paths=[str(d.parent/'meiye.html'),str(d.parent/f'meiye_v{ver}.html')]
for name in paths:
    out=pathlib.Path(name)
    out.write_text(html)
    print(out, len(html))
