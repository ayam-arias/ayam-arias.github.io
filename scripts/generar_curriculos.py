"""Genera los currículos descargables (carpeta cv/) desde data/cv.json y data/ecosistema.json.

Uso:  pip install python-docx playwright pillow pypdfium2 && playwright install chromium
      python scripts/generar_curriculos.py
El PDF de LaTeX necesita pdflatex (o se compila el .tex en Overleaf).
Reglas del CV: solo año e institución; sin horas ni distinciones de estudios.
"""
import html, json, math, os, pathlib, re, shutil, subprocess, sys, tempfile
R = pathlib.Path(__file__).resolve().parents[1]; OUT = R / 'cv'; OUT.mkdir(exist_ok=True); N = 'Ian-Arias-Carrasco_CV-'
cv = json.loads((R / 'data/cv.json').read_text('utf-8')); eco = json.loads((R / 'data/ecosistema.json').read_text('utf-8'))
MES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split()
per = lambda s: s.replace(' – ', ' a ').replace('Actualidad', 'la fecha')
def anio(s): m = re.findall(r'20\d\d', s); return m[0] if m else ''
C = cv['contacto']; WEB = C['sitio'].replace('https://', ''); ORCID = '0009-0000-6518-7572'
TIT = 'Ingeniero en Geomensura y Cartografía, analista geoespacial y docente de educación superior'
prof = [x for x in cv['experiencia'] if x['tipo'] == 'profesional']; doc = [x for x in cv['experiencia'] if x['tipo'] == 'docencia']
F = cv['formacion']
form = [(t['titulo'], t['institucion'], 'En curso, egreso ' + anio(t['detalle'])) for t in F['en_curso']] + [(t['titulo'], t['institucion'].replace('"', '').replace(' – FACh', ', FACh'), anio(t['detalle'])) for t in F['titulos']]
CLAVE = r'Innovación Estratégica|Educación Superior|Ciencia de Datos|SIG y Tele|Big Data|Inclusión Educativa|UX|Programación Web'
dips = [(d['titulo'], d['institucion'], 'En curso' if 'curso' in d['anio'].lower() else d['anio']) for d in F['diplomados'] if re.search(CLAVE, d['titulo'])]
pubs = [(p['titulo'], 'Preprint, sin revisión por pares' if p['tipo'] == 'Preprint' else 'Software, versión 4.0.0', p['anio'], p['doi']) for p in eco['publicaciones']]
def _pon():
    v = {}
    for p in eco['ponencias']: v.setdefault(p['titulo'], []).append(f"{p['evento']} ({p['organiza']}), {MES[int(p['fecha'][5:7]) - 1]} de {p['fecha'][:4]}")
    return list(v.items())
pons = _pon()
pro = [(p['nombre'], p['desc'], p['url']) for p in eco['proyectos'] if p['id'] in ('clasificador-lidar', 'topoblox', 'geo-los-bronces', 'geo-sqm', 'visor-bim', 'mensuralab')]
prem = [(r['titulo'].replace(' – ', ': '), r['detalle'].replace(' · ', ', ')) for r in cv['reconocimientos'] if not r['titulo'].startswith(('Primer lugar', 'Semifinalista'))]
lic = [(l['titulo'], l['institucion'], l['detalle'].replace(' · ', '. ')) for l in F['licencias']]
comp = cv['competencias']; nc = sum(1 for c in json.loads((R / 'data/certificados.json').read_text('utf-8')) if c.get('tipo') not in ('documento', 'titulo'))
CERT = f'{nc} diplomados y certificados verificables en {WEB}'

