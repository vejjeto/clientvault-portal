import { getRequestId } from "@/lib/logger";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = getRequestId(request);
  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>ClientVault Portal — API Docs</title>
  <style>
    body { font-family: Inter, system-ui, sans-serif; background: #09090b; color: #f4f4f5; margin: 0; padding: 2rem; line-height: 1.5; }
    .wrap { max-width: 900px; margin: 0 auto; }
    h1 { font-size: 1.5rem; margin-bottom: 0.25rem; }
    p { color: #a1a1aa; margin-top: 0; }
    a { color: #818cf8; }
    .card { border: 1px solid #27272a; background: #18181b; border-radius: 12px; padding: 1rem 1.25rem; margin: 0.75rem 0; }
    .method { display: inline-block; font-family: monospace; font-size: 0.75rem; font-weight: 700; padding: 2px 8px; border-radius: 6px; margin-right: 8px; background: #312e81; color: #c7d2fe; }
    code { font-family: ui-monospace, monospace; font-size: 0.9rem; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>ClientVault Portal — OpenAPI 3.1</h1>
    <p>Portal Multi-Tenant White-Label con Magic Links HMAC-SHA256, RBAC y Auditoría Inmutable. Spec JSON: <a href="/api/openapi.json">/api/openapi.json</a></p>
    <div id="endpoints">Cargando especificación…</div>
  </div>
  <script>
    fetch('/api/openapi.json').then(r => r.json()).then(spec => {
      const container = document.getElementById('endpoints');
      container.innerHTML = '';
      for (const [path, methods] of Object.entries(spec.paths)) {
        for (const [method, meta] of Object.entries(methods)) {
          const div = document.createElement('div');
          div.className = 'card';
          div.innerHTML = '<span class="method">' + method.toUpperCase() + '</span><code>' + path + '</code><p style="margin:6px 0 0">' + (meta.summary || '') + '</p>';
          container.appendChild(div);
        }
      }
    });
  </script>
</body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "x-request-id": requestId,
    },
  });
}
