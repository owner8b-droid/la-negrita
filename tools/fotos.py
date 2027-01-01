#!/usr/bin/env python3
"""Prepara las fotos del cliente para la web.

    python3 tools/fotos.py <carpeta de fotos> [--recortes <carpeta de PNG>]

Requiere Pillow y numpy. Hace cuatro cosas:
  1. Renombra a kebab-case (los originales traen ":" y ">", que rompen en web y git).
  2. Quita el tinte rosado del LED de las vitrinas (gray-world y, en los acercamientos, resta de magenta).
  3. Exporta WebP en dos anchos. Nunca agranda: los originales miden 960 px o menos.
  4. Limpia los recortes hechos con tools/recortar.swift y los exporta con transparencia.
"""
import argparse
import pathlib
import sys

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

RAIZ = pathlib.Path(__file__).resolve().parent.parent
IMG, CUT = RAIZ / "assets/img", RAIZ / "assets/cut"
MANIFIESTO = RAIZ / "js/data/fotos.js"
CALIDAD = 80

# nombre web: (archivo original, caja de recorte o None, fuerza del balance 0 a 1)
FOTOS = {
    "local": ("carniceria.jpg", None, 0),
    "vitrina": ("urnafrontal.jpg", None, 1),
    "verduleria-1": ("productos_verduleria.jpg", None, 0.3),
    "verduleria-2": ("servicios_verduleria.jpg", None, 0.3),
    "verduleria-3": ("verduleria_lateral.jpg", None, 0.3),
    "verduleria-4": ("verduleria_lateral_izq.jpg", None, 0.3),
    "cerdo-horneado-antes": ("antes>despues_cerdo_horneado.jpg", None, 0),
    "cerdo-horneado-despues": ("productos_cerdo_horneado.jpg", None, 0),
    "pierna-de-cerdo-cocida": ("productos_pierna_cocida.jpg", (40, 60, 920, 640), 0),
    "cerdo-adobado": ("productos_adobados_cerdo.jpg", (0, 130, 540, 790), 0.35),
    "mano-de-piedra-cocida": ("productos_manopiedra_cocida.jpg", (190, 0, 910, 540), 0),
    "carne-mechada-cocida": ("productos_carne_mechada_cocida.jpg", None, 0),
    "tortas-de-carne": ("productos_tortas_2.jpg", (60, 200, 940, 700), 0),
    "canal-cerdo": ("canales_cerdo.jpg", (60, 0, 660, 540), 0.3),
    # recortes de la vitrina: fotos reales, chicas, para las bandejas
    "salchichas": ("urna_ladoizq_hd.jpg", (516, 92, 730, 256), 1),
    "salchichon": ("urnaizqlat.jpg", (62, 520, 462, 720), 1),
    "grasa-de-cerdo": ("urnamanteca.jpg", (70, 204, 560, 430), 1),
    "posta-de-cerdo": ("urna_central_piernas.jpg", (216, 484, 620, 680), 1),
}

# Acercamientos a la vitrina: cuánto magenta se quita de r, se suma a g y se quita de b; y el tono final
CALIDAS = {
    "salchichas": ((0.15, 0.35, 0.95), (1.06, 0.98, 0.78)),
    "salchichon": ((0.5, 0.35, 1.0), (1.05, 1.0, 0.72)),
    "grasa-de-cerdo": ((0.55, 0.35, 1.0), (1.05, 1.0, 0.84)),
    "posta-de-cerdo": ((0.35, 0.35, 1.0), (1.06, 0.98, 0.82)),
}

