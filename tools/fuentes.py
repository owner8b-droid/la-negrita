#!/usr/bin/env python3
"""Recorta las fuentes al alfabeto latino y las guarda en woff2.

    python3 tools/fuentes.py <carpeta con los TTF originales de Google Fonts>

Requiere fonttools y brotli. Permanent Marker no trae el signo ₡: los precios van
siempre en Big Shoulders Display o Public Sans, que sí lo traen.
"""
import io
import pathlib
import sys

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

DESTINO = pathlib.Path(__file__).resolve().parent.parent / "assets/fonts"
SIGNOS = [*range(0x20, 0x7F), *range(0xA0, 0x100), 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026, 0x20A1, 0x2248, 0x2212, 0x2044]
FUENTES = [
    ("BigShouldersDisplay.ttf", "big-shoulders-display-var.woff2", {"wght": (600, 900)}),
    ("PermanentMarker.ttf", "permanent-marker.woff2", None),
    ("PublicSans.ttf", "public-sans-var.woff2", {"wght": (400, 700)}),
]


def main(origen):
    for entrada, salida, ejes in FUENTES:
        f = TTFont(origen / entrada)
        o = Options()
        o.layout_features = ["kern", "liga", "case", "tnum", "lnum", "ccmp", "locl", "mark", "mkmk", "frac"]
        o.hinting = False
        o.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
        o.notdef_outline = True
        s = Subsetter(o)
        s.populate(unicodes=SIGNOS)
        s.subset(f)
        if ejes:  # primero el subset y después los ejes: al revés fonttools falla
            tmp = io.BytesIO()
            f.save(tmp)
            tmp.seek(0)
            f = instancer.instantiateVariableFont(TTFont(tmp), ejes)
        f.flavor = "woff2"
        f.save(DESTINO / salida)
        print(f"  {salida}  {(DESTINO / salida).stat().st_size // 1024}KB")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(pathlib.Path(sys.argv[1]))
