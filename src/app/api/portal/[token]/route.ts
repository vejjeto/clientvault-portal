import { verifyMagicLinkToken } from "@/core/auth";
import { PortalError, getClientPortalView } from "@/core/portal";
import { getSeededDbContext } from "@/db/ensure-ready";
import { getRequestLogger } from "@/lib/logger";
import { jsonResponse, problemResponse } from "@/lib/problem-details";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const { requestId } = getRequestLogger(request);
  const verified = verifyMagicLinkToken(token);

  if (!verified) {
    return problemResponse({
      status: 401,
      title: "Magic Link inválido o expirado",
      detail:
        "La firma criptográfica HMAC-SHA256 del enlace no es válida o el enlace ha caducado.",
      code: "INVALID_MAGIC_LINK",
      instance: "/api/portal/[token]",
      requestId,
    });
  }

  try {
    const ctx = await getSeededDbContext();
    const portal = getClientPortalView(
      ctx,
      verified.tenantId,
      verified.clientId,
    );
    return jsonResponse({ portal }, { requestId });
  } catch (err) {
    if (err instanceof PortalError) {
      return problemResponse({
        status: err.status,
        title: err.title,
        detail: err.message,
        code: err.code,
        instance: "/api/portal/[token]",
        requestId,
      });
    }
    throw err;
  }
}
