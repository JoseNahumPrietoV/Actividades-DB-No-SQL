"""Genera un reporte de práctica (Word + PDF) con el formato del Instituto Tecnológico de Veracruz.

Uso:
    python generar_reporte.py reporte.md            -> reporte.docx y reporte.pdf
    python generar_reporte.py reporte.md --sin-pdf  -> solo reporte.docx

Formato del archivo .md (ver ejemplo.md):

    ---
    alumno: NOMBRE COMPLETO – NÚMERO DE CONTROL.
    profesor: NOMBRE DEL PROFESOR(A).
    materia: NOMBRE DE LA MATERIA.
    ciclo: AGOSTO-DICIEMBRE-26.
    practica: PRÁCTICA 1
    titulo: PRIMERA LÍNEA DEL TÍTULO | SEGUNDA LÍNEA (el "|" es salto de línea)
    ---

    # INTRODUCCIÓN               -> título centrado (como INTRODUCCIÓN / CONCLUSIÓN)
    ## Objetivo general          -> título en negrita a la izquierda
    Texto normal, con **negrita**, *cursiva* y `código`.
    1 .- Nombre del paso         -> paso numerado (se escribe tal cual)
    - viñeta                     -> viñeta
    ```                          -> bloque de comandos (Consolas)
    ![pie de imagen](captura.png){ancho=5}   -> imagen centrada (ancho en pulgadas, opcional)
    ![](a.png) ![](b.png)        -> varias imágenes en una línea quedan lado a lado
    ===                          -> salto de página
    <!-- comentario -->          -> se ignora

Las rutas de las imágenes son relativas al archivo .md.
"""

import argparse
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
from docx.shared import Emu, Inches, Pt, RGBColor
from PIL import Image, ImageDraw

AQUI = Path(__file__).resolve().parent
RECURSOS = AQUI / "recursos"

AZUL = RGBColor(0x2E, 0x53, 0x95)
GRIS = RGBColor(0x76, 0x76, 0x76)
FUENTE = "Arial"
TAM = Pt(12)

SOFFICE_RUTAS = [
    r"C:\Program Files\LibreOffice\program\soffice.exe",
    r"C:\Program Files (x86)\LibreOffice\program\soffice.exe",
]

# --------------------------------------------------------------------------- utilidades de Word

_id_dibujo = [5000]


def _nuevo_id():
    _id_dibujo[0] += 1
    return _id_dibujo[0]


def imagen_flotante(parrafo, ruta, x, y, ancho=None, alto=None, detras=True):
    """Inserta una imagen anclada a la página en (x, y) pulgadas, sin mover el texto."""
    run = parrafo.add_run()
    kw = {}
    if ancho:
        kw["width"] = Inches(ancho)
    if alto:
        kw["height"] = Inches(alto)
    run.add_picture(str(ruta), **kw)
    inline = run._r.xpath(".//wp:inline")[0]
    ext = inline.find(qn("wp:extent"))
    grafico = inline.find(qn("a:graphic"))
    nid = _nuevo_id()
    anchor = parse_xml(
        f'<wp:anchor {nsdecls("wp", "a", "pic", "r")} distT="0" distB="0" distL="0" distR="0" '
        f'simplePos="0" relativeHeight="{nid}" behindDoc="{1 if detras else 0}" locked="0" '
        f'layoutInCell="1" allowOverlap="1">'
        f'<wp:simplePos x="0" y="0"/>'
        f'<wp:positionH relativeFrom="page"><wp:posOffset>{int(Inches(x))}</wp:posOffset></wp:positionH>'
        f'<wp:positionV relativeFrom="page"><wp:posOffset>{int(Inches(y))}</wp:posOffset></wp:positionV>'
        f'<wp:extent cx="{ext.get("cx")}" cy="{ext.get("cy")}"/>'
        f'<wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/>'
        f'<wp:docPr id="{nid}" name="Imagen {nid}"/><wp:cNvGraphicFramePr/></wp:anchor>'
    )
    anchor.append(grafico)
    inline.getparent().replace(inline, anchor)
    return run


