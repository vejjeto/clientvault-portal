import {
  UserRoleSchema,
  authorizeRequest,
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  createSignedSessionToken,
  getRolePermissions,
} from "@/core/auth";
import { PortalError, getTenantById, listTenants } from "@/core/portal";
import { getSeededDbContext } from "@/db/ensure-ready";
import { getRequestLogger } from "@/lib/logger";
import { jsonResponse, problemResponse } from "@/lib/problem-details";
import { z } from "zod";

export const dynamic = "force-dynamic";

const SwitchSessionSchema = z.object({
  tenantId: z.string().trim().min(1),
  role: UserRoleSchema,
  name: z.string().trim().min(2).max(60).optional(),
});

export async function GET(request: Request) {
  const { requestId } = getRequestLogger(request);
  const auth = authorizeRequest(request, ["admin", "staff", "viewer"]);
  if (!auth.ok) {
    return problemResponse({
      status: auth.status,
      title: auth.title,
      detail: auth.detail,
      code: auth.code,
      instance: "/api/auth/session",
      requestId,
    });
  }

  const ctx = await getSeededDbContext();
  const tenants = listTenants(ctx);
  const activeTenant =
    tenants.find((t) => t.id === auth.session.tenantId) ?? tenants[0] ?? null;

  return jsonResponse(
    {
      authenticated: auth.viaCookie,
      session: auth.session,
      permissions: getRolePermissions(auth.session.role),
      activeTenant,
    },
    { requestId },
  );
}

export async function POST(request: Request) {
  const { requestId, log } = getRequestLogger(request);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return problemResponse({
      status: 400,
      title: "JSON inválido",
      detail: "El cuerpo de la solicitud debe ser JSON válido.",
      code: "INVALID_JSON",
      instance: "/api/auth/session",
      requestId,
    });
  }

  const parsed = SwitchSessionSchema.safeParse(body);
  if (!parsed.success) {
    return problemResponse({
      status: 400,
      title: "Datos de sesión inválidos",
      detail: "Revisa tenantId y role (admin | staff | viewer).",
      code: "VALIDATION_ERROR",
      instance: "/api/auth/session",
      errors: parsed.error.flatten(),
      requestId,
    });
  }

  try {
    const ctx = await getSeededDbContext();
    const tenant = getTenantById(ctx, parsed.data.tenantId);
    const tokenInput =
      parsed.data.name !== undefined
        ? {
            tenantId: tenant.id,
            role: parsed.data.role,
            name: parsed.data.name,
          }
        : { tenantId: tenant.id, role: parsed.data.role };
    const { token, session } = createSignedSessionToken(tokenInput);

    log.info(
      { tenantId: tenant.id, role: session.role },
      "Session switched via signed cookie",
    );

    return jsonResponse(
      {
        authenticated: true,
        session,
        permissions: getRolePermissions(session.role),
        activeTenant: tenant,
      },
      {
        requestId,
        headers: {
          "Set-Cookie": buildSessionCookieHeader(token),
        },
      },
    );
  } catch (err) {
    if (err instanceof PortalError) {
      return problemResponse({
        status: err.status,
        title: err.title,
        detail: err.message,
        code: err.code,
        instance: "/api/auth/session",
        requestId,
      });
    }
    throw err;
  }
}

export async function DELETE(request: Request) {
  const { requestId } = getRequestLogger(request);
  return jsonResponse(
    { cleared: true },
    {
      requestId,
      headers: {
        "Set-Cookie": buildClearSessionCookieHeader(),
      },
    },
  );
}