# ---------- estructura única para ATS (Word, texto y PDF) ----------
def bloques():
    yield 'h1', cv['nombre']; yield 'sub', TIT
    yield 'p', f"{cv['ubicacion']} | {C['correo']} | {C['linkedin'].replace('https://www.', '')} | {C['github'].replace('https://', '')} | {WEB} | ORCID {ORCID}"
    yield 'h2', 'Perfil profesional'
    for p in cv['perfil']: yield 'p', p
    for t, l in (('Experiencia profesional', prof), ('Docencia y relatorías', doc)):
        yield 'h2', t
        for o in l:
            for k in o['cargos']:
                yield 'h3', k['cargo'].replace(' – ', ', '); yield 'm', f"{o['organizacion']}" + (f", cliente {o['cliente']['nombre']}" if o.get('cliente') else '') + f" | {per(k['periodo'])}"
                for x in [y for y in k['logros'] if 'Primera experiencia' not in y][:3]: yield 'li', x
    yield 'h2', 'Formación académica'
    for t, i, d in form: yield 'li', f'{t}, {i} ({d})'
    yield 'h2', 'Diplomados'
    for t, i, d in dips[:6]: yield 'li', f'{t}, {i} ({d})'
    yield 'p', CERT + '.'
    yield 'h2', 'Publicaciones'
    for t, k, a, d in pubs: yield 'li', f'Arias-Carrasco, I. ({a}). {t} [{k}]. Zenodo. https://doi.org/{d}'
    yield 'h2', 'Ponencias'
    for t, l in pons: yield 'li', f'"{t}". ' + '; '.join(l) + '.'
    yield 'h2', 'Proyectos'
    for n, d, u in pro[:4]: yield 'li', f'{n}: {d} {u}'
    yield 'h2', 'Reconocimientos'
    for t, d in prem: yield 'li', f'{t}. {d}'
    yield 'h2', 'Licencias'
    for t, i, d in lic[:1]: yield 'li', f'{t}, {i}. {d}'
    yield 'h2', 'Competencias técnicas'
    for c in comp: yield 'li', f"{c['area']}: {', '.join(c['items'])}"
B = list(bloques()); e = html.escape

def texto():
    s = ''
    for k, t in B: s += {'h1': f'{t}\n', 'h2': f'\n{t.upper()}\n', 'h3': f'\n{t}\n', 'li': f'- {t}\n'}.get(k, t + '\n')
    (OUT / (N + 'ATS.txt')).write_text(s, 'utf-8-sig')

def word():
    from docx import Document; from docx.shared import Pt, Cm, RGBColor; from docx.oxml.ns import qn; from docx.oxml import OxmlElement
    d = Document(); s = d.sections[0]; s.page_width, s.page_height = Cm(21.59), Cm(27.94); s.left_margin = s.right_margin = Cm(2); s.top_margin = s.bottom_margin = Cm(1.8)
    d.core_properties.title = 'Currículum de ' + cv['nombre']; d.core_properties.author = cv['nombre']; d.core_properties.language = 'es-CL'
    st = d.styles
    def est(n, tam, neg=False, a=0, b=4, col=None):
        x = st[n]; x.font.name = 'Arial'; x.font.size = Pt(tam); x.font.bold = neg; x.font.italic = False; x.font.color.rgb = RGBColor(*(col or (0x1A, 0x1A, 0x1A)))
        rp = x.element.get_or_add_rPr(); rf = rp.find(qn('w:rFonts'))
        for q in ('asciiTheme', 'hAnsiTheme', 'eastAsiaTheme', 'cstheme'): rf.attrib.pop(qn('w:' + q), None)
        rf.set(qn('w:cs'), 'Arial'); rf.set(qn('w:eastAsia'), 'Arial'); x.paragraph_format.space_before = Pt(a); x.paragraph_format.space_after = Pt(b); x.paragraph_format.line_spacing = 1.08
    M = (0x1B, 0x2A, 0x4A); est('Normal', 10.5); est('Title', 24, True, 0, 2, M); est('Heading 1', 13, True, 14, 5, M); est('Heading 2', 11, True, 8, 1); est('List Bullet', 10.5, False, 0, 2)
    pb = st['Title'].element.pPr.find(qn('w:pBdr'))
    if pb is not None: st['Title'].element.pPr.remove(pb)
    bd = OxmlElement('w:pBdr'); bt = OxmlElement('w:bottom'); [bt.set(qn('w:' + a), v) for a, v in (('val', 'single'), ('sz', '6'), ('space', '2'), ('color', '1B2A4A'))]; bd.append(bt)
    pp = st['Heading 1'].element.get_or_add_pPr(); pp.insert_element_before(bd, 'w:shd', 'w:tabs', 'w:spacing', 'w:ind', 'w:jc', 'w:outlineLvl')
    for k, t in B:
        p = d.add_paragraph(style={'h1': 'Title', 'h2': 'Heading 1', 'h3': 'Heading 2', 'li': 'List Bullet'}.get(k, 'Normal')); r = p.add_run(t)
        if k == 'sub': r.bold = True
        if k == 'm': p.paragraph_format.space_after = Pt(2); p.paragraph_format.keep_with_next = True
    d.save(OUT / (N + 'ATS.docx'))