# nombre web: (PNG recortado, polígonos que se borran, polígono que se conserva, giro, balance)
RECORTES = {
    "tomahawk": ("tomahawk_calidad", [
        [(0, 150), (106, 186), (74, 221), (55, 243), (50, 286), (64, 297), (62, 320), (56, 345), (44, 366), (31, 395), (18, 430), (14, 470), (15, 510), (20, 545), (28, 577), (0, 610)],
        [(961, 455), (936, 482), (949, 520), (952, 562), (944, 596), (930, 616), (961, 628)],
    ], None, 0, 0),
    "tomahawk-hueso": ("tomahawkindividual", [], [
        (194, 243), (206, 234), (222, 234), (236, 258), (250, 290), (264, 322), (277, 352), (288, 392), (298, 432), (308, 450), (330, 444), (352, 439), (370, 441), (388, 453), (410, 475), (430, 499), (446, 531), (462, 560), (481, 585), (500, 607), (507, 640), (512, 690), (516, 740), (516, 790), (510, 815), (480, 834), (440, 849), (400, 857), (350, 863), (300, 861), (264, 851), (235, 830), (213, 809), (216, 790), (210, 771), (191, 755), (177, 735), (174, 712), (169, 695), (180, 680), (199, 673), (215, 661), (233, 649), (244, 637), (241, 600), (242, 560), (247, 528), (256, 500), (263, 478), (255, 440), (247, 402), (235, 370), (223, 338), (213, 300), (201, 268)], 0, 0),
    "lomito": ("cortes_sellado_lomo_lat", [
        [(0, 0), (960, 0), (960, 720), (800, 720), (800, 470), (792, 430), (778, 380), (740, 300), (700, 262), (620, 236), (500, 226), (400, 236), (310, 262), (262, 300), (244, 350), (252, 396), (280, 430), (296, 480), (300, 720), (0, 720)],
    ], None, 0, 0),
    "lomo-entero": ("cortes_lomo_entero", [
        [(0, 0), (190, 0), (190, 90), (112, 240), (112, 318), (150, 338), (166, 352), (232, 338), (330, 332), (400, 346), (462, 353), (560, 372), (640, 367), (722, 374), (800, 387), (870, 397), (919, 399), (915, 360), (906, 300), (902, 200), (884, 126), (870, 96), (870, 0), (961, 0), (961, 721), (0, 721)],
    ], None, 0, 0.5),
    "churrasco": ("corteschurras", [
        [(-2, -2), (722, -2), (722, 74), (640, 30), (520, 11), (380, 4), (240, 12), (120, 44), (42, 112), (0, 210)],
        [(-2, 392), (8, 430), (13, 480), (7, 522), (-2, 560)],
        [(0, 520), (120, 556), (300, 560), (500, 556), (690, 520), (722, 500), (722, 660), (0, 660)],
    ], None, 0, 0),
    "delmonico": ("cortesdelmonico", [
        [(-2, -2), (722, -2), (722, 200), (566, 190), (548, 172), (525, 177), (430, 181), (345, 167), (300, 174), (262, 191), (226, 209), (193, 237), (173, 266), (150, 268), (-2, 268)],
    ], None, 0, 0),
    "alvacio": ("cortes_alvacio_lomo", [
        [(478, 722), (488, 692), (512, 652), (560, 640), (600, 618), (640, 606), (700, 616), (962, 606), (962, 722)],
    ], None, 0, 0.35),
    "mano-de-piedra": ("cortesmanodepie", [
        [(-2, -2), (722, -2), (722, 20), (470, 14), (400, 8), (330, 16), (-2, 60)],
        [(-2, 962), (-2, 930), (190, 944), (380, 952), (600, 940), (722, 900), (722, 962)],
    ], None, -90, 0),
    "costilla-de-res": ("cortes_costillas_res", [
        [(722, 60), (708, 140), (713, 260), (705, 340), (714, 470), (706, 600), (713, 700), (702, 800), (709, 900), (688, 962), (722, 962)],
    ], None, 0, 0),
    "cerdo-horneado": ("productos_cerdo_horneado", [], None, 0, 0),
    "pierna-de-cerdo-cocida": ("productos_pierna_cocida", [], None, 0, 0),
    "mano-de-piedra-cocida": ("productos_manopiedra_cocida", [
        [(664, 30), (700, 66), (728, 110), (742, 160), (766, 220), (792, 268), (806, 306), (900, 330), (900, 60), (700, -2)],
    ], None, 0, 0),
    "carne-mechada-cocida": ("productos_carne_mechada_cocida", [], None, 0, 0),
    "tortas-de-carne": ("productos_tortas_2", [], None, 0, 0),
    # pieza larga para la demostración de corte ("Cortamos a su gusto")
    "lomo-para-cortar": ("cortes_lomo_completo_2", [], [
        (142, 216), (166, 202), (250, 206), (330, 213), (430, 216), (560, 213), (608, 197), (654, 182), (700, 186), (723, 166), (732, 147), (762, 130), (850, 114), (960, 114), (1008, 126), (1034, 138), (1048, 200), (1054, 262), (1046, 340), (1040, 400), (1028, 458), (980, 480), (930, 488), (880, 494), (830, 498), (760, 507), (690, 493), (610, 498), (560, 508), (480, 518), (420, 533), (350, 558), (280, 588), (210, 612), (160, 622), (128, 632), (102, 634), (78, 600), (56, 588), (64, 560), (60, 500), (46, 460), (60, 400), (84, 340), (113, 300), (132, 250)], 0, 0),
}