def fmt_run(run, tam=None, negrita=None, cursiva=None, color=None, fuente=FUENTE):
    run.font.name = fuente
    run._r.get_or_add_rPr().get_or_add_rFonts().set(qn("w:eastAsia"), fuente)
    if tam:
        run.font.size = tam
    if negrita is not None:
        run.bold = negrita
    if cursiva is not None:
        run.italic = cursiva
    if color is not None:
        run.font.color.rgb = color
    return run


def espaciado(p, antes=0, despues=0, interlineado=None):
    pf = p.paragraph_format
    pf.space_before = Pt(antes)
    pf.space_after = Pt(despues)
    if interlineado:
        pf.line_spacing = interlineado
    return p


def texto_con_formato(p, texto, **kw):
    """Agrega texto interpretando **negrita**, *cursiva* y `código`."""
    for parte in re.split(r"(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)", texto):
        if not parte:
            continue
        if parte.startswith("**"):
            fmt_run(p.add_run(parte[2:-2]), negrita=True, **kw)
        elif parte.startswith("`"):
            r = fmt_run(p.add_run(parte[1:-1]), fuente="Consolas", **{k: v for k, v in kw.items() if k != "fuente"})
            r.font.size = Pt(11)
        elif parte.startswith("*"):
            fmt_run(p.add_run(parte[1:-1]), cursiva=True, **kw)
        else:
            fmt_run(p.add_run(parte), **kw)


def campo_pagina(p, **formato):
    """Campo PAGE; cada parte va en su propio run con formato para que Word y LibreOffice lo respeten."""
    for tipo, txt in (("begin", None), (None, "PAGE"), ("separate", None), (None, "1"), ("end", None)):
        run = fmt_run(p.add_run(), **formato)
        if tipo:
            el = OxmlElement("w:fldChar")
            el.set(qn("w:fldCharType"), tipo)
        elif txt == "PAGE":
            el = OxmlElement("w:instrText")
            el.set(qn("xml:space"), "preserve")
            el.text = " PAGE "
        else:
            el = OxmlElement("w:t")
            el.text = txt
        run._r.append(el)


def sin_bordes(tabla):
    tblPr = tabla._tbl.tblPr
    bordes = OxmlElement("w:tblBorders")
    for lado in ("top", "left", "bottom", "right", "insideH", "insideV"):
        b = OxmlElement(f"w:{lado}")
        b.set(qn("w:val"), "nil")
        bordes.append(b)
    tblPr.append(bordes)


def sombreado(p, color="F2F2F2"):
    pPr = p._p.get_or_add_pPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), color)
    pPr.append(shd)


# --------------------------------------------------------------------------- partes fijas


def decoracion_portada(destino):
    """Dibuja (a 300 dpi) el escudo y las líneas decorativas de la portada en una imagen de página completa."""
    dpi = 300
    W, H = int(8.5 * dpi), int(11 * dpi)
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    g = int(0.035 * dpi)  # grosor de línea

    def h(x1, x2, y):
        d.rectangle([x1 * dpi, y * dpi, x2 * dpi, y * dpi + g], fill="black")

    def v(x, y1, y2):
        d.rectangle([x * dpi, y1 * dpi, x * dpi + g, y2 * dpi], fill="black")

    h(0.60, 1.85, 1.93)
    h(0.68, 1.75, 2.09)
    h(2.22, 6.65, 1.93)
    h(2.50, 6.36, 2.09)
    v(0.90, 2.43, 8.30)
    v(1.05, 2.56, 9.20)
    v(1.20, 2.66, 9.93)
    v(1.35, 2.56, 9.20)
    v(1.51, 2.43, 8.30)

    escudo = Image.open(RECURSOS / "escudo.png").convert("RGBA")
    ancho = int(1.05 * dpi)
    escudo = escudo.resize((ancho, int(escudo.height * ancho / escudo.width)), Image.LANCZOS)
    im.alpha_composite(escudo, (int(0.71 * dpi), int(0.98 * dpi)))
    im.save(destino)


