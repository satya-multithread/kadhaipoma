"""Generates components/astroGlyphs.ts and a preview sheet. Run: python3 scripts/astro-glyphs.py components/astroGlyphs.ts /tmp/preview.html"""
import math, json, sys

def c(cx, cy, r):
    return f"M{cx-r:.2f} {cy:.2f}a{r} {r} 0 1 0 {2*r} 0a{r} {r} 0 1 0 {-2*r} 0"

def ell(cx, cy, rx, ry, deg):
    t = math.radians(deg)
    x1, y1 = cx - rx*math.cos(t), cy - rx*math.sin(t)
    x2, y2 = cx + rx*math.cos(t), cy + rx*math.sin(t)
    return f"M{x1:.2f} {y1:.2f}A{rx} {ry} {deg} 1 0 {x2:.2f} {y2:.2f}A{rx} {ry} {deg} 1 0 {x1:.2f} {y1:.2f}"

def rays(cx, cy, r1, r2, n, off=0):
    out = []
    for i in range(n):
        a = math.radians(off + i*360/n)
        out.append(f"M{cx+r1*math.cos(a):.2f} {cy+r1*math.sin(a):.2f}L{cx+r2*math.cos(a):.2f} {cy+r2*math.sin(a):.2f}")
    return "".join(out)

def petals(cx, cy, r0, r1, n, w, off=-90):
    out = []
    for i in range(n):
        a = math.radians(off + i*360/n)
        ax, ay = math.cos(a), math.sin(a); px, py = -ay, ax
        sx, sy = cx+ax*r0, cy+ay*r0; tx, ty = cx+ax*r1, cy+ay*r1
        mx, my = cx+ax*(r0+r1)/2, cy+ay*(r0+r1)/2
        out.append(f"M{sx:.2f} {sy:.2f}Q{mx+px*w:.2f} {my+py*w:.2f} {tx:.2f} {ty:.2f}Q{mx-px*w:.2f} {my-py*w:.2f} {sx:.2f} {sy:.2f}Z")
    return "".join(out)

def ring_dots(cx, cy, r, n, off=0):
    return [(round(cx+r*math.cos(math.radians(off+i*360/n)),2), round(cy+r*math.sin(math.radians(off+i*360/n)),2)) for i in range(n)]

def spiral(cx, cy, turns, r_end, steps=60):
    pts = []
    for i in range(steps+1):
        t = i/steps
        a = t*turns*2*math.pi
        r = 1.0 + t*(r_end-1.0)
        pts.append((cx+r*math.cos(a), cy+r*math.sin(a)))
    return "M" + "L".join(f"{x:.2f} {y:.2f}" for x, y in pts), pts[-1]

def foot(cx, cy, deg):
    # sole + heel as one rotated ellipse, five toe dots ahead of it
    t = math.radians(deg)
    d = []
    toes = []
    ux, uy = math.cos(t), math.sin(t)     # forward
    px, py = -uy, ux
    for k, (fw, side) in enumerate([(3.3, -1.1), (3.6, -0.3), (3.5, 0.45), (3.2, 1.1), (2.7, 1.6)]):
        toes.append((round(cx+ux*fw+px*side, 2), round(cy+uy*fw+py*side, 2)))
    return ell(cx, cy, 2.3, 1.35, deg), toes

G = {}
D = {}  # filled dots