# los mismos recortes, girados para colgarlos del riel ("Los cortes de la casa")
COLGADOS = {"lomito": 84, "lomo-entero": -94, "churrasco": -86}


def a_lineal(a):
    a = a / 255.0
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def a_srgb(a):
    a = np.clip(a, 0, 1)
    return (np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055) * 255).round().astype("uint8")


def balance(im, fuerza):
    """Gray-world sobre los píxeles menos saturados, más un ajuste leve de contraste."""
    if not fuerza:
        return im
    a = a_lineal(np.asarray(im.convert("RGB")).astype("float32"))
    media, mx, mn = a.mean(-1), a.max(-1), a.min(-1)
    sat = (mx - mn) / (mx + 1e-6)
    neutros = a[(media > 0.03) & (media < 0.8) & (sat < np.quantile(sat, 0.45))]
    med = neutros.mean(0)
    a = a * (1 + (np.clip(med.mean() / med, 0.55, 1.9) - 1) * fuerza)
    luz = (a * [0.2126, 0.7152, 0.0722]).sum(-1, keepdims=True)
    a = luz + (a - luz) * (1 + 0.08 * fuerza)
    lo, hi = np.quantile(luz, 0.005) * 0.6 * fuerza, np.quantile(luz, 0.995)
    hi = 1 + (hi - 1) * fuerza
    return Image.fromarray(a_srgb((a - lo) / (hi - lo + 1e-6) * (1 - 0.03 * fuerza)))


def quitar_magenta(im, fuerza, tono):
    """El LED de la vitrina sube rojo y azul a la vez: se resta lo que comparten sobre el verde."""
    a = a_lineal(np.asarray(im.convert("RGB")).astype("float32"))
    luz = (a * [0.2126, 0.7152, 0.0722]).sum(-1, keepdims=True)
    magenta = np.clip(np.minimum(a[..., 0], a[..., 2]) - a[..., 1], 0, None)[..., None]
    a = (a + magenta * np.array([-fuerza[0], fuerza[1], -fuerza[2]])) * tono
    nueva = (a * [0.2126, 0.7152, 0.0722]).sum(-1, keepdims=True)
    return Image.fromarray(a_srgb(a * (luz / (nueva + 1e-6)) ** 0.9))


def exportar(im, destino, nombre, anchos, **kw):
    destino.mkdir(parents=True, exist_ok=True)
    hechos = []
    for w in sorted({min(w, im.width) for w in anchos}):
        out = im if w == im.width else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        ruta = destino / f"{nombre}-{w}.webp"
        out.save(ruta, "WEBP", quality=CALIDAD, method=6, **kw)
        hechos.append(f"{w}x{out.height} {ruta.stat().st_size // 1024}KB")
    print(f"  {nombre:<26}", " · ".join(hechos))


def mascara(tam, poligono, escala=3, radio=3.0):
    """Polígono suavizado: el desenfoque y el umbral redondean los vértices."""
    m = Image.new("L", (tam[0] * escala, tam[1] * escala), 0)
    ImageDraw.Draw(m).polygon([(x * escala, y * escala) for x, y in poligono], fill=255)
    m = m.filter(ImageFilter.GaussianBlur(radio * escala)).point(lambda v: 255 if v > 127 else 0)
    return m.filter(ImageFilter.GaussianBlur(0.7 * escala)).resize(tam, Image.LANCZOS)


