import { verifyMagicLinkToken } from "@/core/auth";
import {
  PortalError,
  SubmitPortalItemSchema,
  submitPortalItem,
} from "@/core/portal";
import { getSeededDbContext } from "@/db/ensure-ready";
import { getRequestLogger } from "@/lib/logger";
import { jsonResponse, problemResponse } from "@/lib/problem-details";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const { requestId, log } = getRequestLogger(request);
  const verified = verifyMagicLinkToken(token);

  if (!verified) {
    return problemResponse({
      status: 401,
      title: "Magic Link inválido o expirado",
      detail:
        "No se puede entregar el documento porque el enlace no tiene una firma HMAC válida o caducó.",
      code: "INVALID_MAGIC_LINK",
      instance: "/api/portal/[token]/submit",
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
      instance: "/api/portal/[token]/submit",
      requestId,
    });
  }

  const parsed = SubmitPortalItemSchema.safeParse(body);
  if (!parsed.success) {
    return problemResponse({
      status: 400,
      title: "Datos de entrega inválidos",
      detail: "Indica un itemId válido y un nombre de archivo seguro.",
      code: "VALIDATION_ERROR",
      instance: "/api/portal/[token]/submit",
      errors: parsed.error.flatten(),
      requestId,
    });
  }

  try {
    const ctx = await getSeededDbContext();
    const item = submitPortalItem(
      ctx,
      verified.tenantId,
      verified.clientId,
      parsed.data,
    );
    log.info(
      {
        tenantId: verified.tenantId,
        clientId: verified.clientId,
        itemId: item.id,
      },
      "Client submitted portal document",
    );
    return jsonResponse({ item }, { requestId });
  } catch (err) {
    if (err instanceof PortalError) {
      return problemResponse({
        status: err.status,
        title: err.title,
        detail: err.message,
        code: err.code,
        instance: "/api/portal/[token]/submit",
        requestId,
      });
    }
    throw err;
  }
}