# ───── Rasis ─────
G['mesham'] = "M9 10Q12 8 15 10L14 17Q12 19 10 17Z" "M9 10C5 9 4 5 7 4C9 3.5 10 6 8 7" "M15 10C19 9 20 5 17 4C15 3.5 14 6 16 7"
D['mesham'] = [(10.6, 12.4), (13.4, 12.4)]
G['rishabam'] = "M8 9Q12 7 16 9L15 15Q12 19 9 15Z" "M8 9C5.5 9 4.5 6.5 5 4" "M16 9C18.5 9 19.5 6.5 19 4" "M8.2 10.5L5.2 11.8L8.6 12.6" "M15.8 10.5L18.8 11.8L15.4 12.6"
D['rishabam'] = [(10.6, 11.8), (13.4, 11.8), (11, 15.6), (13, 15.6)]
G['mithunam'] = c(8, 5.5, 2) + c(16, 5.5, 2) + "M5 20.5L5.5 12Q8 9.6 10.5 12L11 20.5" "M13 20.5L13.5 12Q16 9.6 18.5 12L19 20.5" "M10.6 14.2L13.4 14.2"
G['kadagam'] = "M6 13.5Q12 7.5 18 13.5Q12 18.5 6 13.5Z" "M7.6 11L5.2 7.6M5.2 7.6C3.2 6.6 3.6 3.8 5.7 4.2M5.2 7.6C6.8 6.6 7.3 4.6 5.7 4.2" "M16.4 11L18.8 7.6M18.8 7.6C20.8 6.6 20.4 3.8 18.3 4.2M18.8 7.6C17.2 6.6 16.7 4.6 18.3 4.2" "M7 14.6L4 16.6M8.6 16L6.6 19M17 14.6L20 16.6M15.4 16L17.4 19"
D['kadagam'] = [(10.6, 11.6), (13.4, 11.6)]
G['simmam'] = c(12, 13, 4.2) + petals(12, 13, 4.6, 8.4, 10, 1.6) + "M11 14.8L12 15.8L13 14.8"
D['simmam'] = [(10.5, 12.3), (13.5, 12.3)]
G['kanni'] = c(12, 4.6, 2) + "M12 6.8Q9.6 8 9.6 11L8 20.5L16 20.5L14.4 11Q14.4 8 12 6.8Z" "M14.2 8.6L10.2 14.6" "M10 10.4L7.2 12.2L6 10.8" "M4.2 10.8Q5.6 12.4 7 10.8" "M5.6 10.1Q4.9 8.9 5.6 7.8Q6.3 8.9 5.6 10.1Z"
G['thulam'] = "M12 4L12 20M8 20L16 20M4.5 7L19.5 7" "M4.5 7L2.5 13M4.5 7L6.5 13M2.5 13Q4.5 16 6.5 13Z" "M19.5 7L17.5 13M19.5 7L21.5 13M17.5 13Q19.5 16 21.5 13Z"
D['thulam'] = [(12, 4)]
G['viruchigam'] = ell(8, 15, 3, 2, 0) + "M10.9 14.5Q15 14 17 11Q18.6 8 16.5 6Q14.6 4.6 13.5 6.5M13.5 6.5L12.4 8.1M13.5 6.5L15.2 7.4" "M5.4 14L3.6 11.4M3.6 11.4Q2 10 3.2 8.6M3.6 11.4Q5.1 10.2 4.4 8.8" "M7 16.9L5.6 19.6M8.6 17L8.2 20M10.1 16.5L11.2 19.2"
D['viruchigam'] = [(6.6, 14.4)]
G['dhanusu'] = "M7 3.5Q16 12 7 20.5M7 3.5L7 20.5M3 12L20.5 12M17.5 9.5L20.5 12L17.5 14.5M3 12L1.8 10.4M3 12L1.8 13.6"
G['magaram'] = "M2 12L9 10.4Q15 9.4 18 11.4Q21 13.8 22 17.4M2 12L9 13.6Q14 14.6 17 13.6" "M8 13.6L7 16.4M14 14.1L15 16.8M10.4 10.2L11.2 9M13 9.8L13.8 8.6M15.6 10.1L16.4 8.9"
D['magaram'] = [(6.6, 11.3)]
G['kumbam'] = "M9 4.5L15 4.5M10 4.5Q10 8 8 9Q3.8 12 5.8 17Q8 20.5 12 20.5Q16 20.5 18.2 17Q20.2 12 16 9Q14 8 14 4.5" "M6.6 13.4Q9.3 12.2 12 13.4T17.4 13.4"
G['meenam'] = "M4 8Q10 3 16 8Q10 13 4 8ZM16 8L19.5 5.4L19.5 10.6Z" "M20 16Q14 11 8 16Q14 21 20 16ZM8 16L4.5 13.4L4.5 18.6Z"
D['meenam'] = [(7, 7.4), (17, 15.4)]

