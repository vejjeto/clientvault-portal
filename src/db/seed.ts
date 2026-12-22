import { pathToFileURL } from "node:url";
import { type DatabaseContext, getDbContext } from "./index";

export interface SeedResult {
  seeded: boolean;
  tenants: number;
  clients: number;
  checklists: number;
  items: number;
  auditLogs: number;
}

export async function seedDatabase(ctx: DatabaseContext): Promise<SeedResult> {
  const existing = ctx.sqlite
    .prepare("SELECT COUNT(*) AS count FROM tenants")
    .get() as { count: number };

  if (Number(existing.count) > 0) {
    const counts = {
      tenants: Number(existing.count),
      clients: Number(
        (
          ctx.sqlite.prepare("SELECT COUNT(*) AS c FROM clients").get() as {
            c: number;
          }
        ).c,
      ),
      checklists: Number(
        (
          ctx.sqlite.prepare("SELECT COUNT(*) AS c FROM checklists").get() as {
            c: number;
          }
        ).c,
      ),
      items: Number(
        (
          ctx.sqlite
            .prepare("SELECT COUNT(*) AS c FROM checklist_items")
            .get() as { c: number }
        ).c,
      ),
      auditLogs: Number(
        (
          ctx.sqlite.prepare("SELECT COUNT(*) AS c FROM audit_logs").get() as {
            c: number;
          }
        ).c,
      ),
    };
    return { seeded: false, ...counts };
  }

  const seedTenants = [
    {
      id: "tenant-efs",
      slug: "estudio-fiscal-sur",
      name: "Estudio Fiscal Sur",
      brand_color: "#6366f1",
      logo_initials: "EF",
      support_email: "soporte@estudiofiscalsur.example",
      created_at: "2026-11-01T09:00:00.000Z",
    },
    {
      id: "tenant-ncs",
      slug: "norte-creativo",
      name: "Norte Creativo Studio",
      brand_color: "#10b981",
      logo_initials: "NC",
      support_email: "hola@nortecreativo.example",
      created_at: "2026-11-05T11:30:00.000Z",
    },
  ];

  const seedClients = [
    {
      id: "client-efs-1",
      tenant_id: "tenant-efs",
      name: "Sofía Mendoza",
      company_name: "Distribuidora Andina S.A.",
      email: "sofia@distribuidoraandina.example",
      portal_slug: "efs-distribuidora-andina",
      status: "active",
      created_at: "2026-11-10T10:00:00.000Z",
    },
    {
      id: "client-efs-2",
      tenant_id: "tenant-efs",
      name: "Martín Herrera",
      company_name: "Clínica del Parque SRL",
      email: "martin@clinicadelparque.example",
      portal_slug: "efs-clinica-del-parque",
      status: "onboarding",
      created_at: "2026-11-18T14:20:00.000Z",
    },
    {
      id: "client-ncs-1",
      tenant_id: "tenant-ncs",
      name: "Camila Rojas",
      company_name: "Kora Coffee Roasters",
      email: "camila@koracoffee.example",
      portal_slug: "ncs-kora-coffee",
      status: "active",
      created_at: "2026-11-12T09:15:00.000Z",
    },
    {
      id: "client-ncs-2",
      tenant_id: "tenant-ncs",
      name: "Lucas Benítez",
      company_name: "Veloce Mobility",
      email: "lucas@velocemobility.example",
      portal_slug: "ncs-veloce-mobility",
      status: "onboarding",
      created_at: "2026-11-22T16:45:00.000Z",
    },
  ];

  const seedChecklists = [
    {
      id: "chk-efs-1",
      tenant_id: "tenant-efs",
      client_id: "client-efs-1",
      title: "Cierre Fiscal Mensual",
      period_label: "2026-12",
      due_date: "2026-12-28",
      created_at: "2026-12-01T08:00:00.000Z",
    },
    {
      id: "chk-efs-2",
      tenant_id: "tenant-efs",
      client_id: "client-efs-2",
      title: "Onboarding Contable & Societario",
      period_label: "2026-12",
      due_date: "2026-12-15",
      created_at: "2026-12-02T09:30:00.000Z",
    },
    {
      id: "chk-ncs-1",
      tenant_id: "tenant-ncs",
      client_id: "client-ncs-1",
      title: "Lanzamiento Campaña Q1 2027",
      period_label: "2026-12",
      due_date: "2026-12-29",
      created_at: "2026-12-01T10:00:00.000Z",
    },
    {
      id: "chk-ncs-2",
      tenant_id: "tenant-ncs",
      client_id: "client-ncs-2",
      title: "Rebranding & Kit de Prensa",
      period_label: "2026-12",
      due_date: "2026-12-14",
      created_at: "2026-12-03T11:00:00.000Z",
    },
  ];

  const seedItems = [
    // chk-efs-1 (4 items)
    {
      id: "item-efs-1",
      tenant_id: "tenant-efs",
      checklist_id: "chk-efs-1",
      title: "Extracto Bancario Consolidado (PDF)",
      description:
        "Resumen mensual de cuenta corriente y caja de ahorro en PDF oficial.",
      required: 1,
      status: "approved",
      submission_filename: "extracto-banco-sur-2026-12.pdf",
      submission_note: "Incluye cuentas en ARS y USD.",
      review_note: "Validado contra saldo de apertura.",
      submitted_at: "2026-12-10T11:20:00.000Z",
      reviewed_at: "2026-12-10T15:10:00.000Z",
    },
    {
      id: "item-efs-2",
      tenant_id: "tenant-efs",
      checklist_id: "chk-efs-1",
      title: "Libro IVA Ventas & Compras (CSV)",
      description:
        "Exportación completa de comprobantes emitidos y recibidos del período.",
      required: 1,
      status: "submitted",
      submission_filename: "iva-andina-2026-12.csv",
      submission_note: "Exportado desde ERP con notas de crédito incluidas.",
      review_note: null,
      submitted_at: "2026-12-18T13:05:00.000Z",
      reviewed_at: null,
    },
    {
      id: "item-efs-3",
      tenant_id: "tenant-efs",
      checklist_id: "chk-efs-1",
      title: "Nómina y Recibos de Sueldo Firmados",
      description:
        "Archivo ZIP con recibos firmados digitalmente y cargas sociales.",
      required: 1,
      status: "rejected",
      submission_filename: "nomina-parcial-dic.zip",
      submission_note: "Subida preliminar de sucursal centro.",
      review_note: "Falta incluir sucursal oeste y comprobante F.931.",
      submitted_at: "2026-12-16T09:40:00.000Z",
      reviewed_at: "2026-12-16T16:00:00.000Z",
    },
    {
      id: "item-efs-4",
      tenant_id: "tenant-efs",
      checklist_id: "chk-efs-1",
      title: "Comprobantes de Retenciones Bancarias",
      description:
        "Certificados de retención de IIBB y Ganancias del mes en curso.",
      required: 1,
      status: "pending",
      submission_filename: null,
      submission_note: null,
      review_note: null,
      submitted_at: null,
      reviewed_at: null,
    },
    // chk-efs-2 (3 items)
    {
      id: "item-efs-5",
      tenant_id: "tenant-efs",
      checklist_id: "chk-efs-2",
      title: "Contrato Social e Inscripción Registral",
      description:
        "Estatuto actualizado con última designación de autoridades.",
      required: 1,
      status: "approved",
      submission_filename: "estatuto-clinica-parque-2026.pdf",
      submission_note: "Copia certificada por escribanía.",
      review_note: "Documentación societaria completa.",
      submitted_at: "2026-12-08T10:15:00.000Z",
      reviewed_at: "2026-12-08T14:30:00.000Z",
    },
    {
      id: "item-efs-6",
      tenant_id: "tenant-efs",
      checklist_id: "chk-efs-2",
      title: "Constancia Fiscal & Clave de Delegación",
      description:
        "PDF de inscripción tributaria vigente y alta de relación delegada.",
      required: 1,
      status: "submitted",
      submission_filename: "constancia-fiscal-clinica.pdf",
      submission_note: "Delegación habilitada esta mañana.",
      review_note: null,
      submitted_at: "2026-12-19T08:50:00.000Z",
      reviewed_at: null,
    },
    {
      id: "item-efs-7",
      tenant_id: "tenant-efs",
      checklist_id: "chk-efs-2",
      title: "Balance de Sumas y Saldos Inicial",
      description:
        "Balance de corte al cierre del trimestre anterior para migración.",
      required: 1,
      status: "pending",
      submission_filename: null,
      submission_note: null,
      review_note: null,
      submitted_at: null,
      reviewed_at: null,
    },
    // chk-ncs-1 (4 items)
    {
      id: "item-ncs-1",
      tenant_id: "tenant-ncs",
      checklist_id: "chk-ncs-1",
      title: "Manual de Marca & Paleta Oficial",
      description:
        "Brandbook en PDF con tipografías licenciadas y usos de logo.",
      required: 1,
      status: "approved",
      submission_filename: "kora-brandbook-v4.pdf",
      submission_note: "Versión final aprobada por dirección creativa.",
      review_note: "Tipografías verificadas y listas para producción.",
      submitted_at: "2026-12-07T12:00:00.000Z",
      reviewed_at: "2026-12-07T17:20:00.000Z",
    },
    {
      id: "item-ncs-2",
      tenant_id: "tenant-ncs",
      checklist_id: "chk-ncs-1",
      title: "Sesión Fotográfica de Producto (RAW/PNG)",
      description:
        "Fotos en alta resolución de empaques 250g y 1kg en fondo neutro.",
      required: 1,
      status: "submitted",
      submission_filename: "kora-packshots-q1.zip",
      submission_note: "24 tomas editadas en 4K + recortes PNG.",
      review_note: null,
      submitted_at: "2026-12-18T16:10:00.000Z",
      reviewed_at: null,
    },
    {
      id: "item-ncs-3",
      tenant_id: "tenant-ncs",
      checklist_id: "chk-ncs-1",
      title: "Brief de Copywriting & Mensajes Clave",
      description:
        "Documento con tono de voz, promociones de lanzamiento y disclaimers.",
      required: 1,
      status: "rejected",
      submission_filename: "brief-copy-borrador.docx",
      submission_note: "Primer borrador interno de marketing.",
      review_note:
        "Faltan los claims legales de origen y fecha exacta de promo.",
      submitted_at: "2026-12-15T14:00:00.000Z",
      reviewed_at: "2026-12-15T18:45:00.000Z",
    },
    {
      id: "item-ncs-4",
      tenant_id: "tenant-ncs",
      checklist_id: "chk-ncs-1",
      title: "Accesos a Meta Business & Google Ads",
      description:
        "Captura de confirmación de permisos de socio en cuentas publicitarias.",
      required: 0,
      status: "pending",
      submission_filename: null,
      submission_note: null,
      review_note: null,
      submitted_at: null,
      reviewed_at: null,
    },
    // chk-ncs-2 (3 items)
    {
      id: "item-ncs-5",
      tenant_id: "tenant-ncs",
      checklist_id: "chk-ncs-2",
      title: "Logotipos Vectoriales Editables (SVG/AI)",
      description:
        "Versiones horizontal, isotipo y monocromática en formato vectorial.",
      required: 1,
      status: "approved",
      submission_filename: "veloce-logos-master.zip",
      submission_note: "Incluye versiones dark y light.",
      review_note: "Vectores limpios y trazados convertidos a curvas.",
      submitted_at: "2026-12-09T11:30:00.000Z",
      reviewed_at: "2026-12-09T15:00:00.000Z",
    },
    {
      id: "item-ncs-6",
      tenant_id: "tenant-ncs",
      checklist_id: "chk-ncs-2",
      title: "Dossier de Prensa & Biografías Ejecutivas",
      description:
        "Texto aprobado para medios y retratos de fundadores en alta calidad.",
      required: 1,
      status: "submitted",
      submission_filename: "veloce-press-dossier.pdf",
      submission_note: "Aprobado por comunicaciones corporativas.",
      review_note: null,
      submitted_at: "2026-12-19T10:05:00.000Z",
      reviewed_at: null,
    },
    {
      id: "item-ncs-7",
      tenant_id: "tenant-ncs",
      checklist_id: "chk-ncs-2",
      title: "Aprobación Legal de Dominio & Redes",
      description:
        "Confirmación de registro de marca y handles oficiales reservados.",
      required: 1,
      status: "pending",
      submission_filename: null,
      submission_note: null,
      review_note: null,
      submitted_at: null,
      reviewed_at: null,
    },
  ];

  const seedAuditLogs = [
    {
      id: "audit-efs-1",
      tenant_id: "tenant-efs",
      actor_name: "Sofía Mendoza",
      actor_role: "client",
      action: "item.submitted",
      target_type: "checklist_item",
      target_id: "item-efs-1",
      detail: "Entregó extracto-banco-sur-2026-12.pdf en Cierre Fiscal Mensual",
      created_at: "2026-12-10T11:20:00.000Z",
    },
    {
      id: "audit-efs-2",
      tenant_id: "tenant-efs",
      actor_name: "Admin Estudio",
      actor_role: "admin",
      action: "item.approved",
      target_type: "checklist_item",
      target_id: "item-efs-1",
      detail: "Aprobó Extracto Bancario Consolidado (PDF)",
      created_at: "2026-12-10T15:10:00.000Z",
    },
    {
      id: "audit-efs-3",
      tenant_id: "tenant-efs",
      actor_name: "Contadora Senior",
      actor_role: "staff",
      action: "item.rejected",
      target_type: "checklist_item",
      target_id: "item-efs-3",
      detail:
        "Rechazó Nómina y Recibos de Sueldo Firmados: Falta incluir sucursal oeste y comprobante F.931.",
      created_at: "2026-12-16T16:00:00.000Z",
    },
    {
      id: "audit-efs-4",
      tenant_id: "tenant-efs",
      actor_name: "Sofía Mendoza",
      actor_role: "client",
      action: "item.submitted",
      target_type: "checklist_item",
      target_id: "item-efs-2",
      detail: "Entregó iva-andina-2026-12.csv para revisión",
      created_at: "2026-12-18T13:05:00.000Z",
    },
    {
      id: "audit-ncs-1",
      tenant_id: "tenant-ncs",
      actor_name: "Directora Creativa",
      actor_role: "admin",
      action: "item.approved",
      target_type: "checklist_item",
      target_id: "item-ncs-1",
      detail:
        "Aprobó Manual de Marca & Paleta Oficial para Kora Coffee Roasters",
      created_at: "2026-12-07T17:20:00.000Z",
    },
    {
      id: "audit-ncs-2",
      tenant_id: "tenant-ncs",
      actor_name: "Productora de Cuenta",
      actor_role: "staff",
      action: "item.rejected",
      target_type: "checklist_item",
      target_id: "item-ncs-3",
      detail:
        "Rechazó Brief de Copywriting & Mensajes Clave: Faltan los claims legales de origen y fecha exacta de promo.",
      created_at: "2026-12-15T18:45:00.000Z",
    },
    {
      id: "audit-ncs-3",
      tenant_id: "tenant-ncs",
      actor_name: "Camila Rojas",
      actor_role: "client",
      action: "item.submitted",
      target_type: "checklist_item",
      target_id: "item-ncs-2",
      detail: "Entregó kora-packshots-q1.zip para revisión",
      created_at: "2026-12-18T16:10:00.000Z",
    },
  ];

  ctx.sqlite.exec("BEGIN IMMEDIATE TRANSACTION;");
  try {
    const insertTenant = ctx.sqlite.prepare(
      `INSERT INTO tenants (id, slug, name, brand_color, logo_initials, support_email, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const t of seedTenants) {
      insertTenant.run(
        t.id,
        t.slug,
        t.name,
        t.brand_color,
        t.logo_initials,
        t.support_email,
        t.created_at,
      );
    }

    const insertClient = ctx.sqlite.prepare(
      `INSERT INTO clients (id, tenant_id, name, company_name, email, portal_slug, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const c of seedClients) {
      insertClient.run(
        c.id,
        c.tenant_id,
        c.name,
        c.company_name,
        c.email,
        c.portal_slug,
        c.status,
        c.created_at,
      );
    }

    const insertChecklist = ctx.sqlite.prepare(
      `INSERT INTO checklists (id, tenant_id, client_id, title, period_label, due_date, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const ch of seedChecklists) {
      insertChecklist.run(
        ch.id,
        ch.tenant_id,
        ch.client_id,
        ch.title,
        ch.period_label,
        ch.due_date,
        ch.created_at,
      );
    }

    const insertItem = ctx.sqlite.prepare(
      `INSERT INTO checklist_items (
         id, tenant_id, checklist_id, title, description, required, status,
         submission_filename, submission_note, review_note, submitted_at, reviewed_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const item of seedItems) {
      insertItem.run(
        item.id,
        item.tenant_id,
        item.checklist_id,
        item.title,
        item.description,
        item.required,
        item.status,
        item.submission_filename,
        item.submission_note,
        item.review_note,
        item.submitted_at,
        item.reviewed_at,
      );
    }

    const insertAudit = ctx.sqlite.prepare(
      `INSERT INTO audit_logs (
         id, tenant_id, actor_name, actor_role, action, target_type, target_id, detail, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const log of seedAuditLogs) {
      insertAudit.run(
        log.id,
        log.tenant_id,
        log.actor_name,
        log.actor_role,
        log.action,
        log.target_type,
        log.target_id,
        log.detail,
        log.created_at,
      );
    }

    ctx.sqlite.exec("COMMIT;");
  } catch (err) {
    ctx.sqlite.exec("ROLLBACK;");
    throw err;
  }

  return {
    seeded: true,
    tenants: seedTenants.length,
    clients: seedClients.length,
    checklists: seedChecklists.length,
    items: seedItems.length,
    auditLogs: seedAuditLogs.length,
  };
}

const isCli =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isCli) {
  const ctx = getDbContext();
  seedDatabase(ctx).then((res) => {
    console.log(
      `[clientvault] Seed ${res.seeded ? "completed" : "skipped (already seeded)"}: ${res.tenants} tenants, ${res.clients} clients, ${res.checklists} checklists, ${res.items} items, ${res.auditLogs} audit logs.`,
    );
  });
}
