import { authorizeRequest } from "@/core/auth";
import {
  PortalError,
  UpdateTenantBrandingSchema,
  getTenantById,
  listTenants,
  updateTenantBranding,
} from "@/core/portal";
import { getSeededDbContext } from "@/db/ensure-ready";
import { getRequestLogger } from "@/lib/logger";
import { jsonResponse, problemResponse } from "@/lib/problem-details";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { requestId } = getRequestLogger(request);
  const auth = authorizeRequest(request, ["admin", "staff", "viewer"]);
  if (!auth.ok) {
    return problemResponse({
      status: auth.status,
      title: auth.title,
      detail: auth.detail,
      code: auth.code,
      instance: "/api/tenants",
      requestId,
    });
  }

  const ctx = await getSeededDbContext();
  const tenants = listTenants(ctx);
  const activeTenant = getTenantById(ctx, auth.session.tenantId);

  return jsonResponse(
    {
      activeTenant,
      tenants,
    },
    { requestId },
  );
}

export async function PATCH(request: Request) {
  const { requestId, log } = getRequestLogger(request);
  const auth = authorizeRequest(request, ["admin"]);
  if (!auth.ok) {
    return problemResponse({
      status: auth.status,
      title: auth.title,
      detail: auth.detail,
      code: auth.code,
      instance: "/api/tenants",
      requestId,
    });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return problemResponse({
      status: 400,
      title: "JSON inválido",
      detail: "El cuerpo debe ser un objeto JSON válido.",
      code: "INVALID_JSON",
      instance: "/api/tenants",
      requestId,
    });
  }

  const parsed = UpdateTenantBrandingSchema.safeParse(body);
  if (!parsed.success) {
    return problemResponse({
      status: 400,
      title: "Validación de branding fallida",
      detail: "Verifica nombre, color HEX (#RRGGBB), iniciales y email.",
      code: "VALIDATION_ERROR",
      instance: "/api/tenants",
      errors: parsed.error.flatten(),
      requestId,
    });
  }

  try {
    const ctx = await getSeededDbContext();
    const updated = updateTenantBranding(
      ctx,
      auth.session.tenantId,
      parsed.data,
      { name: auth.session.name, role: auth.session.role },
    );
    log.info(
      { tenantId: updated.id, brandColor: updated.brandColor },
      "Tenant branding updated",
    );
    return jsonResponse({ tenant: updated }, { requestId });
  } catch (err) {
    if (err instanceof PortalError) {
      return problemResponse({
        status: err.status,
        title: err.title,
        detail: err.message,
        code: err.code,
        instance: "/api/tenants",
        requestId,
      });
    }
    throw err;
  }
}
