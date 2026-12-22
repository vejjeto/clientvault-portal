import { authorizeRequest } from "@/core/auth";
import {
  CreateClientSchema,
  PortalError,
  createClient,
  listClients,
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
      instance: "/api/clients",
      requestId,
    });
  }

  const ctx = await getSeededDbContext();
  const clients = listClients(ctx, auth.session.tenantId);

  return jsonResponse(
    {
      tenantId: auth.session.tenantId,
      clients,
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
      instance: "/api/clients",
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
      instance: "/api/clients",
      requestId,
    });
  }

  const parsed = CreateClientSchema.safeParse(body);
  if (!parsed.success) {
    return problemResponse({
      status: 400,
      title: "Datos de cliente inválidos",
      detail: "Verifica nombre, empresa y correo electrónico.",
      code: "VALIDATION_ERROR",
      instance: "/api/clients",
      errors: parsed.error.flatten(),
      requestId,
    });
  }

  try {
    const ctx = await getSeededDbContext();
    const client = createClient(ctx, auth.session.tenantId, parsed.data, {
      name: auth.session.name,
      role: auth.session.role,
    });
    log.info(
      { tenantId: auth.session.tenantId, clientId: client.id },
      "Client created",
    );
    return jsonResponse({ client }, { status: 201, requestId });
  } catch (err) {
    if (err instanceof PortalError) {
      return problemResponse({
        status: err.status,
        title: err.title,
        detail: err.message,
        code: err.code,
        instance: "/api/clients",
        requestId,
      });
    }
    throw err;
  }
}