def html_ats():
    s = ''; en = False
    for k, t in B:
        if k == 'li' and not en: s += '<ul>'; en = True
        if k != 'li' and en: s += '</ul>'; en = False
        s += {'sub': f'<p class="s">{e(t)}</p>', 'm': f'<p class="m">{e(t)}</p>', 'p': f'<p>{e(t)}</p>', 'li': f'<li>{e(t)}</li>'}.get(k, f'<{k}>{e(t)}</{k}>')
    return '<!doctype html><html lang="es"><meta charset="utf-8"><title>Currículum de ' + cv['nombre'] + '</title><style>@page{size:letter;margin:15mm 18mm}body{font:10.5pt/1.36 Arial,"Liberation Sans",sans-serif;color:#1a1a1a;margin:0}h1{font-size:24pt;margin:0;color:#1B2A4A}h2{font-size:13pt;color:#1B2A4A;border-bottom:1px solid #1B2A4A;margin:15pt 0 6pt;padding-bottom:2pt;break-after:avoid}h3{font-size:11pt;margin:9pt 0 0;break-after:avoid}p{margin:0 0 5pt}.s{font-weight:700}.m{margin-bottom:2pt;break-after:avoid;color:#333}ul{margin:2pt 0 4pt;padding-left:15pt}li{margin-bottom:3pt;overflow-wrap:anywhere}</style>' + s + ('</ul>' if en else '')

# ---------- LaTeX ----------
def tx(s):
    s = s.replace('\\', r'\textbackslash{}'); s = re.sub(r'([&%$#_{}])', r'\\\1', s); s = re.sub(r'"([^"]*)"', r"``\1''", s); return s.replace('–', '--').replace('°', r'\textdegree{}').replace('≥', r'$\geq$')
