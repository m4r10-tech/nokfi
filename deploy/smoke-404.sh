#!/usr/bin/env bash
# ==========================================================================
# Nokfi — comprobación de códigos HTTP, 404 y charset (sesión 17)
# --------------------------------------------------------------------------
# Lo que no existe da 404 (con dist/404.html, noindex y las cabeceras de
# seguridad); las páginas públicas, la SPA y los archivos dan 200; el texto
# lleva charset=utf-8. Las páginas públicas salen del propio build
# (frontend/dist/**/index.html), así que no hay lista que mantener a mano.
#
# Uso (desde la raíz del repo, con el dist que está desplegado):
#   deploy/smoke-404.sh                                   # contra https://nokfi.app
#   deploy/smoke-404.sh http://127.0.0.1:8099 nokfi.app   # otra URL + cabecera Host
# ==========================================================================
set -uo pipefail
BASE="${1:-https://nokfi.app}"
HOST="${2:-}"
DIST="$(cd "$(dirname "$0")/../frontend/dist" && pwd)"
H=(); [ -n "$HOST" ] && H=(-H "Host: $HOST")
fail=0; n=0
ok()  { n=$((n+1)); }
bad() { echo "❌ $*"; fail=1; }

expect() { # expect <código> <ruta>
  local code; code=$(curl -s -o /dev/null -w '%{http_code}' "${H[@]}" "$BASE$2")
  [ "$code" = "$1" ] && ok || bad "$2 → HTTP $code (esperado $1)"
}
header() { # header <ruta> <nombre> → valor (sin \r)
  curl -s -o /dev/null -D - "${H[@]}" "$BASE$1" | grep -i "^$2:" | head -1 | cut -d' ' -f2- | tr -d '\r'
}

# 1. Páginas públicas prerenderizadas (todas las del build) → 200.
while IFS= read -r f; do
  route="/${f#"$DIST"/}"; route="${route%index.html}"; route="${route%/}"
  expect 200 "${route:-/}"
done < <(find "$DIST" -name index.html | sort)
expect 200 /guias/            # con barra final
expect 200 /en/

# 2. SPA (no prerenderizada: la decide React Router) → 200.
for r in / '/?cancelled=true' /app /app/ /app/home /app/finanzas/libro /app/finanzas/facturas /app/dev/webhooks \
         /login '/login?resumed=1' /reset-password /recuperar /reveal '/reveal?session_id=x' /pago/pro /en/pago/pro /compartido/abc; do
  expect 200 "$r"
done

# 3. Archivos → 200.
key=$(grep -o "INDEXNOW_KEY = '[^']*'" "$(dirname "$0")/../frontend/scripts/indexnow.mjs" | cut -d"'" -f2)
js=$(grep -o 'assets/index-[^"]*\.js' "$DIST/index.html" | head -1)
for r in /llms.txt /robots.txt /sitemap.xml /sw.js /manifest.webmanifest /favicon.svg /theme-init.js /og-image-square.png /og-image.png "/$key.txt" "/$js"; do
  expect 200 "$r"
done

# 4. Lo que no existe → 404 con la página de Nokfi.
for r in /esto-no-existe-xyz /guias/no-existe /en/nada /home/x /en/guides/nada /assets/no-existe.js /compartido /404.html; do
  expect 404 "$r"
done
body=$(curl -s "${H[@]}" "$BASE/esto-no-existe-xyz")
echo "$body" | grep -q '<meta data-seo name="robots" content="noindex' && ok || bad "la 404 no lleva noindex en el HTML"
echo "$body" | grep -q '<h1' && ok || bad "la 404 no es la página de Nokfi (sin <h1>)"
[ -n "$(header /esto-no-existe-xyz Content-Security-Policy)" ] && ok || bad "la 404 no lleva la CSP"
[ -n "$(header /esto-no-existe-xyz Strict-Transport-Security)" ] && ok || bad "la 404 no lleva HSTS"
[ "$(header /esto-no-existe-xyz X-Frame-Options)" = DENY ] && ok || bad "la 404 no lleva X-Frame-Options DENY"

# 5. Ocultos denegados (también dentro de /app) y API sin tocar.
expect 403 /.env
expect 403 /app/.env
expect 200 /api/health
expect 404 /api/no-existe-xyz
case "$(header /api/no-existe-xyz Content-Type)" in application/json*) ok ;; *) bad "/api/no-existe-xyz no responde JSON (¿lo intercepta la 404 de Nginx?)";; esac
[ -z "$(header /api/health Content-Security-Policy)" ] && ok || bad "/api/health lleva la CSP de la web"

# 6. charset=utf-8.
for r in /llms.txt /robots.txt; do
  [ "$(header "$r" Content-Type)" = "text/plain; charset=utf-8" ] && ok || bad "$r → Content-Type «$(header "$r" Content-Type)»"
done
for r in /home /esto-no-existe-xyz /app; do
  [ "$(header "$r" Content-Type)" = "text/html; charset=utf-8" ] && ok || bad "$r → Content-Type «$(header "$r" Content-Type)»"
done
case "$(header /sitemap.xml Content-Type)" in text/xml*|application/xml*) ok ;; *) bad "/sitemap.xml → Content-Type «$(header /sitemap.xml Content-Type)»";; esac

[ $fail = 0 ] && echo "✅ $n comprobaciones: 404, rutas, cabeceras y charset" || echo "❌ hay fallos ($n comprobaciones bien)"
exit $fail
