#!/usr/bin/env bash
# Commit, tag e release no GitHub com o APK assinado.
#
#   scripts/release.sh                       # título padrão: "<App> v<versão>"
#   scripts/release.sh "Calendário de leitura"  # título: "<App> v<versão> — Calendário de leitura"
#   scripts/release.sh -y "..."                 # sem pedir confirmação
#   scripts/release.sh --dry-run                # só gera e confere o APK; não commita nem publica
#
# A versão vem de src/<app>.js (version:'X.Y.Z') e as notas, da seção "## vX.Y.Z" do CHANGELOG.md.
# O APK é gerado com --release (sem dados pessoais) e assinado com a chave de keys/.
set -euo pipefail

YES=0; DRY=0; TITLE=""
for a in "$@"; do
  case "$a" in
    -y|--yes) YES=1 ;;
    --dry-run) DRY=1 ;;
    -h|--help) sed -n 2,10p "$0"; exit 0 ;;
    *) TITLE="$a" ;;
  esac
done

ROOT="$(cd "$(dirname "$0")/.." && pwd)"; cd "$ROOT"
die(){ echo "✗ $*" >&2; exit 1; }
step(){ echo; echo "▸ $*"; }

APP_ID="$(sed -n 's/^ *"id": "\([a-z]*\)".*/\1/p' scripts/build.py | head -1)"
APP_NAME="$(sed -n 's/^ *"name": "\([^"]*\)".*/\1/p' scripts/build.py | head -1)"
VER="$(grep -o "version:'[0-9.]*'" "src/$APP_ID.js" | head -1 | grep -o '[0-9.]*[0-9]')"
TAG="v$VER"
[ -n "$APP_ID" ] && [ -n "$VER" ] || die "não consegui ler o app ou a versão."
echo "$APP_NAME $TAG"

# ---------- conferências ----------
step "Conferindo o repositório"
BRANCH="$(git rev-parse --abbrev-ref HEAD)"
[ "$BRANCH" = main ] || die "você está em '$BRANCH'; mude para main."
git fetch -q origin main --tags
[ "$(git rev-list --count HEAD..origin/main)" = 0 ] || die "origin/main tem commits que você não tem. Rode git pull."
git rev-parse -q --verify "refs/tags/$TAG" >/dev/null && die "a tag $TAG já existe. Suba a versão em src/$APP_ID.js."
grep -q "^## $TAG\b" CHANGELOG.md || die "CHANGELOG.md não tem a seção '## $TAG'."
ls keys/*-key.pem keys/*-cert.pem >/dev/null 2>&1 || die "chave de assinatura não encontrada em keys/."
command -v gh >/dev/null || die "GitHub CLI (gh) não instalado."
[ "$DRY" = 1 ] || gh auth status >/dev/null 2>&1 || die "gh não está logado (gh auth login)."
if git ls-files --error-unmatch data/seed.json >/dev/null 2>&1; then die "data/seed.json está versionado (dados pessoais)."; fi

# ---------- Android SDK ----------
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
if [ -z "${ANDROID_JAR:-}" ]; then
  ANDROID_JAR="$(ls -d "$SDK"/platforms/android-*/android.jar 2>/dev/null | sort -V | tail -1)"
fi
if [ -z "${D8:-}" ] && ! command -v d8 >/dev/null; then
  D8="$(ls -d "$SDK"/build-tools/*/d8 2>/dev/null | sort -V | tail -1)"
fi
[ -f "${ANDROID_JAR:-}" ] || die "android.jar não encontrado. Defina ANDROID_JAR."
export ANDROID_JAR D8="${D8:-$(command -v d8)}"
APKSIGNER="$(ls -d "$SDK"/build-tools/*/apksigner 2>/dev/null | sort -V | tail -1 || true)"

# ---------- build ----------
step "Gerando o APK (sem dados pessoais)"
python3 scripts/build.py --apk --release
# o build regrava docs/icon.png; se a imagem é visualmente a mesma, desfaz para não sujar o commit
if ! git diff --quiet -- docs/icon.png 2>/dev/null && python3 - <<'PY' 2>/dev/null
import io, subprocess, sys
from PIL import Image
old = Image.open(io.BytesIO(subprocess.run(["git", "show", "HEAD:docs/icon.png"], capture_output=True, check=True).stdout))
new = Image.open("docs/icon.png")
a, b = old.convert("RGBa").tobytes(), new.convert("RGBa").tobytes()
sys.exit(0 if old.size == new.size and max(abs(x - y) for x, y in zip(a, b)) <= 3 else 1)  # tolera ruído de antialiasing
PY
then git checkout -q -- docs/icon.png; fi
APK="dist/$APP_NAME-$VER.apk"
cp "dist/$APP_NAME.apk" "$APK"
if [ -n "$APKSIGNER" ]; then
  "$APKSIGNER" verify "$APK" >/dev/null && echo "  assinatura ok"
else
  echo "  (apksigner não encontrado; assinatura não conferida)"
fi
echo "  $APK ($(du -h "$APK" | cut -f1))"

# notas = seção da versão no CHANGELOG, sem o cabeçalho
NOTES="$(mktemp)"; trap 'rm -f "$NOTES"' EXIT
awk -v t="## $TAG" 'index($0,t)==1{on=1;next} on&&/^## /{exit} on' CHANGELOG.md > "$NOTES"
FULL_TITLE="$APP_NAME $TAG${TITLE:+ — $TITLE}"

if [ "$DRY" = 1 ]; then
  echo; echo "Simulação: nada foi commitado nem publicado."; echo "Título: $FULL_TITLE"; echo "Notas:"; cat "$NOTES"; exit 0
fi

# ---------- commit ----------
step "Alterações a commitar"
git add -A
git status --short
MSG="$TAG${TITLE:+: $TITLE}"
if git diff --cached --quiet; then echo "  (nada novo para commitar; a tag vai no commit atual)"; fi
echo
echo "Commit: \"$MSG\"  ·  tag $TAG  ·  push para origin/main  ·  release \"$FULL_TITLE\" com $(basename "$APK")"
if [ "$YES" != 1 ]; then
  read -r -p "Continuar? [s/N] " ok
  case "$ok" in s|S|y|Y) ;; *) git reset -q; die "cancelado (nada foi commitado)." ;; esac
fi
git diff --cached --quiet || git commit -q -m "$MSG"
git tag -a "$TAG" -m "$FULL_TITLE"

step "Enviando para o GitHub"
git push -q origin main
git push -q origin "$TAG"

step "Criando o release"
gh release create "$TAG" "$APK" --title "$FULL_TITLE" --notes-file "$NOTES" --verify-tag
echo; echo "✓ $FULL_TITLE publicado."