def latex():
    L = [r'''% Currículum de Ian Arias Carrasco. Compila con pdfLaTeX (también en Overleaf).
% Generado por scripts/generar_curriculos.py desde data/cv.json
\documentclass[11pt,letterpaper]{article}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage{lmodern}
\usepackage{textcomp}
\usepackage{microtype}
\usepackage[margin=2cm]{geometry}
\usepackage[dvipsnames]{xcolor}
\usepackage{enumitem}
\usepackage{titlesec}
\usepackage[hidelinks,pdftitle={Currículum de Ian Arias Carrasco},pdfauthor={Ian Arias Carrasco}]{hyperref}
\definecolor{marino}{HTML}{1B2A4A}
\definecolor{enlace}{HTML}{14688A}
\setlength{\parindent}{0pt}
\setlength{\parskip}{4pt}
\pagestyle{plain}
\emergencystretch=2em
\setlist[itemize]{leftmargin=1.2em,itemsep=2pt,topsep=2pt,parsep=0pt}
\titleformat{\section}{\Large\bfseries\color{marino}}{}{0pt}{}[{\color{marino}\titlerule}]
\titlespacing*{\section}{0pt}{14pt}{6pt}
% \entrada{cargo o título}{fecha}{institución}
\newcommand{\entrada}[3]{\par\addvspace{6pt}\begin{minipage}[t]{0.74\linewidth}\raggedright\textbf{#1}\end{minipage}\hfill\begin{minipage}[t]{0.24\linewidth}\raggedleft\small #2\end{minipage}\par\nopagebreak\textit{#3}\par\nopagebreak}
\newcommand{\doi}[1]{\href{https://doi.org/#1}{\textcolor{enlace}{\nolinkurl{https://doi.org/#1}}}}
\begin{document}
\begin{center}
{\Huge\bfseries\color{marino} Ian Arias Carrasco}\\[6pt]
''' + tx(TIT) + r'\\[4pt]' + '\n' + r'\small ' + tx(cv['ubicacion']) + r' \quad \href{mailto:' + C['correo'] + '}{' + tx(C['correo']) + r'} \quad \href{https://orcid.org/' + ORCID + '}{ORCID ' + ORCID + r'}\\[2pt]' + '\n' + r'\href{' + C['linkedin'] + r'}{linkedin.com/in/ian-arias} \quad \href{' + C['github'] + r'}{github.com/ayam-arias} \quad \href{' + C['sitio'] + '}{' + WEB + '}\n' + r'\end{center}']
    sec = lambda t: L.append('\n\\section*{' + tx(t) + '}')
    it = lambda l: L.append('\\begin{itemize}\n' + '\n'.join('\\item ' + x for x in l) + '\n\\end{itemize}')
    sec('Perfil'); L.append('\n\n'.join(tx(p) for p in cv['perfil']))
    sec('Formación académica'); [L.append(f'\\entrada{{{tx(t)}}}{{{tx(d)}}}{{{tx(i)}}}') for t, i, d in form]
    sec('Publicaciones'); it([f"Arias-Carrasco, I. ({a}). \\textit{{{tx(t)}}} [{tx(k)}]. Zenodo. \\doi{{{d}}}" for t, k, a, d in pubs])
    sec('Ponencias'); it([f"``{tx(t)}''. " + '; '.join(tx(x) for x in l) + '.' for t, l in pons])
    for t, l in (('Docencia y relatorías', doc), ('Experiencia profesional', prof)):
        sec(t)
        for o in l:
            for k in o['cargos']:
                L.append(f"\\entrada{{{tx(k['cargo'].replace(' – ', ', '))}}}{{{tx(per(k['periodo']))}}}{{{tx(o['organizacion'] + (', cliente ' + o['cliente']['nombre'] if o.get('cliente') else ''))}}}")
                if k['logros']: it([tx(x) for x in k['logros']])
    sec('Diplomados'); it([tx(f'{t}, {i} ({d})') for t, i, d in dips]); L.append(tx(CERT + '.'))
    sec('Software y recursos abiertos'); it([f'\\href{{{u}}}{{\\textcolor{{enlace}}{{{tx(n)}}}}}: {tx(d)}' for n, d, u in pro])
    sec('Reconocimientos y licencias'); it([tx(f'{t}. {d}') for t, d in prem] + [tx(f'{t}, {i}. {d}') for t, i, d in lic])
    sec('Competencias técnicas'); it([f"\\textbf{{{tx(c['area'])}}}: {tx(', '.join(c['items']))}" for c in comp])
    L.append('\n\\end{document}\n'); f = OUT / (N + 'LaTeX.tex'); f.write_text('\n'.join(L), 'utf-8')
    if not shutil.which('pdflatex'): print('Sin pdflatex: compila el .tex en Overleaf.'); return
    with tempfile.TemporaryDirectory() as t:
        for _ in range(2): r = subprocess.run(['pdflatex', '-interaction=nonstopmode', '-halt-on-error', '-output-directory', t, str(f)], capture_output=True, text=True, errors='replace')
        if r.returncode: print(r.stdout[-1800:]); sys.exit(1)
        print('LaTeX overfull:', len(re.findall('Overfull', r.stdout))); shutil.copy(pathlib.Path(t) / (N + 'LaTeX.pdf'), OUT)

# ---------- plantilla a color ----------
def curvas(w, h, cx, cy, n, paso, col, sw):
    s = ''
    for k in range(1, n + 1):
        p = []
        for a in range(0, 361, 6):
            t = math.radians(a); r = k * paso * (1 + .16 * math.sin(3 * t + .5 + k * .05) + .09 * math.sin(5 * t + 1.3)); p.append(f'{cx + r * math.cos(t):.1f} {cy + r * math.sin(t):.1f}')
        s += f'<path d="M{"L".join(p)}Z" fill="none" stroke="{col}" stroke-width="{sw * (2 if k % 5 == 0 else 1)}"/>'
    return f'<svg class="cv" viewBox="0 0 {w} {h}" preserveAspectRatio="xMidYMid slice">{s}</svg>'
