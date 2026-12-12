#!/usr/bin/env bash
# ==========================================================================
# Nokfi — comprobación post-deploy (sesión 4, §2.5)
# --------------------------------------------------------------------------
# Verifica que producción sirve EXACTAMENTE el build recién subido (mismo
# index-*.js que frontend/dist) y que la API responde. Habría detectado al
# momento el caso "el fix está desplegado pero prod sirve el bundle viejo".
#
# Uso (desde la raíz del repo, tras el rsync del dist):
#   deploy/smoke-deploy.sh            # contra https://nokfi.app
#   deploy/smoke-deploy.sh https://staging.ejemplo
# ==========================================================================
set -euo pipefail
BASE="${1:-https://nokfi.app}"
DIST="$(dirname "$0")/../frontend/dist/index.html"
fail=0
ok()  { echo "✅ $*"; }
bad() { echo "❌ $*"; fail=1; }

local_js=$(grep -o 'assets/index-[^"]*\.js' "$DIST" | head -1)
remote_js=$(curl -fsS -H 'Cache-Control: no-cache' "$BASE/home?smoke=$(date +%s)" | grep -o 'assets/index-[^"]*\.js' | head -1 || true)
if [ -n "$local_js" ] && [ "$local_js" = "$remote_js" ]; then ok "bundle servido = dist local ($local_js)"; else bad "bundle distinto: local=$local_js remoto=${remote_js:-ninguno}"; fi

code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/$local_js"); [ "$code" = 200 ] && ok "chunk principal accesible" || bad "chunk principal → HTTP $code"
code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/api/payments/plans"); [ "$code" = 200 ] && ok "API /api/payments/plans 200" || bad "API plans → HTTP $code"
code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/api/geo"); [ "$code" = 200 ] && ok "API /api/geo 200" || bad "API geo → HTTP $code"
code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/api/v1/openapi.json"); [ "$code" = 200 ] && ok "API v1 openapi 200" || bad "openapi → HTTP $code"
code=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/api/proxy/ai"); [ "$code" = 410 ] && ok "proxy antiguo cerrado (410)" || bad "proxy antiguo → HTTP $code (esperado 410)"
# S20: OAuth del MCP y pasaporte (si Nginx no las pasa al backend, dan el 404 de la web).
for p in /.well-known/oauth-authorization-server /.well-known/oauth-protected-resource/api/mcp /.well-known/nokfi-keys.json; do
  out=$(curl -s -w '\n%{http_code}' "$BASE$p"); code=${out##*$'\n'}
  { [ "$code" = 200 ] && echo "${out%$'\n'*}" | grep -q '^{'; } && ok "$p 200 (JSON)" || bad "$p → HTTP $code (¿falta la location S20 de Nginx?)"
done
www=$(curl -s -o /dev/null -D - -X POST -H 'Content-Type: application/json' -d '{}' "$BASE/api/mcp" | tr -d '\r' | grep -i '^www-authenticate:' || true)
echo "$www" | grep -q 'resource_metadata=' && ok "MCP sin credenciales → 401 con WWW-Authenticate" || bad "MCP sin credenciales sin WWW-Authenticate (resource_metadata)"
loc=$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' "$BASE/oauth/authorize"); echo "$loc" | grep -q '^302 .*/conectar?error=' && ok "/oauth/authorize sin parámetros → 302 a /conectar con error" || bad "/oauth/authorize → $loc (esperado 302 del backend a /conectar?error=)"
code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/api/passports/verify/no-existe-smoke"); [ "$code" = 404 ] && ok "pasaporte inexistente → 404" || bad "pasaporte inexistente → HTTP $code"
code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/verificar/no-existe-smoke"); [ "$code" = 200 ] && ok "/verificar (SPA) 200" || bad "/verificar → HTTP $code"
code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/conectar"); [ "$code" = 200 ] && ok "/conectar (SPA) 200" || bad "/conectar → HTTP $code"

csp=$(curl -sI "$BASE/home" | grep -i '^content-security-policy' || true)
[ -n "$csp" ] && ok "cabecera CSP presente" || bad "falta la cabecera CSP"
echo "$csp" | grep -q "worker-src" && ok "CSP con worker-src" || echo "⚠️  CSP sin worker-src (aplica deploy/nginx-nokfi.conf con sudo)"

exit $fail
