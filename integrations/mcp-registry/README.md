# Nokfi en el registro oficial de MCP

`server.json` es la ficha del servidor MCP de Nokfi para el registro oficial
(`registry.modelcontextprotocol.io`), con el esquema `2025-12-11`:

- `name`: `app.nokfi/nokfi`. El prefijo `app.nokfi/` se valida por DNS con el dominio `nokfi.app`.
- `version`: la del servidor MCP (`SERVER_INFO.version` en `backend/routes/mcp.js`). Si sube, se sube
  aquí también y se vuelve a publicar.
- `remotes`: un único servidor remoto `streamable-http` en `https://nokfi.app/api/mcp`. Sin cabeceras:
  el cliente se conecta por OAuth (ver `docs/api.md` §13 ter); con una clave `nk_` también funciona.

## Publicar

Publicada el 2026-12-26. Para volver a hacerlo (al subir la versión del servidor), desde esta carpeta y con Node 20 o posterior:

```bash
node publicar.mjs --validar     # solo comprueba server.json contra el registro
MCP_REGISTRY_KEY=/ruta/privada/mcp-registry-key.pem node publicar.mjs
```

`publicar.mjs` firma la hora con la clave privada, la cambia por un permiso que caduca a los pocos minutos y envía la ficha. No
imprime ni la clave ni el permiso. El registro no deja repetir una versión: si cambia algo de la ficha, sube también `version`.

Es lo mismo que hace el programa oficial, [`mcp-publisher`](https://github.com/modelcontextprotocol/registry), con
`login dns --domain nokfi.app` y `publish`.

### La clave y el dominio

Ya están puestos; esto es por si hay que cambiarlos.

1. **Par de claves propio para el registro.** No es la clave de firma de pasaportes y comprobantes
   (`AGENT_SECRET`): es otra, solo para demostrar que el dominio es nuestro.

   ```bash
   umask 077; openssl genpkey -algorithm Ed25519 -out mcp-registry-key.pem
   openssl pkey -in mcp-registry-key.pem -pubout -outform DER | tail -c 32 | base64
   ```

   La clave privada (`mcp-registry-key.pem`) se guarda fuera del repositorio, con permisos 600.
   La segunda orden imprime solo la clave **pública** en base64.

2. **Registro TXT** en la raíz del dominio (`nokfi.app`, no en un subdominio), en Cloudflare, sin tocar los demás:

   ```
   v=MCPv1; k=ed25519; p=<clave pública en base64>
   ```

   Comprobarlo con `dig TXT nokfi.app +short`: tiene que ser igual que la línea `TXT de nokfi.app:` que escribe `publicar.mjs`.

Cloudflare no debe bloquear las peticiones del registro ni las de los clientes MCP a `/api/mcp`,
`/.well-known/oauth-*` y `/oauth/*`.
