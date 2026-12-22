import { authorizeRequest } from "@/core/auth";
import {
  PortalError,
  ReviewItemSchema,
  reviewChecklistItem,
} from "@/core/portal";
import { getSeededDbContext } from "@/db/ensure-ready";
import { getRequestLogger } from "@/lib/logger";
import { jsonResponse, problemResponse } from "@/lib/problem-details";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const { requestId, log } = getRequestLogger(request);
  const auth = authorizeRequest(request, ["admin", "staff"]);
  if (!auth.ok) {
    return problemResponse({
      status: auth.status,
      title: auth.title,
      detail: auth.detail,
      code: auth.code,
      instance: `/api/items/${id}/review`,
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
      instance: `/api/items/${id}/review`,
      requestId,
    });
  }

  const parsed = ReviewItemSchema.safeParse(body);
  if (!parsed.success) {
    return problemResponse({
      status: 400,
      title: "Decisión de revisión inválida",
      detail: "decision debe ser 'approved' o 'rejected'.",
      code: "VALIDATION_ERROR",
      instance: `/api/items/${id}/review`,
      errors: parsed.error.flatten(),
      requestId,
    });
  }

  try {
    const ctx = await getSeededDbContext();
    const item = reviewChecklistItem(
      ctx,
      auth.session.tenantId,
      id,
      parsed.data,
      { name: auth.session.name, role: auth.session.role },
    );
    log.info(
      {
        tenantId: auth.session.tenantId,
        itemId: id,
        decision: parsed.data.decision,
      },
      "Checklist item reviewed",
    );
    return jsonResponse({ item }, { requestId });
  } catch (err) {
    if (err instanceof PortalError) {
      return problemResponse({
        status: err.status,
        title: err.title,
        detail: err.message,
        code: err.code,
        instance: `/api/items/${id}/review`,
        requestId,
      });
    }
    throw err;
  }
}
