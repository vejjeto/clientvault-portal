import { authorizeRequest } from "@/core/auth";
import { listAuditLogs } from "@/core/portal";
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
      instance: "/api/audit",
      requestId,
    });
  }

  const url = new URL(request.url);
  const rawLimit = Number(url.searchParams.get("limit") ?? "50");
  const limit = Number.isFinite(rawLimit) ? rawLimit : 50;
  const ctx = await getSeededDbContext();
  const logs = listAuditLogs(ctx, auth.session.tenantId, limit);

  return jsonResponse(
    {
      tenantId: auth.session.tenantId,
      logs,
    },
    { requestId },
  );
}
