"""Recorta el espacio vacío al final de capturas de consola (fondo negro).

Uso: python recortar.py carpeta_o_archivos...
Deja un margen de 14 px bajo la última línea con texto. Solo toca PNG.
"""
import sys
from pathlib import Path
from PIL import Image

MARGEN = 14
BARRA_TITULO = 32     # alto aproximado de la barra de título de la ventana
BARRA_DESPLAZ = 22    # ancho de la barra de desplazamiento a la derecha


def ultima_fila_con_texto(im):
    px = im.convert("RGB").load()
    w, h = im.size
    fondo = px[10, h - 5]
    for y in range(h - 3, BARRA_TITULO, -1):
        for x in range(2, w - BARRA_DESPLAZ, 2):
            r, g, b = px[x, y]
            if abs(r - fondo[0]) + abs(g - fondo[1]) + abs(b - fondo[2]) > 60:
                return y
    return None


def recortar(ruta):
    im = Image.open(ruta)
    y = ultima_fila_con_texto(im)
    if y is None:
        return
    alto = min(im.height, y + MARGEN)
    if alto < im.height - 8:
        im.crop((0, 0, im.width, alto)).save(ruta)
        print(f"{ruta.name}: {im.height} -> {alto} px")


for arg in sys.argv[1:]:
    p = Path(arg)
    for f in sorted(p.glob("*.png")) if p.is_dir() else [p]:
        recortar(f)
