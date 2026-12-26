"""Genera assets/cv-ian-arias.pdf desde data/cv.json.
Uso: pip install playwright && playwright install chromium && python scripts/generar_cv_pdf.py"""
import pathlib,tempfile
import json,html,asyncio,re,os
from playwright.async_api import async_playwright
B=pathlib.Path(__file__).resolve().parents[1].as_posix()+'/'; d=json.load(open(B+'data/cv.json',encoding='utf-8')); e=lambda s:html.escape(re.sub(r' de \d+ horas académicas','',s))
C=d['contacto']; f=d['formacion']; anio=lambda s:s.split(' · ')[0]
def logo(p): return f'<img src="file:///{B.lstrip("/")}{p}">' if p and not p.startswith('http') else '<span class="nl"></span>'
h='''<meta charset="utf-8"><style>@page{size:Letter;margin:15mm 16mm 14mm}*{box-sizing:border-box}body{font:10.5pt/1.42 Inter,Arial,"Liberation Sans",sans-serif;color:#1F2937;margin:0}
h1{font-size:21pt;margin:0;color:#1B2A4A;line-height:1.15}h2{font-size:13pt;color:#1B2A4A;margin:16px 0 7px;border-bottom:2px solid #21A9D8;padding-bottom:3px;break-after:avoid}
h3{font-size:11.2pt;margin:0;color:#1B2A4A}.head{display:flex;gap:16px;align-items:center;border-bottom:3px solid #1B2A4A;padding-bottom:12px}.head img{width:84px;height:84px;border-radius:50%;object-fit:cover}
.t{font-weight:600;color:#B4530F;margin:3px 0}.c{font-size:9.6pt;color:#475569}.c a{color:#14688A;text-decoration:none}p{margin:0 0 7px}
.o{margin:0 0 11px}.oh{display:flex;gap:9px;align-items:center;break-after:avoid;margin-bottom:3px}.oh img{width:44px;height:26px;object-fit:contain}.nl{display:none}
.k{break-inside:avoid;margin:0 0 6px}.kt{font-weight:600;break-after:avoid}.p{color:#475569;font-size:9.6pt}ul{margin:3px 0 0;padding-left:17px}li{margin:1px 0}
.f{break-inside:avoid;margin:0 0 5px}.s{margin:0 0 5px;break-inside:avoid}</style>'''
h+=f'<div class="head"><img src="file:///{B.lstrip("/")}assets/foto.jpg"><div><h1>{e(d["nombre"])}</h1><div class="t">{e(d["titular"])}</div><div class="c">{e(d["ubicacion"])} · <a href="mailto:{C["correo"]}">{C["correo"]}</a><br><a href="{C["linkedin"]}">linkedin.com/in/ian-arias</a> · <a href="{C["github"]}">github.com/ayam-arias</a> · <a href="{C["sitio"]}">ayam-arias.github.io</a></div></div></div>'
h+='<h2>Perfil profesional</h2>'+''.join(f'<p>{e(p)}</p>' for p in d['perfil'])
def exp(t,tt):
    o=f'<h2>{tt}</h2>'
    for x in d['experiencia']:
        if x['tipo']!=t: continue
        o+=f'<div class="o"><div class="oh">{logo(x["logo"])}<h3>{e(x["organizacion"])}</h3></div>'
        for k in x['cargos']: o+=f'<div class="k"><div class="kt">{e(k["cargo"])}</div><div class="p">{e(k["periodo"])}'+(f' · Cliente: {e(x["cliente"]["nombre"])}' if x.get('cliente') else '')+'</div><ul>'+''.join(f'<li>{e(l)}</li>' for l in k['logros'])+'</ul></div>'
        o+='</div>'
    return o
h+=exp('profesional','Experiencia profesional')+exp('docencia','Docencia y relatoría')
F=lambda t,i,a:f'<div class="f"><b>{e(t)}</b><br><span class="p">{e(i)} · {e(a)}</span></div>'
h+='<h2>Formación</h2>'+''.join(F(x['titulo'],x['institucion'],x['detalle'].replace(' · alumno regular 2026','')) for x in f['en_curso'])+''.join(F(x['titulo'],x['institucion'],anio(x['detalle'])) for x in f['titulos'])
h+='<h2>Licencias</h2>'+''.join(F(x['titulo'],x['institucion'],x['detalle']) for x in f['licencias'])
h+='<h2>Diplomados</h2>'+''.join(F(x['titulo'],x['institucion'],x['anio']) for x in f['diplomados'])
h+='<h2>Reconocimientos</h2>'+''.join(f'<div class="f"><b>{e(x["titulo"])}</b><br><span class="p">{e(x["detalle"])}</span></div>' for x in d['reconocimientos'])
h+='<h2>Competencias y software</h2>'+''.join(f'<div class="s"><b>{e(x["area"])}:</b> {e(", ".join(x["items"]))}</div>' for x in d['competencias'])
h+=f'<p class="p" style="margin-top:14px">Certificados verificables en ayam-arias.github.io · Actualizado: {e(d["actualizado"])}</p>'
T=pathlib.Path(tempfile.gettempdir())/'cv.html'; T.write_text(h,encoding='utf-8')
async def m():
    async with async_playwright() as p:
        b=await p.chromium.launch(); q=await b.new_page(); await q.goto(T.as_uri()); await q.pdf(path=B+'assets/cv-ian-arias.pdf',prefer_css_page_size=True,print_background=True,tagged=True); await b.close()
asyncio.run(m())