def html_color():
    u = R.as_uri(); chips = lambda l: ''.join(f'<i>{e(x)}</i>' for x in l)
    def cargo(o, m):
        k0 = o['cargos']
        if o['organizacion'] == 'IPLACEX': k0 = [{**k0[0], 'cargo': 'Docente de Talleres, sedes Arturo Prat y Barrio Brasil'}]
        cl = f", cliente {e(o['cliente']['nombre'])}" if o.get('cliente') else ''
        return f'<div class="j"><img src="{u}/{o["logo"]}"><div><b>{e(o["organizacion"])}{cl}</b>' + ''.join(f'<p class="k">{e(k["cargo"].replace(" – ", ", "))}</p><p class="d">{e(per(k["periodo"]))}</p>' + (f'<p>{e(k["logros"][0])}</p>' if k['logros'] and m and len(k0) == 1 else '') for k in k0) + '</div></div>'
    st = '''@font-face{font-family:A;src:url(%s/assets/fonts/archivo.woff2);font-weight:100 900;font-stretch:62%% 125%%}@page{size:A4;margin:0}*{box-sizing:border-box;-webkit-print-color-adjust:exact}body{margin:0;font:10pt/1.42 A;color:#1B2A4A}p{margin:0}
.h{width:210mm;height:297mm;position:relative;overflow:hidden;break-after:page;display:grid;background:#fff}.h:last-child{break-after:auto}.uno{grid-template:57mm minmax(0,1fr)/70mm 1fr}.dos{grid-template:minmax(0,1fr)/1fr 70mm}
.top{grid-column:1/-1;background:linear-gradient(100deg,#1B2A4A 30%%,#2A4676 72%%,#C8703A);color:#fff;position:relative;display:flex;align-items:center;gap:11mm;padding:0 14mm;overflow:hidden}.cv{position:absolute;inset:0;width:100%%;height:100%%;opacity:.42}.top>*:not(.cv){position:relative}  .top img{width:38mm;height:38mm;border-radius:50%%;object-fit:cover;border:1.2mm solid #fff;outline:.8mm solid #E8772A}
h1{font:780 33pt/.95 A;font-stretch:112%%;letter-spacing:-.02em;margin:0 0 3mm}.top p{font-size:12pt;max-width:112mm;line-height:1.35}
.lado{background:#EAF1F6;padding:9mm 8mm 8mm 10mm}.dos .lado{padding:12mm 10mm 8mm 8mm}.cont{padding:9mm 12mm 8mm 10mm}.dos .cont{padding:12mm 10mm 8mm 12mm}
h2{font:740 14pt/1.1 A;font-stretch:108%%;margin:0 0 3mm;color:#1B2A4A;display:flex;align-items:center;gap:2.4mm}h2::before{content:"";width:4mm;height:4mm;border-radius:50%% 50%% 50%% 0;transform:rotate(-45deg);background:#E8772A;flex:none}section{margin-bottom:5.2mm}.uno{font-size:9.7pt;line-height:1.36}section.c h2::before{background:#21A9D8}
.j{display:grid;grid-template-columns:10mm 1fr;gap:3.4mm;margin-bottom:2.7mm;break-inside:avoid}.j img{width:10mm;height:10mm;object-fit:contain;border-radius:2mm;border:.2mm solid #DCE3EA;padding:.8mm}.j b{font-size:10.6pt}.k{font-weight:600;line-height:1.3}.d{color:#B4530F;font-weight:600;font-size:9.4pt}
i{font-style:normal;display:inline-block;background:#fff;border-radius:9mm;padding:.7mm 2.6mm;margin:0 1mm 1.3mm 0;font-size:9pt;font-weight:500}.g{font-weight:700;margin:1.6mm 0 1mm;font-size:9.8pt}
.t{margin-bottom:2.7mm;line-height:1.34}.t b{display:block}.t span{color:#4A566C}a{color:#14688A;text-decoration:none;font-weight:600;overflow-wrap:anywhere}.dos .fx{position:absolute;left:0;bottom:0;right:70mm;height:7mm;background:linear-gradient(90deg,#1B2A4A,#21A9D8,#E8772A)}.qr{width:27mm;border-radius:2mm;display:block;margin:0 0 2mm}''' % u
    t = lambda a, b, l='': f'<div class="t"><b>{e(a)}</b><span>{e(b)}</span>{l}</div>'
    cont = f'<div class="t">{e(cv["ubicacion"])}<br><a href="mailto:{C["correo"]}">{C["correo"]}</a><br><a href="{C["linkedin"]}">linkedin.com/in/ian-arias</a><br><a href="{C["github"]}">github.com/ayam-arias</a><br><a href="https://orcid.org/{ORCID}">ORCID {ORCID}</a></div>'
    corto = {'LiDAR y nubes de puntos': [0, 1, 3], 'Fotogrametría': [0, 1, 4], 'SIG y teledetección': [0, 1, 2, 3, 4], 'Geodesia y topografía': [0, 1], 'Programación y datos': [0, 1, 3, 5], 'Idiomas': [0, 1]}
    p1 = f'''<div class="h uno"><div class="top">{curvas(800, 252, 610, 120, 30, 15, "#7FD3F0", .7)}<img src="{u}/assets/foto.jpg"><div><h1>Ian Arias<br>Carrasco</h1><p>{e(TIT)}</p></div></div>
<div class="lado"><section><h2>Contacto</h2>{cont}</section><section class="c"><h2>Formación</h2>{"".join(t(a, f"{b}. {c}") for a, b, c in form)}</section><section><h2>Reconocimientos</h2>{"".join(t(a, "") for a, b in prem)}</section></div>
<div class="cont"><section><h2>Perfil</h2><p>{e(cv["perfil"][1])}</p></section><section class="c"><h2>Experiencia profesional</h2>{"".join(cargo(o, 0) for o in prof)}</section><section><h2>Docencia y relatorías</h2>{"".join(cargo(o, 0) for o in doc)}</section></div></div>'''
    p2 = f'''<div class="h dos"><div class="cont"><section class="c"><h2>Publicaciones</h2>{"".join(t(a, f"{k}, {y}. ", f'<a href="https://doi.org/{d}">https://doi.org/{d}</a>') for a, k, y, d in pubs)}</section><section><h2>Ponencias</h2>{"".join(t(a, "; ".join(l) + ".") for a, l in pons)}</section><section class="c"><h2>Proyectos abiertos</h2>{"".join(t(n, d) for n, d, _ in pro)}</section></div>
<div class="lado"><section><h2>Competencias</h2>{"".join(f'<p class="g">{e(c["area"])}</p>' + chips([c["items"][q] for q in corto[c["area"]]]) for c in comp if c["area"] in corto)}</section><section class="c"><h2>Diplomados</h2>{"".join(t(a.replace("Diplomado en ", ""), f"{b}, {c}") for a, b, c in [x for x in dips if not x[0].startswith('Diplomado en Docencia')][:3])}</section><section class="c"><h2>CV en línea</h2><img class="qr" src="{u}/assets/qr-github.png"><a href="{C["sitio"]}">{WEB}</a></section></div><div class="fx"></div></div>'''
    return f'<!doctype html><html lang="es"><meta charset="utf-8"><title>Currículum de {cv["nombre"]}</title><style>{st}</style>{p1}{p2}'