# ───── Nakshatras ─────
G['ashwini'] = "M7 20.5L8 13Q7 9 10 6L12 2.8L13 5.4Q17 6 19 10L20 12.4Q19.5 14 17.5 13.5L14.5 12Q13 15 15 20.5" "M10 6Q8 8.2 7.6 11.4M9 7.6Q7.2 9 6.8 12"
D['ashwini'] = [(14.6, 8.4)]
G['bharani'] = "M2.5 20.5L21.5 20.5M3.5 20.5Q3.5 15.5 7 15.5Q8.4 15.5 8.4 20.5M15.6 20.5Q15.6 15.5 17 15.5Q20.5 15.5 20.5 20.5" "M12 19.6Q9.4 17.4 11.2 14.2Q11.6 15.8 12.6 16Q12.2 14.4 13.4 13.2Q15 16.4 12 19.6Z" "M6.5 12.5L17.5 12.5Q17.5 6.5 12 5.6Q6.5 6.5 6.5 12.5ZM9.8 5.9L9.8 4.2L14.2 4.2L14.2 5.9"
G['krittika'] = "M12 2Q16.4 6 12 10Q7.6 6 12 2ZM12 10L12 21.5M9.6 11L14.4 11" "M12 4.6L12 7.4"
G['rohini'] = "M3.5 8.5L17 8.5L16 13.5L4.5 13.5Z" "M17 10.6L22 10.6" + c(7.5, 17, 2.7) + c(14, 17, 2.7) + "M6 8.5L6 13.5M10.2 8.5L10.2 13.5M14.2 8.5L14 13.5"
D['rohini'] = [(7.5, 17), (14, 17)]
G['mrigashira'] = "M9 11Q12 9 15 11L13.5 18Q12 20 10.5 18Z" "M9.5 10L7 5M8 7L5 6M7 5L6.6 2.5" "M14.5 10L17 5M16 7L19 6M17 5L17.4 2.5" "M9 11.6L6 11M15 11.6L18 11"
D['mrigashira'] = [(10.8, 12.8), (13.2, 12.8), (12, 17.4)]
G['ardra'] = "M12 3Q18 11 18 15A6 6 0 0 1 6 15Q6 11 12 3Z" "M9 15Q9 17.8 11 18.4"
G['punarvasu'] = "M4.5 3Q12.5 12 4.5 21M4.5 3L4.5 21" "M13 9.5L18 7.6L21 16.4L16 18.3Z" "M14.6 8.9L12.8 3.6M17.2 8L16 2.8M12 4.6L12.8 3.6L13.9 4.2M15.2 3.9L16 2.8L17.1 3.5"
G['pushya'] = c(12, 12, 2.6) + petals(12, 12, 3.2, 9, 8, 2.4)
D['pushya'] = [(12, 12)]
_sp, _end = spiral(12, 13.5, 2.15, 7.5)
G['ashlesha'] = _sp + c(round(_end[0], 2), round(_end[1]-1.2, 2), 1.5) + f"M{_end[0]+1.2:.2f} {_end[1]-2.2:.2f}L{_end[0]+2.8:.2f} {_end[1]-3.2:.2f}"
G['magha'] = "M5 12.5L19 12.5M7 12.5L7 20.5M17 12.5L17 20.5M5.5 16L18.5 16" "M8 12.5L8 6Q12 2.6 16 6L16 12.5" "M5 12.5L5 9.5M19 12.5L19 9.5"
D['magha'] = [(12, 2.6)]
G['purva_phalguni'] = "M3 3.5L21 3.5M6.5 3.5L7.5 15M17.5 3.5L16.5 15M6.5 15Q12 18.6 17.5 15M7.4 15L16.6 15"
G['uttara_phalguni'] = "M2.5 11.5L15 11.5L21.5 7L9 7Z" "M2.5 11.5L2.5 17.5M15 11.5L15 17.5M21.5 7L21.5 13M9 7L9 9.4" "M2.5 13.4L15 13.4L21.5 8.9"
G['hasta'] = "M8 21L7 16L4.2 12.2Q4.5 10.6 6 11.2L8.5 13.5L8.5 5Q9.75 3.6 11 5L11 11L11 3.8Q12.25 2.4 13.5 3.8L13.5 11L13.5 5Q14.75 3.6 16 5L16 12L16 7.5Q17.25 6.2 18.5 7.5L18.5 15Q18.5 19 16 21Z"
G['chitra'] = "M7 4L17 4L21 9L12 21L3 9Z" "M3 9L21 9M7 4L10 9L12 21M17 4L14 9L12 21M10 9L12 4L14 9"
G['swati'] = "M5 20.5L19 20.5M12 20.5Q11 14 13 9Q14 6 13 3.5" "M12.3 15.4Q7 13.4 6 9.2Q10 9.7 12.3 15.4Z" "M12.8 11Q17 10 18.6 6Q14.6 6.5 12.8 11Z"
G['vishakha'] = "M5 21L5 9.5M19 21L19 9.5M5 9.5Q12 1.5 19 9.5M5 11.5L19 11.5" "M6.6 11.5L7.6 14L8.6 11.5M10.4 11.5L11.4 14.4L12.4 11.5M13.6 11.5L14.6 14.4L15.6 11.5M17.2 11.5L17.8 13.4L18.4 11.5" "M3.5 21L6.5 21M17.5 21L20.5 21"
G['anuradha'] = "M12 4.5Q15.2 10 12 16Q8.8 10 12 4.5Z" "M12 16Q6 14 4.5 8.4Q10 9.4 12 16Z" "M12 16Q18 14 19.5 8.4Q14 9.4 12 16Z" "M12 16Q5 17.6 2.5 13.4M12 16Q19 17.6 21.5 13.4" "M5.5 19.8Q8.75 18.6 12 19.8T18.5 19.8"
G['jyeshtha'] = "M3 12Q5.25 10.5 7.5 12Q9.75 10.5 12 12Q14.25 10.5 16.5 12Q18.75 10.5 21 12" "M3 12Q4 4.2 12 3.2Q20 4.2 21 12M12 3.2L12 1.8M12 3.2Q9 6 7.5 12M12 3.2Q15 6 16.5 12" "M12 12L12 19.2Q12 21.2 10.2 21.2Q8.6 21.2 8.6 19.6"
G['mula'] = "M9 2.8L10 9M12 2.4L12 9M15 2.8L14 9M9 9L15 9M9 10.6L15 10.6" "M10 10.6Q8 15 4.6 20M11 10.6Q10 16 9 21.4M12 10.6L12 21.6M13 10.6Q14 16 15 21.4M14 10.6Q16 15 19.4 20" "M6.6 17.4L4.6 17M17.4 17.4L19.4 17"
G['purva_ashadha'] = "M12 16L3.5 8Q12 1 20.5 8Z" "M12 16L7.6 4.6M12 16L12 3.6M12 16L16.4 4.6M12 16L12 21.6" + c(12, 16, 1.1)
G['uttara_ashadha'] = "M5.5 20.5Q6.4 9.4 18.6 3.6Q10.4 11 10 20.5Z" "M5.6 17.6L10 17.6"
G['shravana'] = ell(5.2, 16.4, 1.9, 3.3, -8) + ell(12, 13.4, 1.9, 3.3, 0) + ell(18.8, 16.4, 1.9, 3.3, 8)
D['shravana'] = [(3.7, 11.6), (5.2, 11.0), (6.6, 11.5), (10.5, 8.5), (12, 7.9), (13.5, 8.5), (17.4, 11.5), (18.8, 11.0), (20.3, 11.6)]
G['dhanishta'] = "M5 7.5Q12 5.5 19 7.5Q21 12 19 16.5Q12 18.5 5 16.5Q3 12 5 7.5Z" + ell(5, 12, 1.5, 4.5, 0) + ell(19, 12, 1.5, 4.5, 0) + "M7 7.2L9.4 16.9L11.8 6.6L14.2 17.4L16.6 6.9L18 16.6"
G['shatabhisha'] = c(12, 12, 5.4)
D['shatabhisha'] = ring_dots(12, 12, 8.6, 12, -90)
G['purva_bhadrapada'] = "M12 2L14 5L14 15.5L10 15.5L10 5Z" "M12 4.4L12 14M7 15.5L17 15.5M12 15.5L12 20" + c(12, 21, 1)
G['uttara_bhadrapada'] = "M2.5 17Q5.5 15 8.5 17T14.5 17T20.5 17M2.5 20.5Q5.5 18.5 8.5 20.5T14.5 20.5T20.5 20.5" "M8.6 15.2Q8 11 12 10Q16 9 15 6Q14 4.2 12 4.6" + ell(11, 4.9, 1.6, 1.1, -10) + "M9.5 4.9L8 4.2M9.5 5.1L8.1 5.9"
G['revati'] = "M3 12Q11 4 18 12Q11 20 3 12ZM18 12L22 8.2L22 15.8Z" "M10 8Q12 5.8 13.4 8.4M8.2 9.4Q9.8 12 8.2 14.6"
D['revati'] = [(6.4, 11)]

