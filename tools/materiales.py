#!/usr/bin/env python3
"""Genera los materiales del sitio: acero cepillado, papel kraft y los paquetes envueltos.

    python3 tools/materiales.py

Requiere Pillow y numpy. Todo es procedural (sin fotos de stock): los productos que
todavía no tienen foto se muestran como un paquete de papel amarrado con mecate.
"""
import pathlib

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

RAIZ = pathlib.Path(__file__).resolve().parent.parent
TEX, CUT = RAIZ / "assets/tex", RAIZ / "assets/cut"
KRAFT = np.array([232, 211, 174], "float32")


def desenfoque(a, sx, sy):
    """Gaussiano por FFT: envuelve los bordes, así la textura se repite sin costura."""
    h, w = a.shape
    fy, fx = np.fft.fftfreq(h)[:, None], np.fft.rfftfreq(w)[None]
    g = np.exp(-2 * np.pi**2 * ((fx * sx) ** 2 + (fy * sy) ** 2))
    return np.fft.irfft2(np.fft.rfft2(a) * g, s=a.shape).astype("float32")


def norma(a):
    return (a - a.mean()) / (a.std() + 1e-6)


def guardar(a, ruta, q):
    ruta.parent.mkdir(parents=True, exist_ok=True)
    im = Image.fromarray(np.clip(a, 0, 255).astype("uint8"))
    im.save(ruta, "WEBP", quality=q, method=6, **({"alpha_quality": 88} if im.mode == "RGBA" else {}))
    print(f"  {ruta.relative_to(RAIZ)}  {im.size}  {ruta.stat().st_size // 1024}KB")


def acero(rng, n=480):
    grano = norma(desenfoque(rng.normal(size=(n, n)), 70, 0.55)) + 0.55 * norma(desenfoque(rng.normal(size=(n, n)), 14, 0.5))
    vetas = norma(desenfoque(rng.normal(size=(n, n)), 160, 5))
    v = grano * 4.2 + vetas * 2.6
    return np.stack([200 + v, 205 + v, 210 + v], -1)


def papel(rng, n=480):
    fibra = Image.new("L", (n * 3, n * 3), 128)
    d = ImageDraw.Draw(fibra)
    for _ in range(2600):
        x, y, t, l = *rng.uniform(0, n, 2), rng.uniform(0, np.pi), rng.uniform(5, 22)
        c = int(128 + rng.normal(0, 30))
        for ox in (0, n, 2 * n):
            for oy in (0, n, 2 * n):
                d.line([(x + ox, y + oy), (x + ox + l * np.cos(t), y + oy + l * np.sin(t))], fill=c, width=1)
    f = np.asarray(fibra.filter(ImageFilter.GaussianBlur(0.6)), "float32")[n : 2 * n, n : 2 * n] - 128
    nube = norma(desenfoque(rng.normal(size=(n, n)), 46, 46))
    grano = norma(desenfoque(rng.normal(size=(n, n)), 0.8, 0.8))
    v = f * 0.5 + nube * 2.4 + grano * 2.3
    return np.array([230, 214, 184]) + v[..., None] * np.array([1, 1, 0.92])


def pliegues(rng, w, h, n, alto, largo, caida):
    """Arrugas de papel: crestas cortas con filo, que se desvanecen hacia los lados."""
    yy, xx = np.mgrid[0:h, 0:w].astype("float32")
    wx, wy = (norma(desenfoque(rng.normal(size=(h, w)), 40, 40)) * 9 for _ in range(2))
    z = np.zeros((h, w), "float32")
    for _ in range(n):
        x0, y0, t = rng.uniform(0, w), rng.uniform(0, h), rng.uniform(0, np.pi)
        dx, dy = xx + wx - x0, yy + wy - y0
        d, s = -dx * np.sin(t) + dy * np.cos(t), dx * np.cos(t) + dy * np.sin(t)
        L, D = largo * rng.uniform(0.5, 1.5), caida * rng.uniform(0.6, 1.6)
        lado = np.where(d > 0, 1.0, rng.uniform(0.35, 0.8))  # un flanco cae más rápido que el otro
        z += rng.choice([-1, 1]) * alto * rng.uniform(0.3, 1.2) * np.exp(-np.abs(d) / (D * lado)) * np.exp(-((s / L) ** 2))
    return desenfoque(z, 1.1, 1.1)


