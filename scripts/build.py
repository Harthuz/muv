#!/usr/bin/env python3
"""Gera o app Muv.

    python scripts/build.py          # só o HTML  -> dist/muv.html
    python scripts/build.py --apk              # HTML + APK com seus dados (data/seed.json)
    python scripts/build.py --apk --release    # sem dados pessoais: use para releases
    python scripts/build.py --demo             # dados de exemplo, para prints
    # saída em dist/Muv.apk

Para o APK:
    ANDROID_JAR  caminho do android.jar (plataforma 34 do Android SDK)
    D8           comando d8 do Android SDK build-tools  (ou)
    DX_JAR       caminho do dx.jar (incluído no dex-tools do dex2jar)
A chave de assinatura fica em keys/ (fora do Git).
"""
import json, os, shutil, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP = {
    "id": "muv",
    "name": "Muv",
    "title": "Muv · Filmes e séries",
    "pkg": "com.hernandes.muv",
    "bg_light": "#f3f2ee",
    "bg_dark": "#15161a",
    "extra_css": ":root{--bg:#f3f2ee;--accent:#353b47}@media (prefers-color-scheme:dark){:root{--bg:#15161a;--accent:#cfd3db}}"
}

def load_seed():
    """Dados que o app carrega na primeira abertura.
    data/seed.json   -> seus dados pessoais (fora do Git)
    --release        -> app vazio, para publicar
    --demo           -> data/demo.json, dados de exemplo (prints)"""
    if "--demo" in sys.argv:
        return json.loads((ROOT / "data" / "demo.json").read_text(encoding="utf-8"))
    f = ROOT / "data" / "seed.json"
    if "--release" in sys.argv or not f.exists():
        return []
    print("Usando dados pessoais de data/seed.json (não publique este APK).")
    return json.loads(f.read_text(encoding="utf-8"))

def build_html():
    src = ROOT / "src"
    css = (src / "core" / "core.css").read_text(encoding="utf-8") + APP["extra_css"]
    js = "\n".join((src / p).read_text(encoding="utf-8") for p in ("core/core.js", "core/sync.js", "core/shell.js", APP["id"] + ".js"))
    assert "</script" not in js.lower()
    seed = load_seed()
    html = f"""<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content">
<meta name="theme-color" content="{APP['bg_light']}" media="(prefers-color-scheme: light)"><meta name="theme-color" content="{APP['bg_dark']}" media="(prefers-color-scheme: dark)">
<title>{APP['title']}</title><style>{css}</style></head><body>
<script id="seed" type="application/json">{json.dumps(seed, ensure_ascii=False).replace("</", "<\\/")}</script>
<script>{js}</script></body></html>"""
    out = ROOT / "dist" / (APP["id"] + ".html")
    out.parent.mkdir(exist_ok=True)
    out.write_text(html, encoding="utf-8")
    print("HTML:", out.relative_to(ROOT))
    return out

def run(cmd):
    print("  $", " ".join(str(c) for c in cmd))
    subprocess.run([str(c) for c in cmd], check=True)

def build_apk(html):
    jar = os.environ.get("ANDROID_JAR")
    if not jar or not Path(jar).exists():
        sys.exit("Defina ANDROID_JAR com o caminho do android.jar (API 34).")
    gen = ROOT / "build"
    shutil.rmtree(gen, ignore_errors=True)
    pkg_dir = gen / "src" / Path(*APP["pkg"].split("."))
    pkg_dir.mkdir(parents=True)
    java = (ROOT / "android" / "MainActivity.java").read_text(encoding="utf-8")
    java = java.replace("__PKG__", APP["pkg"]).replace("__BG_LIGHT__", APP["bg_light"]).replace("__BG_DARK__", APP["bg_dark"])
    (pkg_dir / "MainActivity.java").write_text(java, encoding="utf-8")
    cls = gen / "classes"; cls.mkdir()
    run(["javac", "-source", "8", "-target", "8", "-nowarn", "-Xlint:-options", "-bootclasspath", jar, "-d", cls, pkg_dir / "MainActivity.java"])
    dex = gen / "classes.dex"
    d8 = os.environ.get("D8") or shutil.which("d8")
    if d8:
        run([d8, "--min-api", "24", "--lib", jar, "--output", gen, *cls.rglob("*.class")])
    elif os.environ.get("DX_JAR"):
        run(["java", "-cp", os.environ["DX_JAR"], "com.android.dx.command.Main", "--dex", "--min-sdk-version=24", "--output=" + str(dex), cls])
    else:
        sys.exit("Defina D8 ou DX_JAR para converter as classes em dex.")
    unsigned = gen / "unsigned.apk"
    run([sys.executable, ROOT / "scripts" / "package_apk.py", unsigned, html, dex])
    keys = ROOT / "keys"; keys.mkdir(exist_ok=True)
    out = ROOT / "dist" / (APP["name"] + ".apk")
    run([sys.executable, ROOT / "scripts" / "sign_v2.py", unsigned, out, keys])
    print("APK:", out.relative_to(ROOT))

if __name__ == "__main__":
    h = build_html()
    if "--apk" in sys.argv:
        build_apk(h)