def configurar_documento(doc):
    sec = doc.sections[0]
    sec.page_width, sec.page_height = Inches(8.5), Inches(11)
    sec.left_margin = sec.right_margin = Inches(1)
    sec.top_margin = Inches(1.05)
    sec.bottom_margin = Inches(1.0)
    sec.header_distance = Inches(0.5)
    sec.footer_distance = Inches(0.2)

    normal = doc.styles["Normal"]
    normal.font.name = FUENTE
    normal.element.rPr.rFonts.set(qn("w:eastAsia"), FUENTE)
    normal.font.size = TAM
    normal.paragraph_format.space_after = Pt(8)
    normal.paragraph_format.line_spacing = 1.08

    # Sin esto, Word/LibreOffice ignoran el espacio entre viñetas seguidas.
    for cs in doc.styles["List Bullet"].element.xpath(".//w:contextualSpacing"):
        cs.getparent().remove(cs)

    # Encabezado: barra EDUCACIÓN / TecNM y el texto a la derecha.
    enc = sec.header.paragraphs[0]
    enc.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    espaciado(enc, 0, 0, 1.0)
    enc.paragraph_format.right_indent = Inches(-0.14)
    imagen_flotante(enc, RECURSOS / "banner.png", x=0.77, y=0.45, ancho=3.70)
    fmt_run(enc.add_run("Instituto Tecnológico de Veracruz"), tam=Pt(8), color=GRIS, fuente="Verdana")

    # Pie: logos, número de página y dirección.
    pie = sec.footer
    p_num = pie.paragraphs[0]
    pPr = p_num._p.get_or_add_pPr()
    pPr.insert(0, parse_xml(
        f'<w:framePr {nsdecls("w")} w:w="660" w:hSpace="0" w:wrap="around" '
        f'w:hAnchor="page" w:vAnchor="page" w:x="{int(7.77 * 1440)}" w:y="{int(10.38 * 1440)}"/>'
    ))
    pPr.append(parse_xml(
        f'<w:pBdr {nsdecls("w")}><w:top w:val="single" w:sz="4" w:space="2" w:color="7F7F7F"/></w:pBdr>'
    ))
    p_num.alignment = WD_ALIGN_PARAGRAPH.CENTER
    espaciado(p_num, 0, 0, 1.0)
    campo_pagina(p_num, tam=Pt(11), color=AZUL, fuente="Calibri")

    logos = [
        ("pie_1_itv.png", 0.73, 10.36, None, 0.40),
        ("pie_2_libre_plastico.png", 1.41, 10.33, 0.68, None),
        ("pie_3_iso14001.png", 2.16, 10.35, None, 0.42),
        ("pie_4_iso9001.png", 2.65, 10.35, None, 0.42),
        ("pie_5_igualdad.png", 3.12, 10.36, None, 0.40),
    ]
    p_dir = pie.add_paragraph()
    for nombre, x, y, ancho, alto in logos:
        imagen_flotante(p_dir, RECURSOS / nombre, x=x, y=y, ancho=ancho, alto=alto)
    for i, linea in enumerate([
        "Calz. Miguel Ángel de Quevedo 2779, Col.",
        "Formando Hogar C.P. 91897, Veracruz, Ver.",
        "",
        "Tel. (229) 934 1500 tecnm.mx | veracruz.tecnm.mx",
    ]):
        p = p_dir if i == 0 else pie.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        p.paragraph_format.right_indent = Inches(0.12)
        espaciado(p, 0, 0, Pt(10.8))
        fmt_run(p.add_run(linea), tam=Pt(7.5), negrita=True, color=AZUL, fuente="Verdana")


def portada(doc, meta, tmp):
    deco = Path(tmp) / "portada.png"
    decoracion_portada(deco)

    p = doc.add_paragraph()
    espaciado(p, 0, 0, 1.0)
    p.paragraph_format.left_indent = Inches(1.21)
    p.paragraph_format.space_before = Pt(26)
    imagen_flotante(p, deco, x=0, y=0, ancho=8.5)
    fmt_run(p.add_run("TecNM – CAMPUS INSTITUTO TECNOLÓGICO DE VERACRUZ."), tam=TAM, negrita=True)

    bloques = [
        ("ALUMNO:", meta.get("alumno", "")),
        ("PROFESOR(A):", meta.get("profesor", "")),
        ("MATERIA:", meta.get("materia", "")),
        ("CICLO ESCOLAR:", meta.get("ciclo", "")),
        (meta.get("practica", "PRÁCTICA").rstrip(":") + ":", meta.get("titulo", "")),
    ]
    for i, (etiqueta, valor) in enumerate(bloques):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        espaciado(p, 62 if i == 0 else 32, 6, 1.08)
        fmt_run(p.add_run(etiqueta), negrita=True)
        for linea in valor.split("|"):
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            espaciado(p, 0, 6, 1.08)
            fmt_run(p.add_run(linea.strip()))

    p = doc.add_paragraph()
    espaciado(p, 0, 0)
    p.add_run().add_break(WD_BREAK.PAGE)