def recorte(origen, borrar, conservar, giro, fuerza):
    im = Image.open(origen).convert("RGBA")
    alfa = im.getchannel("A")
    if conservar:
        alfa = mascara(im.size, conservar)
        # el color bajo el borde viene de la foto original, no del PNG ya recortado
    for p in borrar:
        alfa = ImageChops.subtract(alfa, mascara(im.size, p, radio=2.0))
    rgb = balance(im.convert("RGB"), fuerza)
    # muerde 1 px el borde para que no quede un halo del fondo
    alfa = alfa.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.6))
    rgb.putalpha(alfa)
    if giro:
        rgb = rgb.rotate(giro, expand=True, resample=Image.BICUBIC)
    return rgb.crop(rgb.getchannel("A").point(lambda v: 255 if v > 12 else 0).getbbox())


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("fotos", type=pathlib.Path)
    ap.add_argument("--recortes", type=pathlib.Path, help="PNG de tools/recortar.swift")
    args = ap.parse_args()
    if not args.fotos.is_dir():
        sys.exit(f"No existe la carpeta {args.fotos}")
    print("Fotos →", IMG.relative_to(RAIZ))
    for nombre, (archivo, caja, fuerza) in FOTOS.items():
        im = ImageOps.exif_transpose(Image.open(args.fotos / archivo)).convert("RGB")
        im = balance(im, fuerza)  # antes de recortar: el balance mira toda la foto
        im = im.crop(caja) if caja else im
        if nombre in CALIDAS:
            im = quitar_magenta(im, *CALIDAS[nombre])
        exportar(im, IMG, nombre, (600, 1200))
    if args.recortes:
        print("Recortes →", CUT.relative_to(RAIZ))
        for nombre, (png, borrar, conservar, giro, fuerza) in RECORTES.items():
            origen = args.recortes / f"{png}.png"
            if conservar:  # la máscara la pone el polígono: usar la foto completa
                origen = args.fotos / f"{png}.jpg"
            exportar(recorte(origen, borrar, conservar, giro, fuerza), CUT, nombre, (480, 1000), alpha_quality=90)
            if nombre in COLGADOS:
                exportar(recorte(origen, borrar, conservar, COLGADOS[nombre], fuerza), CUT, f"{nombre}-colgado", (300, 1000), alpha_quality=90)
    manifiesto()


def manifiesto():
    """js/data/fotos.js: qué anchos hay de cada foto y su proporción. Un recorte gana sobre la foto."""
    fotos = {}
    for carpeta in (IMG, CUT):
        for ruta in sorted(carpeta.glob("*-*.webp")):
            nombre, _, ancho = ruta.stem.rpartition("-")
            if not ancho.isdigit():
                continue
            with Image.open(ruta) as im:
                ficha = fotos.setdefault((carpeta.name, nombre), {"anchos": [], "w": 0, "h": 0})
                ficha["anchos"].append(int(ancho))
                if im.width > ficha["w"]:
                    ficha["w"], ficha["h"] = im.size
    lineas = ["// Generado por tools/fotos.py: no editar a mano.", "// clave del catálogo → carpeta, anchos disponibles y medida real", "export const FOTOS = {"]
    for clave in sorted({n for _, n in fotos}):
        carpeta = "cut" if ("cut", clave) in fotos else "img"
        f = fotos[(carpeta, clave)]
        lineas.append(f'  "{clave}": {{ dir: "{carpeta}", anchos: {sorted(f["anchos"])}, w: {f["w"]}, h: {f["h"]} }},')
    lineas += ["};", "", "// Las que además tienen la foto completa, con su fondo (polaroids)", "export const COMPLETAS = {"]
    for carpeta, clave in sorted(fotos):
        if carpeta == "img" and ("cut", clave) in fotos:
            f = fotos[(carpeta, clave)]
            lineas.append(f'  "{clave}": {{ dir: "img", anchos: {sorted(f["anchos"])}, w: {f["w"]}, h: {f["h"]} }},')
    MANIFIESTO.write_text("\n".join([*lineas, "};", ""]), encoding="utf-8")
    print("Manifiesto →", MANIFIESTO.relative_to(RAIZ), len(fotos), "archivos")


if __name__ == "__main__":
    main()
