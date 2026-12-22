import { authorizeRequest } from "@/core/auth";
import {
  CreateChecklistSchema,
  PortalError,
  createChecklist,
  getWorkspaceMetrics,
  listChecklistsWithItems,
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
      instance: "/api/checklists",
      requestId,
    });
  }

  const url = new URL(request.url);
  const clientId = url.searchParams.get("clientId")?.trim() || undefined;
  const ctx = await getSeededDbContext();
  const checklists = listChecklistsWithItems(
    ctx,
    auth.session.tenantId,
    clientId ? { clientId } : undefined,
  );
  const metrics = getWorkspaceMetrics(ctx, auth.session.tenantId);

  return jsonResponse(
    {
      tenantId: auth.session.tenantId,
      metrics,
      checklists,
    },
    { requestId },
  );
}

export async function POST(request: Request) {
  const { requestId, log } = getRequestLogger(request);
  const auth = authorizeRequest(request, ["admin", "staff"]);
  if (!auth.ok) {
    return problemResponse({
      status: auth.status,
      title: auth.title,
      detail: auth.detail,
      code: auth.code,
      instance: "/api/checklists",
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
      instance: "/api/checklists",
      requestId,
    });
  }

  const parsed = CreateChecklistSchema.safeParse(body);
  if (!parsed.success) {
    return problemResponse({
      status: 400,
      title: "Datos de checklist inválidos",
      detail: "Revisa el cliente, título, período, fecha límite e ítems.",
      code: "VALIDATION_ERROR",
      instance: "/api/checklists",
      errors: parsed.error.flatten(),
      requestId,
    });
  }

  try {
    const ctx = await getSeededDbContext();
    const checklist = createChecklist(ctx, auth.session.tenantId, parsed.data, {
      name: auth.session.name,
      role: auth.session.role,
    });
    log.info(
      { tenantId: auth.session.tenantId, checklistId: checklist.id },
      "Checklist created",
    );
    return jsonResponse({ checklist }, { status: 201, requestId });
  } catch (err) {
    if (err instanceof PortalError) {
      return problemResponse({
        status: err.status,
        title: err.title,
        detail: err.message,
        code: err.code,
        instance: "/api/checklists",
        requestId,
      });
    }
    throw err;
  }
}