# --------------------------------------------------------------------------- contenido


IMG_RE = re.compile(r"!\[([^\]]*)\]\(([^)]+)\)(\{ancho=([\d.]+)\})?")


def agregar_imagenes(doc, linea, base):
    imgs = IMG_RE.findall(linea)
    if len(imgs) == 1:
        pie, ruta, _, ancho = imgs[0]
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        espaciado(p, 4, 2 if pie else 8)
        p.add_run().add_picture(str(base / ruta), width=Inches(float(ancho) if ancho else 5.5))
        if pie:
            c = doc.add_paragraph()
            c.alignment = WD_ALIGN_PARAGRAPH.CENTER
            espaciado(c, 0, 8)
            texto_con_formato(c, pie, tam=Pt(10), cursiva=True)
        return
    tabla = doc.add_table(rows=1, cols=len(imgs))
    tabla.alignment = WD_TABLE_ALIGNMENT.CENTER
    sin_bordes(tabla)
    ancho_col = 6.5 / len(imgs) - 0.1
    for celda, (pie, ruta, _, ancho) in zip(tabla.rows[0].cells, imgs):
        p = celda.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        espaciado(p, 0, 2)
        p.add_run().add_picture(str(base / ruta), width=Inches(min(float(ancho) if ancho else ancho_col, ancho_col)))
        if pie:
            c = celda.add_paragraph()
            c.alignment = WD_ALIGN_PARAGRAPH.CENTER
            espaciado(c, 0, 4)
            texto_con_formato(c, pie, tam=Pt(10), cursiva=True)
    espaciado(doc.add_paragraph(), 0, 4)


def agregar_tabla(doc, filas):
    """Tabla con bordes; la primera fila es el encabezado (negrita, fondo gris)."""
    if not filas:
        return
    cols = max(len(f) for f in filas)
    # El texto que presenta la tabla no debe quedar solo al final de una página.
    if doc.paragraphs:
        doc.paragraphs[-1].paragraph_format.keep_with_next = True
    tabla = doc.add_table(rows=len(filas), cols=cols)
    tabla.style = "Table Grid"
    tabla.alignment = WD_TABLE_ALIGNMENT.CENTER
    for r, fila in enumerate(filas):
        for c in range(cols):
            celda = tabla.rows[r].cells[c]
            p = celda.paragraphs[0]
            espaciado(p, 2, 2, 1.0)
            # Mantener la tabla completa en una sola página.
            p.paragraph_format.keep_with_next = r < len(filas) - 1
            p.paragraph_format.keep_together = True
            texto = fila[c] if c < len(fila) else ""
            numero = re.fullmatch(r"[\d.,%+\- ]+", texto) is not None
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER if (r == 0 or numero) else WD_ALIGN_PARAGRAPH.LEFT
            texto_con_formato(p, texto, tam=Pt(10.5), negrita=True if r == 0 else None)
            if r == 0:
                shd = OxmlElement("w:shd")
                shd.set(qn("w:val"), "clear")
                shd.set(qn("w:color"), "auto")
                shd.set(qn("w:fill"), "D9E2F3")
                celda._tc.get_or_add_tcPr().append(shd)
    p = doc.add_paragraph()
    espaciado(p, 0, 4)


