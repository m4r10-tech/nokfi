# Nokfi en el registro oficial de MCP

`server.json` es la ficha del servidor MCP de Nokfi para el registro oficial
(`registry.modelcontextprotocol.io`), con el esquema `2025-12-11`:

- `name`: `app.nokfi/nokfi`. El prefijo `app.nokfi/` se valida por DNS con el dominio `nokfi.app`.
- `version`: la del servidor MCP (`SERVER_INFO.version` en `backend/routes/mcp.js`). Si sube, se sube
  aquí también y se vuelve a publicar.
- `remotes`: un único servidor remoto `streamable-http` en `https://nokfi.app/api/mcp`. Sin cabeceras:
  el cliente se conecta por OAuth (ver `docs/api.md` §13 ter); con una clave `nk_` también funciona.

## Publicar

Hace falta [`mcp-publisher`](https://github.com/modelcontextprotocol/registry) y OpenSSL 3.

1. **Par de claves propio para el registro.** No es la clave de firma de pasaportes y comprobantes
   (`AGENT_SECRET`): es otra, solo para demostrar que el dominio es nuestro.

   ```bash
   openssl genpkey -algorithm Ed25519 -out mcp-registry-key.pem
   openssl pkey -in mcp-registry-key.pem -pubout -outform DER | tail -c 32 | base64
   ```

   La clave privada (`mcp-registry-key.pem`) se guarda fuera del repositorio, con permisos 600.
   La segunda orden imprime solo la clave **pública** en base64.

2. **Registro TXT** en la raíz del dominio (`nokfi.app`, no en un subdominio), en Cloudflare:

   ```
   v=MCPv1; k=ed25519; p=<clave pública en base64>
   ```

   Comprobarlo con `dig TXT nokfi.app +short`.

3. **Entrar y publicar** desde esta carpeta:

   ```bash
   MCP_PRIVATE_KEY="$(openssl pkey -in /ruta/privada/mcp-registry-key.pem -noout -text | sed -n '/priv:/,/pub:/p' | sed '1d;$d' | tr -d ' :\n')" \
     mcp-publisher login dns --domain nokfi.app
   mcp-publisher publish
   ```

   `login` imprime la línea `Expected proof record:`; sus `k=` y `p=` tienen que coincidir con el TXT.

Cloudflare no debe bloquear las peticiones del registro ni las de los clientes MCP a `/api/mcp`,
`/.well-known/oauth-*` y `/oauth/*`.
