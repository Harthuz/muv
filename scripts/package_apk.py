"""Monta o APK sem aapt2: manifesto e recursos binários, ícones e zip alinhado."""
import struct, zipfile, io, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
from PIL import Image, ImageDraw

OUT = sys.argv[1]
HTML = sys.argv[2]
DEX = sys.argv[3]

PKG = "com.hernandes.muv"
ANDROID_NS = "http://schemas.android.com/apk/res/android"
A = dict(theme=0x01010000, label=0x01010001, icon=0x01010002, name=0x01010003, exported=0x01010010,
         configChanges=0x0101001f, minSdkVersion=0x0101020c, targetSdkVersion=0x01010270,
         versionCode=0x0101021b, versionName=0x0101021c, allowBackup=0x01010280, usesCleartextTraffic=0x010104ec,
         hardwareAccelerated=0x010102d3, roundIcon=0x0101052c, drawable=0x01010199)
T_REF, T_STR, T_DEC, T_BOOL, T_HEX, T_COLOR = 0x01, 0x03, 0x10, 0x12, 0x11, 0x1c

def pad4(b):
    return b + b"\0" * ((4 - len(b) % 4) % 4)

def strpool(strings, utf8=False):
    data = b""; offs = []
    for s in strings:
        offs.append(len(data))
        if utf8:
            e = s.encode("utf-8"); assert len(s) < 128 and len(e) < 128
            data += bytes([len(s), len(e)]) + e + b"\0"
        else:
            e = s.encode("utf-16-le")
            data += struct.pack("<H", len(s)) + e + b"\0\0"
    data = pad4(data)
    hs = 28
    start = hs + 4 * len(strings)
    body = b"".join(struct.pack("<I", o) for o in offs) + data
    return struct.pack("<HHIIIIII", 0x0001, hs, hs + len(body), len(strings), 0,
                       0x100 if utf8 else 0, start, 0) + body

# ---------- resources ----------
RID_LAUNCHER = 0x7f010000
RID_FG = 0x7f010001

manifest = ("manifest", [("versionCode", T_DEC, 6), ("versionName", T_STR, "2.2.0")], [
    ("uses-sdk", [("minSdkVersion", T_DEC, 24), ("targetSdkVersion", T_DEC, 34)], []),
    ("uses-permission", [("name", T_STR, "android.permission.INTERNET")], []),
    ("uses-permission", [("name", T_STR, "android.permission.RECORD_AUDIO")], []),
    ("application", [("label", T_STR, "Muv"), ("icon", T_REF, RID_LAUNCHER), ("roundIcon", T_REF, RID_LAUNCHER),
                     ("allowBackup", T_BOOL, -1), ("usesCleartextTraffic", T_BOOL, -1), ("hardwareAccelerated", T_BOOL, -1),
                     ("theme", T_REF, 0x01030241)], [  # Theme.Material.Light.NoActionBar
        ("activity", [("name", T_STR, PKG + ".MainActivity"), ("exported", T_BOOL, -1),
                      ("configChanges", T_HEX, 0x0DB0)], [
            ("intent-filter", [], [
                ("action", [("name", T_STR, "android.intent.action.MAIN")], []),
                ("category", [("name", T_STR, "android.intent.category.LAUNCHER")], []),
            ])
        ])
    ])
])

# ---- re-implement with package support ----
def axml2(root, pkg):
    attrnames = []
    def collect(n):
        for a in n[1]:
            if a[0] not in attrnames: attrnames.append(a[0])
        for c in n[2]: collect(c)
    collect(root)
    attrnames.sort(key=lambda x: A[x])
    strings = list(attrnames)
    def S(s):
        if s not in strings: strings.append(s)
        return strings.index(s)
    S("android"); S(ANDROID_NS); S("package"); S(pkg) if pkg else None
    def collect2(n):
        S(n[0])
        for a in n[1]:
            if a[1] == T_STR: S(a[2])
        for c in n[2]: collect2(c)
    collect2(root)
    def node(t, body):
        return struct.pack("<HHIIi", t, 16, 16 + len(body), 1, -1) + body
    def elem(n, top=False):
        attrs = sorted(n[1], key=lambda a: A[a[0]])
        recs = []
        for name, typ, val in attrs:
            raw = S(val) if typ == T_STR else 0xFFFFFFFF
            data = S(val) if typ == T_STR else (val & 0xFFFFFFFF)
            recs.append(struct.pack("<IIIHBBI", S(ANDROID_NS), S(name), raw, 8, 0, typ, data))
        if top and pkg:
            # non-namespaced attrs (no res id) go after id'd ones
            recs.append(struct.pack("<IIIHBBI", 0xFFFFFFFF, S("package"), S(pkg), 8, 0, T_STR, S(pkg)))
        out = node(0x0102, struct.pack("<IIHHHHHH", 0xFFFFFFFF, S(n[0]), 20, 20, len(recs), 0, 0, 0) + b"".join(recs))
        for c in n[2]: out += elem(c)
        out += node(0x0103, struct.pack("<II", 0xFFFFFFFF, S(n[0])))
        return out
    nodes = node(0x0100, struct.pack("<II", S("android"), S(ANDROID_NS)))
    nodes += elem(root, True)
    nodes += node(0x0101, struct.pack("<II", S("android"), S(ANDROID_NS)))
    sp = strpool(strings)
    rmap = struct.pack("<HHI", 0x0180, 8, 8 + 4 * len(attrnames)) + b"".join(struct.pack("<I", A[x]) for x in attrnames)
    body = sp + rmap + nodes
    return struct.pack("<HHI", 0x0003, 8, 8 + len(body)) + body