def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mecate(lienzo, sombra, pts, ancho, rng):
    """Cuerda torcida: hebras cortas y oblicuas a lo largo de la curva."""
    pts = np.asarray(pts, "float32")
    seg = np.hypot(*np.diff(pts, axis=0).T)
    s = np.concatenate([[0], np.cumsum(seg)])
    n = int(s[-1] / 3.0)
    q = np.linspace(0, s[-1], n)
    P = np.stack([np.interp(q, s, pts[:, 0]), np.interp(q, s, pts[:, 1])], -1)
    T = np.gradient(P, axis=0)
    T /= np.hypot(T[:, 0], T[:, 1])[:, None] + 1e-6
    N = np.stack([-T[:, 1], T[:, 0]], -1)
    ds = ImageDraw.Draw(sombra)
    ds.line([tuple(p + [5, 8]) for p in P], fill=150, width=int(ancho * 1.25), joint="curve")
    d = ImageDraw.Draw(lienzo)
    d.line([tuple(p) for p in P], fill=(120, 88, 52, 255), width=int(ancho), joint="curve")
    tonos = [(214, 184, 136), (238, 214, 170), (196, 162, 112), (150, 114, 70)]
    for i in range(0, n, 2):
        c = tonos[(i // 2) % 4]
        j = rng.normal(0, 7)
        a = P[i] - N[i] * ancho * 0.46 - T[i] * ancho * 0.42
        b = P[i] + N[i] * ancho * 0.46 + T[i] * ancho * 0.42
        d.line([tuple(a), tuple(b)], fill=tuple(int(np.clip(v + j, 0, 255)) for v in c) + (255,), width=4)


def bezier(*p, n=60):
    t = np.linspace(0, 1, n)[:, None]
    p = [np.asarray(q, "float32") for q in p]
    while len(p) > 1:
        p = [a * (1 - t) + b * t for a, b in zip(p, p[1:])]
    return p[0]


def paquete(semilla, w=1200, h=860, a=520, b=350, n=5.0, rollo=False):
    rng = np.random.default_rng(semilla)
    yy, xx = np.mgrid[0:h, 0:w].astype("float32")
    cx, cy = w / 2, h / 2
    onda = norma(desenfoque(rng.normal(size=(h, w)), 34, 34))
    u, v = (xx - cx) / a, (yy - cy) / b
    if rollo:  # extremos recogidos, como un salchichón envuelto
        v = v / (1 - 0.30 * suave(0.70, 1.0, np.abs(u)))
    r = (np.abs(u) ** n + np.abs(v) ** n) ** (1 / n) + onda * 0.007
    dentro = np.clip((1 - r) * a / 1.6, 0, 1)
    H = (190 if rollo else 120) * np.sqrt(np.clip(1 - np.clip(r, 0, 1) ** (2.2 if rollo else 3.4), 0, 1))
    H += pliegues(rng, w, h, 46, 11, 190, 46) + pliegues(rng, w, h, 90, 4.2, 80, 17)
    # dobleces: solapas de papel con su escalón
    def escalon(x0, y0, x1, y1):
        d = ((xx - x0) * (y1 - y0) - (yy - y0) * (x1 - x0)) / np.hypot(x1 - x0, y1 - y0)
        return d + onda * 1.8
    d = escalon(cx - a, cy - b * 0.16, cx + a, cy + b * 0.02)
    H += 6 * suave(1.6, -1.6, d) + 3 * np.exp(-(((d + 5) / 5) ** 2))
    if not rollo:
        for lado, punta in ((-1, 0.50), (1, 0.54)):
            d1 = escalon(cx + lado * a * 1.04, cy - b * 1.04, cx + lado * a * punta, cy) * lado
            d2 = escalon(cx + lado * a * punta, cy, cx + lado * a * 1.04, cy + b * 1.04) * lado
            d = np.minimum(-d1, -d2)  # positivo dentro del triángulo de la solapa
            H += 7 * suave(-1.6, 1.6, d) + 3.4 * np.exp(-(((d - 5) / 5) ** 2))
    # el mecate aprieta el papel
    sx = [cx - a * 0.46, cx + a * 0.46] if rollo else [cx + a * 0.06]
    for x in sx:
        H -= (26 if rollo else 15) * np.exp(-(((xx - x - (yy - cy) * 0.03) / 24) ** 2))
    if not rollo:
        H -= 13 * np.exp(-(((yy - cy - (xx - cx) * 0.025) / 24) ** 2))
    gy, gx = np.gradient(H)
    nz = 1 / np.sqrt(1 + (gx * 0.95) ** 2 + (gy * 0.95) ** 2)
    luz = np.array([-0.46, -0.66, 0.78]) / np.linalg.norm([-0.46, -0.66, 0.78])
    dif = np.clip((-gx * 0.95 * luz[0] - gy * 0.95 * luz[1] + luz[2]) * nz, 0, 1.3)
    fibra = norma(desenfoque(rng.normal(size=(h, w)), 2.6, 0.7)) * 1.5 + norma(desenfoque(rng.normal(size=(h, w)), 0.7, 0.7)) * 1.6
    ao = 1 - 0.20 * suave(0.84, 1.0, r)
    tono = (0.50 + 0.70 * dif) * ao
    col = KRAFT * np.clip(tono, 0.01, None)[..., None] ** np.array([0.84, 1.0, 1.2]) + fibra[..., None] * np.array([1, 1, 0.9])
    col += (np.clip(dif - 0.86, 0, 1) * 130)[..., None]
    base = Image.fromarray(np.dstack([np.clip(col, 0, 255), dentro * 255]).astype("uint8"), "RGBA")
    cuerda, sombra = Image.new("RGBA", (w, h), (0, 0, 0, 0)), Image.new("L", (w, h), 0)
    g = 20
    for x in sx:
        L = b * (1.0 if rollo else 1.0) + 2
        mecate(cuerda, sombra, bezier((x - L * 0.03, cy - L), (x - 3, cy), (x + L * 0.03, cy + L)), g, rng)
    if not rollo:
        mecate(cuerda, sombra, bezier((cx - a - 2, cy - a * 0.025), (cx, cy), (cx + a + 2, cy + a * 0.025)), g, rng)
    X, Y = sx[0], cy
    esc = 0.72 if rollo else 1.0
    def rel(*p):
        return [(X + dx * esc, Y + dy * esc) for dx, dy in p]
    for curva in (rel((0, 0), (-210, -150), (-250, 40), (0, 4)), rel((0, 0), (200, -170), (262, 20), (0, 4)),
                  rel((0, 0), (-60, 90), (-120, 120), (-150, 205)), rel((0, 0), (70, 80), (90, 150), (160, 176))):
        mecate(cuerda, sombra, bezier(*curva), g * 0.92, rng)
    nudo = rel((-20, -8), (-4, -22), (16, -2), (14, 16))
    mecate(cuerda, sombra, bezier(*nudo), g * 1.5, rng)
    som = np.asarray(sombra.filter(ImageFilter.GaussianBlur(6)), "float32") / 255 * 0.55
    arr = np.asarray(base, "float32").copy()
    arr[..., :3] *= (1 - som)[..., None]
    base = Image.fromarray(arr.astype("uint8"), "RGBA")
    base.alpha_composite(cuerda)
    base = base.resize((w // 2, h // 2), Image.LANCZOS)
    return np.asarray(base.crop(base.getchannel("A").getbbox()))


if __name__ == "__main__":
    rng = np.random.default_rng(1954)
    guardar(acero(rng), TEX / "acero.webp", 62)
    guardar(papel(rng), TEX / "kraft.webp", 58)
    guardar(paquete(7), CUT / "paquete-a.webp", 80)
    guardar(paquete(21, a=440, b=372, n=4.4), CUT / "paquete-b.webp", 80)
    guardar(paquete(33, a=556, b=215, n=3.6, rollo=True), CUT / "paquete-rollo.webp", 80)