def pdfs():
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p, tempfile.TemporaryDirectory() as t:
        b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
        for n, h in (('ATS', html_ats()), ('Color', html_color())):
            f = pathlib.Path(t) / 'x.html'; f.write_text(h, 'utf-8'); g = b.new_page(); g.goto(f.as_uri()); g.wait_for_timeout(700); d = g.evaluate("[...document.querySelectorAll('.lado,.cont')].map(x=>x.scrollHeight-x.clientHeight)"); print(n, 'desborde px:', d); assert not any(v > 1 for v in d), 'El contenido no cabe en la plantilla a color'; g.pdf(path=str(OUT / f'{N}{n}.pdf'), prefer_css_page_size=True, print_background=True, tagged=True); g.close()
        b.close()
def miniaturas():
    import pypdfium2 as pf
    for n in ('ATS', 'LaTeX', 'Color'):
        d = pf.PdfDocument(OUT / f'{N}{n}.pdf'); im = d[0].render(scale=1.5).to_pil().convert('RGB'); print(n, len(d), 'páginas'); im = im.resize((720, int(im.height * 720 / im.width))); im.save(R / f'assets/previews/cv-{n.lower()}.webp', quality=84)
texto(); word(); latex(); pdfs(); miniaturas(); shutil.copy(OUT / (N + 'Color.pdf'), R / 'assets/cv-ian-arias.pdf')
