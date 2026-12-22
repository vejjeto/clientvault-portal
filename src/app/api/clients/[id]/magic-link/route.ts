import { authorizeRequest } from "@/core/auth";
import { PortalError, issueClientMagicLink } from "@/core/portal";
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
      instance: `/api/clients/${id}/magic-link`,
      requestId,
    });
  }

  try {
    const ctx = await getSeededDbContext();
    const origin = request.headers.get("origin") ?? undefined;
    const magicLink = issueClientMagicLink(
      ctx,
      auth.session.tenantId,
      id,
      { name: auth.session.name, role: auth.session.role },
      origin,
    );
    log.info(
      { tenantId: auth.session.tenantId, clientId: id },
      "Magic link issued",
    );
    return jsonResponse({ magicLink }, { status: 201, requestId });
  } catch (err) {
    if (err instanceof PortalError) {
      return problemResponse({
        status: err.status,
        title: err.title,
        detail: err.message,
        code: err.code,
        instance: `/api/clients/${id}/magic-link`,
        requestId,
      });
    }
    throw err;
  }
}
