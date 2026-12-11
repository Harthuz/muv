import json,sys
D='/home/claude/acervo/'
css=open(D+'core.css',encoding='utf-8').read();core=open(D+'core.js',encoding='utf-8').read();shell=open(D+'shell.js',encoding='utf-8').read()
def page(title,theme_l,theme_d,app,seed,extra=''):
    js=core+'\n'+shell+'\n'+app
    assert '</script' not in js.lower()
    return f'''<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content">
<meta name="theme-color" content="{theme_l}" media="(prefers-color-scheme: light)"><meta name="theme-color" content="{theme_d}" media="(prefers-color-scheme: dark)">
<title>{title}</title><style>{css}{extra}</style></head><body>
<script id="seed" type="application/json">{json.dumps(seed,ensure_ascii=False).replace("</","<\\/")}</script>
<script>{js}</script></body></html>'''
src=open('/home/claude/app/index.html',encoding='utf-8').read();a=src.find('>',src.find('id="seed"'))+1;b=src.find('</script>',a)
books=json.loads(src[a:b])
movies=json.load(open('/home/claude/muvdata/backup-filmes-notion-e-agenda.json',encoding='utf-8'))['movies']
for m in movies:m.setdefault('posts',[]);m['added']='2026-12-08T17:40:00.000Z'
open(D+'out/libra.html','w',encoding='utf-8').write(page('Libra · Leituras','#f3f1ec','#141518',open(D+'libra.js',encoding='utf-8').read(),books))
muv=open(D+'muv.js',encoding='utf-8').read()
open(D+'out/muv.html','w',encoding='utf-8').write(page('Muv · Filmes e séries','#f3f2ee','#15161a',muv,movies,':root{--bg:#f3f2ee;--accent:#353b47}@media (prefers-color-scheme:dark){:root{--bg:#15161a;--accent:#cfd3db}}'))
print('ok',len(books),len(movies))
