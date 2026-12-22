import { getRequestId } from "@/lib/logger";
import { jsonResponse } from "@/lib/problem-details";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = getRequestId(request);
  return jsonResponse(
    {
      status: "ok",
      service: "clientvault-portal",
      timestamp: new Date().toISOString(),
    },
    { requestId },
  );
}