ts = ["/** Generated line icons (24×24) for the 12 rasis and 27 nakshatras. Original drawings; see docs/ASTRO_SYMBOLS.md. */",
      "export interface Glyph {\n  /** Stroked paths. */\n  d: string;\n  /** Small filled dots: eyes, stars, hubs. */\n  dots: [number, number][];\n}\n",
      "export const GLYPHS: Record<string, Glyph> = {"]
for k, d in G.items():
    ts.append(f"  {k}: {{ d: {json.dumps(d)}, dots: {json.dumps([list(p) for p in D.get(k, [])])} }},")
ts.append("};\n")
open(sys.argv[1], "w").write("\n".join(ts))

cells = []
for k, d in G.items():
    dots = "".join(f'<circle cx="{x}" cy="{y}" r="0.95" fill="#6B1E33"/>' for x, y in D.get(k, []))
    cells.append(f'<div><svg viewBox="0 0 24 24" width="72" height="72"><path d="{d}" fill="none" stroke="#6B1E33" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>{dots}</svg>'
                 f'<svg viewBox="0 0 24 24" width="20" height="20"><path d="{d}" fill="none" stroke="#7A5A1C" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>{dots.replace("#6B1E33","#7A5A1C")}</svg><p>{k}</p></div>')
open(sys.argv[2], "w").write('<html><body style="background:#FAF7F2;font:12px sans-serif;display:grid;grid-template-columns:repeat(7,110px);gap:10px;padding:10px">' + "".join(cells) + "</body></html>")
print(len(G))