def cuerpo(doc, lineas, base):
    i = 0
    en_lista = False
    while i < len(lineas):
        linea = lineas[i].rstrip()
        s = linea.strip()

        if s.startswith("<!--"):
            while "-->" not in lineas[i]:
                i += 1
            i += 1
            continue
        if not s:
            if en_lista:
                en_lista = False
            i += 1
            continue
        if s == "===":
            p = doc.add_paragraph()
            espaciado(p, 0, 0)
            p.add_run().add_break(WD_BREAK.PAGE)
        elif s.startswith("```"):
            i += 1
            codigo = []
            while i < len(lineas) and not lineas[i].strip().startswith("```"):
                codigo.append(lineas[i].rstrip("\n"))
                i += 1
            # El texto que presenta el comando no debe quedar solo al final de una página.
            if doc.paragraphs:
                doc.paragraphs[-1].paragraph_format.keep_with_next = True
            p = doc.add_paragraph()
            espaciado(p, 2, 10, 1.0)
            p.paragraph_format.keep_together = True
            p.paragraph_format.left_indent = Inches(0.25)
            sombreado(p)
            for j, c in enumerate(codigo):
                r = fmt_run(p.add_run(c), tam=Pt(9.5), fuente="Consolas")
                if j < len(codigo) - 1:
                    r.add_break()
        elif s.startswith("|"):
            filas = []
            while i < len(lineas) and lineas[i].strip().startswith("|"):
                celdas = [c.strip() for c in lineas[i].strip().strip("|").split("|")]
                if not all(re.fullmatch(r":?-{2,}:?", c) for c in celdas):  # separador |---|
                    filas.append(celdas)
                i += 1
            agregar_tabla(doc, filas)
            continue
        elif s.startswith("## "):
            p = doc.add_paragraph()
            espaciado(p, 6, 8)
            p.paragraph_format.keep_with_next = True
            texto_con_formato(p, s[3:], negrita=True)
        elif s.startswith("# "):
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            espaciado(p, 12, 6)
            p.paragraph_format.keep_with_next = True
            texto_con_formato(p, s[2:])
        elif s.startswith(("- ", "* ")):
            p = doc.add_paragraph(style="List Bullet")
            pf = p.paragraph_format
            pf.left_indent = Inches(0.5)
            pf.first_line_indent = Inches(-0.25)
            # Viñetas separadas por línea en blanco (como los objetivos) llevan más aire.
            siguiente = lineas[i + 1].strip() if i + 1 < len(lineas) else ""
            espaciado(p, 0, 0 if siguiente.startswith(("- ", "* ")) else 8)
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            texto_con_formato(p, s[2:])
            en_lista = True
        elif IMG_RE.match(s):
            agregar_imagenes(doc, s, base)
        elif re.match(r"^\d+\s*\.-", s):
            p = doc.add_paragraph()
            espaciado(p, 10, 8)
            p.paragraph_format.keep_with_next = True
            texto_con_formato(p, s)
        else:
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            texto_con_formato(p, s)
        i += 1


def leer_md(ruta):
    texto = Path(ruta).read_text(encoding="utf-8")
    meta = {}
    lineas = texto.splitlines()
    if lineas and lineas[0].strip() == "---":
        fin = next(i for i in range(1, len(lineas)) if lineas[i].strip() == "---")
        for l in lineas[1:fin]:
            if ":" in l:
                k, v = l.split(":", 1)
                meta[k.strip().lower()] = v.strip()
        lineas = lineas[fin + 1:]
    return meta, lineas


def a_pdf(docx):
    soffice = shutil.which("soffice") or next((r for r in SOFFICE_RUTAS if Path(r).exists()), None)
    if not soffice:
        print("No encontré LibreOffice; solo se generó el .docx.")
        return None
    subprocess.run([soffice, "--headless", "--convert-to", "pdf", "--outdir", str(docx.parent), str(docx)],
                   check=True, stdout=subprocess.DEVNULL)
    return docx.with_suffix(".pdf")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("md", help="archivo .md con el contenido del reporte")
    ap.add_argument("-o", "--salida", help="ruta del .docx de salida (por defecto, junto al .md)")
    ap.add_argument("--sin-pdf", action="store_true", help="no convertir a PDF")
    a = ap.parse_args()

    md = Path(a.md).resolve()
    salida = Path(a.salida).resolve() if a.salida else md.with_suffix(".docx")
    meta, lineas = leer_md(md)

    doc = Document()
    configurar_documento(doc)
    with tempfile.TemporaryDirectory() as tmp:
        portada(doc, meta, tmp)
        cuerpo(doc, lineas, md.parent)
        doc.core_properties.author = meta.get("alumno", "").split("–")[0].strip()
        doc.core_properties.title = meta.get("titulo", "").replace("|", " ")
        doc.save(salida)
    print("Word:", salida)
    if not a.sin_pdf:
        pdf = a_pdf(salida)
        if pdf:
            print("PDF: ", pdf)


if __name__ == "__main__":
    sys.exit(main())