MANIFEST = axml2(manifest, PKG)
ADAPTIVE = axml2(("adaptive-icon", [], [
    ("background", [("drawable", T_COLOR, 0xFF353B47)], []),
    ("foreground", [("drawable", T_REF, RID_FG)], []),
]), None)

# ---------- arsc ----------
def config(sdk=0):
    c = bytearray(64)
    struct.pack_into("<I", c, 0, 64)
    struct.pack_into("<H", c, 24, sdk)
    return bytes(c)

def type_chunk(tid, entries, cfg):
    # entries: list of (keyidx, valuetype, data) or None
    n = len(entries)
    hs = 20 + len(cfg)
    offs = b""; body = b""
    for e in entries:
        if e is None:
            offs += struct.pack("<I", 0xFFFFFFFF); continue
        offs += struct.pack("<I", len(body))
        k, t, d = e
        body += struct.pack("<HHI", 8, 0, k) + struct.pack("<HBBI", 8, 0, t, d)
    start = hs + len(offs)
    total = start + len(body)
    return struct.pack("<HHIBBHII", 0x0201, hs, total, tid, 0, 0, n, start) + cfg + offs + body

def arsc():
    gstrings = ["res/drawable/ic_launcher.png", "res/drawable/ic_fg.png", "res/drawable-v26/ic_launcher.xml"]
    gpool = strpool(gstrings, utf8=True)
    tpool = strpool(["drawable"], utf8=True)
    kpool = strpool(["ic_launcher", "ic_fg"], utf8=True)
    spec = struct.pack("<HHIBBHI", 0x0202, 16, 16 + 8, 1, 0, 0, 2) + struct.pack("<II", 0x0400, 0)
    t0 = type_chunk(1, [(0, T_STR, 0), (1, T_STR, 1)], config(0))
    t1 = type_chunk(1, [(0, T_STR, 2), None], config(26))
    name = PKG.encode("utf-16-le").ljust(256, b"\0")
    phs = 288
    type_off = phs
    key_off = phs + len(tpool)
    pbody = tpool + kpool + spec + t0 + t1
    pkg = struct.pack("<HHII", 0x0200, phs, phs + len(pbody), 0x7f) + name + struct.pack("<IIIII", type_off, 1, key_off, 2, 0) + pbody
    assert len(pkg) - len(pbody) == phs
    body = gpool + pkg
    return struct.pack("<HHII", 0x0002, 12, 12 + len(body), 1) + body

# ---------- icons ----------
def draw_glyph(d, cx, cy, s, ink):
    # quadro de película: moldura, perfurações laterais e play
    w = s * 0.82; h = s * 0.9; lw = max(2, int(s * 0.05))
    x0, x1, y0, y1 = cx - w / 2, cx + w / 2, cy - h / 2, cy + h / 2
    d.rounded_rectangle([x0, y0, x1, y1], radius=int(s * 0.06), outline=ink, width=lw)
    sx = w * 0.2
    d.line([(x0 + sx, y0), (x0 + sx, y1)], fill=ink, width=lw)
    d.line([(x1 - sx, y0), (x1 - sx, y1)], fill=ink, width=lw)
    hs = sx * 0.34
    for k in range(5):
        yy = y0 + h * (k + 0.5) / 5
        for xx in (x0 + sx / 2, x1 - sx / 2):
            d.rounded_rectangle([xx - hs / 2, yy - hs / 2, xx + hs / 2, yy + hs / 2], radius=int(hs * 0.25), fill=ink)
    r = w * 0.16
    d.polygon([(cx - r * 0.6, cy - r), (cx - r * 0.6, cy + r), (cx + r * 0.95, cy)], fill=(201, 168, 110, 255))

def png(img):
    b = io.BytesIO(); img.save(b, "PNG", optimize=True); return b.getvalue()

S4 = 4
def legacy():
    n = 192 * S4
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, n - 1, n - 1], radius=int(n * 0.22), fill=(53, 59, 71, 255))
    draw_glyph(d, n / 2, n / 2, n * 0.56, (244, 241, 234, 255))
    return im.resize((192, 192), Image.LANCZOS)

def fg():
    n = 432 * S4
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    draw_glyph(d, n / 2, n / 2, n * 0.36, (244, 241, 234, 255))
    return im.resize((432, 432), Image.LANCZOS)

L, F = legacy(), fg()
L.save(ROOT / "docs" / "icon.png")

# ---------- zip (aligned) ----------
entries = [
    ("AndroidManifest.xml", MANIFEST, True),
    ("classes.dex", open(DEX, "rb").read(), True),
    ("resources.arsc", arsc(), False),
    ("res/drawable/ic_launcher.png", png(L), False),
    ("res/drawable/ic_fg.png", png(F), False),
    ("res/drawable-v26/ic_launcher.xml", ADAPTIVE, True),
    ("assets/index.html", open(HTML, "rb").read(), True),
    ("assets/migrate.html", open(ROOT / "android" / "migrate.html", "rb").read(), True),
]
with zipfile.ZipFile(OUT, "w") as z:
    for name, data, deflate in entries:
        zi = zipfile.ZipInfo(name, date_time=(2026, 12, 7, 0, 0, 0))
        zi.compress_type = zipfile.ZIP_DEFLATED if deflate else zipfile.ZIP_STORED
        if not deflate:
            # align data start to 4 bytes via extra field padding
            off = z.fp.tell() + 30 + len(name.encode())
            padn = (4 - off % 4) % 4
            zi.extra = b"\0" * padn
        z.writestr(zi, data)
print("ok", OUT)
