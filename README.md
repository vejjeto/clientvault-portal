# ClientVault Portal

![CI](https://github.com/vejjeto/clientvault-portal/actions/workflows/ci.yml/badge.svg)

![Vista previa de ClientVault Portal en modo oscuro](./docs/preview.png)

**Portal de Clientes Multi-Tenant White-Label**, con **Magic Links sin contraseña (HMAC-SHA256)**, checklists documentales mensuales/onboarding, control de acceso **RBAC** y **bitácora de auditoría inmutable (append-only)**.

Diseñado para estudios contables, despachos legales, agencias boutique y consultoras que necesitan recolectar documentación de clientes sin fricción de contraseñas, con marca propia por tenant y trazabilidad auditable.

---

## Arquitectura del Sistema

```mermaid
flowchart LR
  subgraph Agency["Workspace Agencia (/ y /demo)"]
    TS[Tenant Switcher<br/>Estudio Fiscal Sur / Norte Creativo]
    RBAC[RBAC Switcher<br/>Admin / Staff / Viewer]
    UI[Checklists + Branding + Auditoría]
  end

  subgraph Client["Portal Cliente White-Label (/portal/[token])"]
    ML[Magic Link HMAC-SHA256<br/>Sin contraseñas]
    SUB[Entrega de Documentos]
  end

  subgraph API["Next.js 15 Route Handlers (Zod + RFC 7807)"]
    AUTH[src/core/auth.ts<br/>cv_session + Magic Link Verify]
    CORE[src/core/portal.ts<br/>assertTenantAccess + Transiciones]
    OBS[/api/health · /api/ready<br/>/api/metrics · /api/openapi.json]
  end

  subgraph DB["SQLite WAL (node:sqlite + Drizzle Proxy)"]
    T[(tenants · clients · checklists<br/>checklist_items · audit_logs)]
  end

  Agency -->|HTTP-only Cookie| AUTH
  Client -->|Signed Token| AUTH
  AUTH --> CORE
  CORE --> T
  OBS --> T
```

---

## Decisiones de Arquitectura (ADRs)

### ADR-01: Persistencia `node:sqlite` en modo WAL + `drizzle-orm/sqlite-proxy`
- **Contexto:** Un micro-SaaS self-hostable necesita cero dependencias nativas frágiles (sin `better-sqlite3` C++ builds) y arranque inmediato en un único volumen persistente.
- **Decisión:** Usar `DatabaseSync` nativo de Node 22+ (`node:sqlite`) con `PRAGMA journal_mode = WAL`, `foreign_keys = ON`, `busy_timeout = 5000`, `drizzle-orm/sqlite-proxy` y guard fail-fast contra protocolos `postgres://`.
- **Consecuencia:** Despliegue liviano en Docker/Fly/Render con lecturas concurrentes rápidas y migraciones deterministas.

### ADR-02: Sesiones HTTP-only y Magic Links firmados con HMAC-SHA256 (`timingSafeEqual`)
- **Contexto:** Los clientes finales abandonan portales que exigen crear contraseñas; por otro lado, el workspace interno requiere aislamiento de tenant y RBAC verificable en servidor.
- **Decisión:** Firmar cookies `cv_session` (`HttpOnly`, `SameSite=Lax`) y tokens de Magic Link (`/portal/[token]`) con HMAC-SHA256 y comparación en tiempo constante (`timingSafeEqual`), separando dominios mediante el claim `typ: "magic"` para impedir replay cruzado. En modo estricto (`NODE_ENV=production` y `AUTH_REQUIRE_SESSION=true`), el servidor falla rápido si falta `SESSION_SECRET` (>= 16 caracteres).
- **Consecuencia:** Cero estado de sesión en memoria, verificación criptográfica en O(1) y enlaces acotados estrictamente a `(tenantId, clientId)`.

### ADR-03: Aislamiento Multi-Tenant estricto por `tenant_id` y Auditoría Append-Only
- **Contexto:** En un portal B2B multi-tenant, una fuga de datos entre estudios o una alteración silenciosa del historial documental rompe cumplimiento legal.
- **Decisión:** Toda tabla operacional incluye `tenant_id` indexado, cada consulta y mutación pasa por `assertTenantAccess(...)` (retornando `403 RFC 7807` ante accesos cruzados) y toda mutación (`client.created`, `magic_link.issued`, `item.submitted`, `item.approved`, `item.rejected`, `tenant.branding_updated`) escribe en la misma transacción un registro append-only en `audit_logs`.
- **Consecuencia:** Garantía verificable mediante pruebas automatizadas de que el Tenant A nunca puede leer ni mutar recursos del Tenant B.

---

## Puesta en marcha (3 pasos)

```bash
# 1. Instalar dependencias y preparar entorno
cp .env.example .env
pnpm install

# 2. Ejecutar migraciones y seed idempotente (2 tenants, 4 clientes, 14 ítems)
pnpm db:migrate && pnpm db:seed

# 3. Iniciar servidor en puerto 3014
pnpm dev
```

Abre `http://localhost:3014` o `http://localhost:3014/demo` (sin muro de login en modo demo) y `http://localhost:3014/api/docs` para la documentación OpenAPI 3.1.

---

## Multi-Tenant, RBAC y Observabilidad

- **Multi-Tenant real (2 tenants precargados):**
  - `Estudio Fiscal Sur` (`#6366f1`, iniciales `EF`) — Distribuidora Andina S.A. & Clínica del Parque SRL.
  - `Norte Creativo Studio` (`#10b981`, iniciales `NC`) — Kora Coffee Roasters & Veloce Mobility.
- **RBAC en servidor (`cv_session`):**
  - `admin`: acceso completo incluyendo edición de branding white-label (`PATCH /api/tenants`).
  - `staff`: gestión de clientes, checklists, Magic Links y revisión de documentos (`Aprobar / Rechazar`); bloqueado (403) en branding.
  - `viewer`: solo lectura en clientes, checklists y auditoría; bloqueado (403) en cualquier mutación.
- **Observabilidad y contratos:**
  - `GET /api/health` (liveness), `GET /api/ready` (readiness SQLite WAL).
  - `GET /api/metrics` (Prometheus: `clientvault_db_ready`, `clientvault_tenants_total`, `clientvault_clients_total`, `clientvault_items_pending`, `clientvault_audit_total`).
  - `GET /api/openapi.json` y `GET /api/docs` (OpenAPI 3.1).
  - Errores estandarizados RFC 7807 (`application/problem+json`) con correlación `x-request-id` y logs estructurados Pino con redacción de secretos.

---

## Trade-offs honestos: de 100 a 100.000 clientes

| Dimensión | Hoy (100 – 2.000 clientes, 1 nodo) | Escala (100.000 clientes, multi-región) |
|---|---|---|
| **Base de datos** | `node:sqlite` en modo WAL en disco persistente (latencia sub-ms, cero ops). | Migrar a PostgreSQL con Row-Level Security (RLS) nativo por `tenant_id` y réplicas de lectura. |
| **Almacenamiento de archivos** | Metadatos de entrega (`submission_filename`, `submission_note`) validados sin blob binario en BD. | URLs pre-firmadas S3/R2 con escaneo antivirus asíncrono y cifrado KMS por tenant. |
| **Magic Links** | Tokens HMAC-SHA256 stateless con TTL de 7 días (sin tabla de revocación). | Tabla/Redis de `jti` revocables, enlaces de un solo uso y notificaciones vía correo/WhatsApp. |
| **Auditoría** | Tabla `audit_logs` append-only dentro de la misma transacción SQLite. | Stream inmutable (WORM / S3 Object Lock) con hash encadenado (Merkle/SHA-256) para cumplimiento SOC2. |
