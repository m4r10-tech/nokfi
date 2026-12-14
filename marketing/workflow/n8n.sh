#!/usr/bin/env bash
# Workflow de la fábrica de vídeos: n8n en local (solo en este ordenador: http://localhost:5678).
# Uso, desde cualquier carpeta:
#   marketing/workflow/n8n.sh             arranca n8n (deja la terminal abierta; Ctrl+C lo para)
#   marketing/workflow/n8n.sh importar    carga en n8n los flujos de workflow/flujos/ y los publica (con n8n parado)
#   marketing/workflow/n8n.sh exportar    guarda en workflow/flujos/ los flujos tal como están en n8n (para git)
# Los datos de n8n (tu cuenta, las ejecuciones y su clave) van en workflow/datos/, fuera de git.
# Guía: workflow/COMO-SE-USA.md
set -euo pipefail
AQUI="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd -P)"
MARKETING="$(dirname "$AQUI")"
N8N="$AQUI/node_modules/.bin/n8n"
[ -x "$N8N" ] || { echo "Falta n8n: cd $AQUI && npm ci" >&2; exit 1; }

export N8N_USER_FOLDER="${N8N_USER_FOLDER:-$AQUI/datos}"
export N8N_PORT="${N8N_PORT:-5678}"
export N8N_HOST=localhost N8N_PROTOCOL=http N8N_LISTEN_ADDRESS=127.0.0.1
export N8N_WEBHOOK_URL="http://localhost:$N8N_PORT/"           # la dirección de los formularios (y de los enlaces de los avisos)
export NODES_EXCLUDE='[]'                                  # n8n 2 quita «Execute Command» si no; los pasos lo usan
export N8N_RESTRICT_FILE_ACCESS_TO="$AQUI/datos/subidas"   # el único sitio donde n8n escribe: el vídeo que subes
export N8N_SECURE_COOKIE=false                             # solo http://localhost
export N8N_DIAGNOSTICS_ENABLED=false N8N_VERSION_NOTIFICATIONS_ENABLED=false
export N8N_TEMPLATES_ENABLED=false N8N_PERSONALIZATION_ENABLED=false
export GENERIC_TIMEZONE=Europe/Madrid TZ=Europe/Madrid
export EXECUTIONS_DATA_PRUNE=true EXECUTIONS_DATA_MAX_AGE=720   # las ejecuciones se guardan 30 días
export PATH="$HOME/.local/bin:$PATH"                       # para que los pasos encuentren «claude»
FLUJOS=(FabricaDeVideos1 InvestigarFabric RegistrarVideos1)   # los id de fabrica.json, investigar.json y registrar.json
ARCHIVOS=(fabrica investigar registrar)

en_marcha() { curl -s -o /dev/null --max-time 2 "http://localhost:$N8N_PORT/healthz"; }

cd "$MARKETING"   # los pasos se lanzan desde marketing/
case "${1:-arrancar}" in
  arrancar)
    if en_marcha; then echo "n8n ya está en marcha: http://localhost:$N8N_PORT"; exit 0; fi
    mkdir -p "$AQUI/datos/subidas"
    echo "Fábrica de vídeos: http://localhost:$N8N_PORT · nuevo vídeo: http://localhost:$N8N_PORT/form/fabrica · Ctrl+C para parar"
    exec "$N8N" start ;;
  importar)
    if en_marcha; then echo "Para n8n antes de importar (Ctrl+C en su terminal)." >&2; exit 1; fi
    mkdir -p "$AQUI/datos/subidas"
    for f in "${ARCHIVOS[@]}"; do "$N8N" import:workflow --input="$AQUI/flujos/$f.json"; done
    for id in "${FLUJOS[@]}"; do "$N8N" publish:workflow --id="$id"; done
    echo "Flujos importados y publicados. Arranca n8n: $0" ;;
  exportar)
    tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
    for i in "${!FLUJOS[@]}"; do
      "$N8N" export:workflow --id="${FLUJOS[$i]}" --output="$tmp/${ARCHIVOS[$i]}.json" >/dev/null
      # solo lo que define el flujo (fuera fechas, versiones y estado), con el mismo formato que en git
      node -e '
        const fs = require("fs"); let w = JSON.parse(fs.readFileSync(process.argv[1], "utf8")); if (Array.isArray(w)) w = w[0];
        const { id, name, nodes, connections, settings } = w;
        fs.writeFileSync(process.argv[2], JSON.stringify({ id, name, nodes, connections, active: false, pinData: {}, settings, tags: [] }, null, 1) + "\n");
      ' "$tmp/${ARCHIVOS[$i]}.json" "$AQUI/flujos/${ARCHIVOS[$i]}.json"
      echo "workflow/flujos/${ARCHIVOS[$i]}.json"
    done ;;
  *) sed -n '3,6p' "$0" >&2; exit 1 ;;
esac
