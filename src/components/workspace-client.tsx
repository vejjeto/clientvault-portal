"use client";

import type { UserRole } from "@/core/auth";
import type {
  AuditLogDTO,
  ChecklistWithItemsDTO,
  ClientDTO,
  TenantDTO,
  WorkspaceMetricsDTO,
} from "@/core/portal";
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  ExternalLink,
  FileCheck2,
  FileWarning,
  Globe,
  History,
  KeyRound,
  Moon,
  Palette,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sun,
  Users,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type Lang = "es" | "en";
type TabKey = "clients" | "branding" | "audit";

const COPY = {
  es: {
    subtitle: "Portal Multi-Tenant White-Label",
    tenantLabel: "Tenant activo",
    roleLabel: "Rol RBAC",
    kpiClients: "Clientes Activos",
    kpiPending: "Docs Pendientes",
    kpiSubmitted: "En Revisión",
    kpiCompletion: "Cumplimiento",
    tabClients: "Clientes & Checklists",
    tabBranding: "White-Label Branding",
    tabAudit: "Auditoría Inmutable",
    newClient: "Nuevo cliente",
    clientName: "Contacto",
    companyName: "Empresa",
    clientEmail: "Email",
    createClient: "Crear cliente",
    magicLink: "Magic Link",
    openPortal: "Abrir Portal Cliente",
    copyLink: "Copiar enlace",
    copied: "Copiado",
    approve: "Aprobar",
    reject: "Rechazar",
    reviewNotePlaceholder: "Nota de revisión opcional...",
    overdueBadge: "Vencido",
    copyReminder: "Copiar recordatorio",
    statusPending: "Pendiente",
    statusSubmitted: "En revisión",
    statusApproved: "Aprobado",
    statusRejected: "Rechazado",
    brandingTitle: "Identidad White-Label del Tenant",
    brandingDesc:
      "Personaliza color de marca, nombre comercial e iniciales. Los portales de tus clientes reflejan este branding al instante.",
    brandingAdminOnly:
      "Solo el rol Admin puede modificar el branding white-label. Cambia a Admin para guardar.",
    brandName: "Nombre de la firma / agencia",
    brandColor: "Color de acento HEX",
    brandInitials: "Iniciales de logo (1-3)",
    brandSupport: "Email de soporte",
    saveBranding: "Guardar branding",
    livePreview: "Vista previa del portal cliente",
    auditChartTitle: "Estado documental por cliente",
    auditTableTitle: "Bitácora inmutable (append-only)",
    colTime: "Fecha",
    colActor: "Actor",
    colAction: "Acción",
    colDetail: "Detalle",
    viewerHint:
      "Modo solo lectura (Viewer): cambia a Admin o Staff para operar.",
    apiDocs: "API Docs",
    emptyClients: "No hay clientes registrados en este tenant.",
    submittedFile: "Archivo enviado",
    reviewFeedback: "Observación",
  },
  en: {
    subtitle: "Multi-Tenant White-Label Portal",
    tenantLabel: "Active Tenant",
    roleLabel: "RBAC Role",
    kpiClients: "Active Clients",
    kpiPending: "Pending Docs",
    kpiSubmitted: "In Review",
    kpiCompletion: "Completion",
    tabClients: "Clients & Checklists",
    tabBranding: "White-Label Branding",
    tabAudit: "Immutable Audit",
    newClient: "New client",
    clientName: "Contact",
    companyName: "Company",
    clientEmail: "Email",
    createClient: "Create client",
    magicLink: "Magic Link",
    openPortal: "Open Client Portal",
    copyLink: "Copy link",
    copied: "Copied",
    approve: "Approve",
    reject: "Reject",
    reviewNotePlaceholder: "Optional review note...",
    overdueBadge: "Overdue",
    copyReminder: "Copy reminder",
    statusPending: "Pending",
    statusSubmitted: "In review",
    statusApproved: "Approved",
    statusRejected: "Rejected",
    brandingTitle: "Tenant White-Label Identity",
    brandingDesc:
      "Customize brand color, firm name, and initials. Client portals inherit this branding immediately.",
    brandingAdminOnly:
      "Only Admin role can update white-label branding. Switch to Admin to save.",
    brandName: "Firm / agency name",
    brandColor: "Accent HEX color",
    brandInitials: "Logo initials (1-3)",
    brandSupport: "Support email",
    saveBranding: "Save branding",
    livePreview: "Live client portal preview",
    auditChartTitle: "Document status by client",
    auditTableTitle: "Immutable audit trail (append-only)",
    colTime: "Timestamp",
    colActor: "Actor",
    colAction: "Action",
    colDetail: "Detail",
    viewerHint: "Read-only mode (Viewer): switch to Admin or Staff to mutate.",
    apiDocs: "API Docs",
    emptyClients: "No clients registered in this tenant.",
    submittedFile: "Submitted file",
    reviewFeedback: "Review note",
  },
} as const;

const COLOR_SWATCHES = [
  "#6366f1",
  "#10b981",
  "#0ea5e9",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
];

function StatusBadge({
  status,
  t,
}: {
  status: "pending" | "submitted" | "approved" | "rejected";
  t: (typeof COPY)[Lang];
}) {
  if (status === "approved") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5" />
        {t.statusApproved}
      </span>
    );
  }
  if (status === "submitted") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-xs font-medium text-sky-700 dark:text-sky-300">
        <FileCheck2 className="h-3.5 w-3.5" />
        {t.statusSubmitted}
      </span>
    );
  }
  if (status === "rejected") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-xs font-medium text-rose-700 dark:text-rose-300">
        <FileWarning className="h-3.5 w-3.5" />
        {t.statusRejected}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
      <Clock className="h-3.5 w-3.5" />
      {t.statusPending}
    </span>
  );
}

export function WorkspaceClient() {
  const [lang, setLang] = useState<Lang>("es");
  const [dark, setDark] = useState(true);
  const [tab, setTab] = useState<TabKey>("clients");

  const [tenants, setTenants] = useState<TenantDTO[]>([]);
  const [activeTenant, setActiveTenant] = useState<TenantDTO | null>(null);
  const [role, setRole] = useState<UserRole>("admin");
  const [clients, setClients] = useState<ClientDTO[]>([]);
  const [checklists, setChecklists] = useState<ChecklistWithItemsDTO[]>([]);
  const [metrics, setMetrics] = useState<WorkspaceMetricsDTO | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [magicLinks, setMagicLinks] = useState<
    Record<string, { path: string; url: string }>
  >({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [showNewClient, setShowNewClient] = useState(false);
  const [newClientForm, setNewClientForm] = useState({
    name: "",
    companyName: "",
    email: "",
  });

  const [brandForm, setBrandForm] = useState({
    name: "",
    brandColor: "#6366f1",
    logoInitials: "EF",
    supportEmail: "",
  });

  const t = COPY[lang];

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const [sessionRes, tenantsRes, clientsRes, checklistsRes, auditRes] =
        await Promise.all([
          fetch("/api/auth/session", { cache: "no-store" }),
          fetch("/api/tenants", { cache: "no-store" }),
          fetch("/api/clients", { cache: "no-store" }),
          fetch("/api/checklists", { cache: "no-store" }),
          fetch("/api/audit?limit=50", { cache: "no-store" }),
        ]);

      const sessionData = (await sessionRes.json()) as {
        session?: { role: UserRole; tenantId: string };
      };
      const tenantsData = (await tenantsRes.json()) as {
        activeTenant?: TenantDTO;
        tenants?: TenantDTO[];
      };
      const clientsData = (await clientsRes.json()) as {
        clients?: ClientDTO[];
      };
      const checklistsData = (await checklistsRes.json()) as {
        checklists?: ChecklistWithItemsDTO[];
        metrics?: WorkspaceMetricsDTO;
      };
      const auditData = (await auditRes.json()) as { logs?: AuditLogDTO[] };

      if (sessionData.session) setRole(sessionData.session.role);
      if (tenantsData.tenants) setTenants(tenantsData.tenants);
      if (tenantsData.activeTenant) {
        setActiveTenant(tenantsData.activeTenant);
        setBrandForm({
          name: tenantsData.activeTenant.name,
          brandColor: tenantsData.activeTenant.brandColor,
          logoInitials: tenantsData.activeTenant.logoInitials,
          supportEmail: tenantsData.activeTenant.supportEmail,
        });
      }
      setClients(clientsData.clients ?? []);
      setChecklists(checklistsData.checklists ?? []);
      setMetrics(checklistsData.metrics ?? null);
      setAuditLogs(auditData.logs ?? []);
    } catch (err) {
      setBanner({
        kind: "err",
        text: err instanceof Error ? err.message : "Error cargando workspace",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    void loadWorkspace();
  }, [loadWorkspace]);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("cv-theme", next ? "dark" : "light");
    } catch {
      // ignore storage restrictions
    }
  };

  const switchSession = async (nextTenantId: string, nextRole: UserRole) => {
    setBusyKey("session");
    setBanner(null);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId: nextTenantId, role: nextRole }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { detail?: string };
        throw new Error(err.detail ?? "No se pudo cambiar de sesión");
      }
      setMagicLinks({});
      await loadWorkspace();
    } catch (err) {
      setBanner({
        kind: "err",
        text: err instanceof Error ? err.message : "Error de sesión",
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleIssueMagicLink = async (clientId: string) => {
    setBusyKey(`magic-${clientId}`);
    setBanner(null);
    try {
      const res = await fetch(`/api/clients/${clientId}/magic-link`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        magicLink?: { path: string; url: string };
        detail?: string;
      };
      if (!res.ok || !data.magicLink) {
        throw new Error(data.detail ?? "No se pudo generar el Magic Link");
      }
      const origin = window.location.origin;
      setMagicLinks((prev) => ({
        ...prev,
        [clientId]: {
          path: data.magicLink!.path,
          url: `${origin}${data.magicLink!.path}`,
        },
      }));
      setBanner({
        kind: "ok",
        text:
          lang === "es"
            ? "Magic Link HMAC-SHA256 generado y auditado."
            : "HMAC-SHA256 Magic Link issued and audited.",
      });
      const auditRes = await fetch("/api/audit?limit=50", {
        cache: "no-store",
      });
      const auditData = (await auditRes.json()) as { logs?: AuditLogDTO[] };
      setAuditLogs(auditData.logs ?? []);
    } catch (err) {
      setBanner({
        kind: "err",
        text: err instanceof Error ? err.message : "Error generando enlace",
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleReviewItem = async (
    itemId: string,
    decision: "approved" | "rejected",
  ) => {
    setBusyKey(`review-${itemId}`);
    setBanner(null);
    try {
      const res = await fetch(`/api/items/${itemId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          reviewNote: reviewNotes[itemId]?.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { detail?: string };
      if (!res.ok) {
        throw new Error(data.detail ?? "No se pudo revisar el documento");
      }
      setReviewNotes((prev) =>
        Object.fromEntries(
          Object.entries(prev).filter(([key]) => key !== itemId),
        ),
      );
      await loadWorkspace();
    } catch (err) {
      setBanner({
        kind: "err",
        text: err instanceof Error ? err.message : "Error al revisar",
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey("create-client");
    setBanner(null);
    try {
      const res = await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newClientForm),
      });
      const data = (await res.json()) as { detail?: string };
      if (!res.ok) {
        throw new Error(data.detail ?? "Error creando cliente");
      }
      setNewClientForm({ name: "", companyName: "", email: "" });
      setShowNewClient(false);
      await loadWorkspace();
    } catch (err) {
      setBanner({
        kind: "err",
        text: err instanceof Error ? err.message : "Error creando cliente",
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey("branding");
    setBanner(null);
    try {
      const res = await fetch("/api/tenants", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(brandForm),
      });
      const data = (await res.json()) as { detail?: string };
      if (!res.ok) {
        throw new Error(data.detail ?? "No autorizado para editar branding");
      }
      setBanner({
        kind: "ok",
        text:
          lang === "es"
            ? "Branding white-label actualizado y registrado en auditoría."
            : "White-label branding updated and recorded in audit log.",
      });
      await loadWorkspace();
    } catch (err) {
      setBanner({
        kind: "err",
        text: err instanceof Error ? err.message : "Error actualizando marca",
      });
    } finally {
      setBusyKey(null);
    }
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // clipboard blocked in headless mode
    }
  };

  const accent = activeTenant?.brandColor ?? "#6366f1";
  const canOperate = role === "admin" || role === "staff";

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-[#09090b] dark:text-zinc-100">
      {/* Top White-Label Workspace Header */}
      <header className="sticky top-0 z-20 border-b border-zinc-200/80 bg-white/90 backdrop-blur dark:border-zinc-800/80 dark:bg-zinc-950/90">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold text-white shadow-sm transition-colors"
              style={{ backgroundColor: accent }}
              data-testid="tenant-logo-badge"
            >
              {activeTenant?.logoInitials ?? "CV"}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-semibold tracking-tight">
                  {activeTenant?.name ?? "ClientVault Portal"}
                </h1>
                <span className="hidden rounded-md border border-zinc-200 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400 sm:inline-block">
                  ClientVault
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {t.subtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Tenant Switcher */}
            <label className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
              <Building2 className="h-3.5 w-3.5 text-zinc-500" />
              <span className="sr-only">{t.tenantLabel}</span>
              <select
                aria-label={t.tenantLabel}
                data-testid="tenant-switcher"
                value={activeTenant?.id ?? ""}
                disabled={busyKey === "session"}
                onChange={(e) => void switchSession(e.target.value, role)}
                className="bg-transparent font-medium text-zinc-900 focus:outline-none dark:text-zinc-100"
              >
                {tenants.map((tn) => (
                  <option
                    key={tn.id}
                    value={tn.id}
                    className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    {tn.name}
                  </option>
                ))}
              </select>
            </label>

            {/* RBAC Role Switcher */}
            <label className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
              <ShieldCheck className="h-3.5 w-3.5 text-zinc-500" />
              <span className="sr-only">{t.roleLabel}</span>
              <select
                aria-label={t.roleLabel}
                data-testid="role-switcher"
                value={role}
                disabled={busyKey === "session"}
                onChange={(e) =>
                  void switchSession(
                    activeTenant?.id ?? "tenant-efs",
                    e.target.value as UserRole,
                  )
                }
                className="bg-transparent font-medium text-zinc-900 focus:outline-none dark:text-zinc-100"
              >
                <option
                  value="admin"
                  className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  Admin
                </option>
                <option
                  value="staff"
                  className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  Staff
                </option>
                <option
                  value="viewer"
                  className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  Viewer
                </option>
              </select>
            </label>

            <button
              type="button"
              onClick={() => setLang(lang === "es" ? "en" : "es")}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
              aria-label="Cambiar idioma"
            >
              <Globe className="h-3.5 w-3.5" />
              {lang.toUpperCase()}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center justify-center rounded-lg border border-zinc-200 p-1.5 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
              aria-label="Cambiar tema"
            >
              {dark ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <a
              href="/api/docs"
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900 md:inline-flex"
            >
              {t.apiDocs}
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {banner ? (
          <output
            className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-sm ${
              banner.kind === "ok"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
            }`}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-xs underline opacity-80 hover:opacity-100"
            >
              OK
            </button>
          </output>
        ) : null}

        {!canOperate ? (
          <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>{t.viewerHint}</span>
          </div>
        ) : null}

        {/* KPI Cards */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span>{t.kpiClients}</span>
              <Users className="h-4 w-4" style={{ color: accent }} />
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums">
              {metrics?.activeClients ?? 0}
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span>{t.kpiPending}</span>
              <Clock className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums">
              {(metrics?.pendingItems ?? 0) + (metrics?.rejectedItems ?? 0)}
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span>{t.kpiSubmitted}</span>
              <ClipboardCheck className="h-4 w-4 text-sky-500" />
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums">
              {metrics?.submittedItems ?? 0}
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span>{t.kpiCompletion}</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums">
              {metrics?.completionRate ?? 0}%
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${metrics?.completionRate ?? 0}%`,
                  backgroundColor: accent,
                }}
              />
            </div>
          </div>
        </section>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800">
          <div className="flex flex-wrap gap-2" role="tablist">
            {(
              [
                { id: "clients", label: t.tabClients, icon: ClipboardCheck },
                { id: "branding", label: t.tabBranding, icon: Palette },
                { id: "audit", label: t.tabAudit, icon: History },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                    active
                      ? "text-white shadow-sm"
                      : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900"
                  }`}
                  style={active ? { backgroundColor: accent } : undefined}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {tab === "clients" && canOperate ? (
              <button
                type="button"
                onClick={() => setShowNewClient((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-white shadow-sm transition hover:opacity-90"
                style={{ backgroundColor: accent }}
              >
                <Plus className="h-3.5 w-3.5" />
                {t.newClient}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void loadWorkspace()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900"
              aria-label="Refrescar"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>

        {/* TAB 1: Clients & Checklists */}
        {tab === "clients" ? (
          <div className="space-y-5">
            {showNewClient && canOperate ? (
              <form
                onSubmit={handleCreateClient}
                className="grid gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 sm:grid-cols-4"
              >
                <input
                  required
                  placeholder={t.clientName}
                  value={newClientForm.name}
                  onChange={(e) =>
                    setNewClientForm((f) => ({ ...f, name: e.target.value }))
                  }
                  className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"
                />
                <input
                  required
                  placeholder={t.companyName}
                  value={newClientForm.companyName}
                  onChange={(e) =>
                    setNewClientForm((f) => ({
                      ...f,
                      companyName: e.target.value,
                    }))
                  }
                  className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"
                />
                <input
                  required
                  type="email"
                  placeholder={t.clientEmail}
                  value={newClientForm.email}
                  onChange={(e) =>
                    setNewClientForm((f) => ({ ...f, email: e.target.value }))
                  }
                  className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"
                />
                <button
                  type="submit"
                  disabled={busyKey === "create-client"}
                  className="rounded-lg px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: accent }}
                >
                  {t.createClient}
                </button>
              </form>
            ) : null}

            {clients.length === 0 && !loading ? (
              <div className="rounded-2xl border border-dashed border-zinc-300 p-10 text-center text-sm text-zinc-500 dark:border-zinc-800">
                {t.emptyClients}
              </div>
            ) : (
              clients.map((client) => {
                const clientChecklists = checklists.filter(
                  (ch) => ch.clientId === client.id,
                );
                const generated = magicLinks[client.id];
                return (
                  <article
                    key={client.id}
                    data-testid={`client-card-${client.id}`}
                    className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-100 pb-4 dark:border-zinc-900">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-semibold">
                            {client.companyName}
                          </h2>
                          <span className="rounded-full border border-zinc-200 px-2 py-0.5 text-[11px] font-medium capitalize text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
                            {client.status}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                          {client.name} · {client.email}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="mr-2 text-right">
                          <p className="text-xs font-semibold tabular-nums">
                            {client.approvedItems}/{client.totalItems} (
                            {client.completionRate}%)
                          </p>
                          <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${client.completionRate}%`,
                                backgroundColor: accent,
                              }}
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={
                            !canOperate || busyKey === `magic-${client.id}`
                          }
                          data-testid={`magic-link-btn-${client.id}`}
                          onClick={() => void handleIssueMagicLink(client.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                          style={{ backgroundColor: accent }}
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          {t.magicLink}
                        </button>
                      </div>
                    </div>

                    {generated ? (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900/70">
                        <code className="max-w-xl truncate font-mono text-[11px] text-zinc-700 dark:text-zinc-300">
                          {generated.url}
                        </code>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void copyText(`ml-${client.id}`, generated.url)
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-2.5 py-1 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                          >
                            {copiedId === `ml-${client.id}` ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            {copiedId === `ml-${client.id}`
                              ? t.copied
                              : t.copyLink}
                          </button>
                          <Link
                            href={generated.path}
                            data-testid={`open-portal-link-${client.id}`}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-white"
                            style={{ backgroundColor: accent }}
                          >
                            {t.openPortal}
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        </div>
                      </div>
                    ) : null}

                    {/* Checklists for this client */}
                    <div className="mt-4 space-y-4">
                      {clientChecklists.map((ch) => (
                        <div
                          key={ch.id}
                          className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800/80 dark:bg-zinc-900/40"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h3 className="text-sm font-semibold">
                                {ch.title}
                              </h3>
                              <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                                {ch.periodLabel} · Due {ch.dueDate}
                              </p>
                            </div>

                            {ch.isOverdue && ch.overdueReminder ? (
                              <div className="flex items-center gap-2">
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-xs font-medium text-rose-600 dark:text-rose-300">
                                  <AlertTriangle className="h-3.5 w-3.5" />
                                  {t.overdueBadge}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void copyText(
                                      `rem-${ch.id}`,
                                      ch.overdueReminder!,
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-2.5 py-1 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                                >
                                  {copiedId === `rem-${ch.id}` ? (
                                    <Check className="h-3 w-3 text-emerald-500" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                  {copiedId === `rem-${ch.id}`
                                    ? t.copied
                                    : t.copyReminder}
                                </button>
                              </div>
                            ) : null}
                          </div>

                          <div className="mt-3 divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
                            {ch.items.map((item) => (
                              <div
                                key={item.id}
                                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-medium">
                                      {item.title}
                                    </span>
                                    <StatusBadge status={item.status} t={t} />
                                  </div>
                                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                                    {item.description}
                                  </p>
                                  {item.submissionFilename ? (
                                    <p className="mt-1 font-mono text-xs text-zinc-700 dark:text-zinc-300">
                                      {t.submittedFile}:{" "}
                                      <strong>{item.submissionFilename}</strong>
                                      {item.submissionNote
                                        ? ` — ${item.submissionNote}`
                                        : ""}
                                    </p>
                                  ) : null}
                                  {item.reviewNote ? (
                                    <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                                      {t.reviewFeedback}: {item.reviewNote}
                                    </p>
                                  ) : null}
                                </div>

                                {item.status === "submitted" ? (
                                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                                    <input
                                      type="text"
                                      disabled={!canOperate}
                                      placeholder={t.reviewNotePlaceholder}
                                      value={reviewNotes[item.id] ?? ""}
                                      onChange={(e) =>
                                        setReviewNotes((prev) => ({
                                          ...prev,
                                          [item.id]: e.target.value,
                                        }))
                                      }
                                      className="w-44 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950 disabled:opacity-50"
                                    />
                                    <button
                                      type="button"
                                      disabled={
                                        !canOperate ||
                                        busyKey === `review-${item.id}`
                                      }
                                      onClick={() =>
                                        void handleReviewItem(
                                          item.id,
                                          "approved",
                                        )
                                      }
                                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      {t.approve}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={
                                        !canOperate ||
                                        busyKey === `review-${item.id}`
                                      }
                                      onClick={() =>
                                        void handleReviewItem(
                                          item.id,
                                          "rejected",
                                        )
                                      }
                                      className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                      <XCircle className="h-3.5 w-3.5" />
                                      {t.reject}
                                    </button>
                                  </div>
                                ) : null}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        ) : null}

        {/* TAB 2: White-Label Branding */}
        {tab === "branding" ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <form
              onSubmit={handleSaveBranding}
              className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
            >
              <div>
                <h2 className="text-base font-semibold">{t.brandingTitle}</h2>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  {t.brandingDesc}
                </p>
              </div>

              {role !== "admin" ? (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
                  {t.brandingAdminOnly}
                </div>
              ) : null}

              <div className="space-y-3">
                <label className="block text-xs font-medium">
                  {t.brandName}
                  <input
                    required
                    value={brandForm.name}
                    onChange={(e) =>
                      setBrandForm((f) => ({ ...f, name: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"
                  />
                </label>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-medium">
                    {t.brandColor}
                    <input
                      required
                      pattern="^#[0-9a-fA-F]{6}$"
                      value={brandForm.brandColor}
                      onChange={(e) =>
                        setBrandForm((f) => ({
                          ...f,
                          brandColor: e.target.value,
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 font-mono text-sm dark:border-zinc-700"
                    />
                  </label>
                  <label className="block text-xs font-medium">
                    {t.brandInitials}
                    <input
                      required
                      maxLength={3}
                      value={brandForm.logoInitials}
                      onChange={(e) =>
                        setBrandForm((f) => ({
                          ...f,
                          logoInitials: e.target.value.toUpperCase(),
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 font-mono text-sm uppercase dark:border-zinc-700"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-2">
                  {COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() =>
                        setBrandForm((f) => ({ ...f, brandColor: hex }))
                      }
                      className="h-7 w-7 rounded-full border-2 border-white shadow-sm ring-1 ring-zinc-300 dark:border-zinc-900 dark:ring-zinc-700"
                      style={{ backgroundColor: hex }}
                      aria-label={`Color ${hex}`}
                    />
                  ))}
                </div>

                <label className="block text-xs font-medium">
                  {t.brandSupport}
                  <input
                    required
                    type="email"
                    value={brandForm.supportEmail}
                    onChange={(e) =>
                      setBrandForm((f) => ({
                        ...f,
                        supportEmail: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={busyKey === "branding"}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: brandForm.brandColor || accent }}
              >
                <Palette className="h-3.5 w-3.5" />
                {t.saveBranding}
              </button>
            </form>

            {/* Live White-Label Preview */}
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {t.livePreview}
              </p>
              <div className="mt-4 overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-800">
                <div
                  className="p-5 text-white"
                  style={{ backgroundColor: brandForm.brandColor || accent }}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/20 text-base font-bold backdrop-blur">
                      {brandForm.logoInitials || "CV"}
                    </div>
                    <div>
                      <p className="text-base font-semibold">
                        {brandForm.name || "White-Label Firm"}
                      </p>
                      <p className="text-xs opacity-90">
                        {brandForm.supportEmail || "soporte@firma.example"}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="space-y-3 bg-zinc-50 p-5 dark:bg-zinc-900/60">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">Progreso del checklist</span>
                    <span className="font-mono font-semibold">75%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                    <div
                      className="h-full w-3/4 rounded-full"
                      style={{
                        backgroundColor: brandForm.brandColor || accent,
                      }}
                    />
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Acceso seguro sin contraseñas mediante Magic Link firmado
                    con HMAC-SHA256.
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* TAB 3: Immutable Audit Log + Recharts */}
        {tab === "audit" ? (
          <div className="space-y-6">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
              <h2 className="text-sm font-semibold">{t.auditChartTitle}</h2>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics?.byClient ?? []}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(113,113,122,0.2)"
                    />
                    <XAxis
                      dataKey="companyName"
                      tick={{ fontSize: 11, fill: "#a1a1aa" }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "#a1a1aa" }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#18181b",
                        borderColor: "#27272a",
                        borderRadius: "0.75rem",
                        fontSize: "12px",
                        color: "#f4f4f5",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar
                      dataKey="approved"
                      name={t.statusApproved}
                      stackId="a"
                      fill="#10b981"
                      radius={[0, 0, 0, 0]}
                    />
                    <Bar
                      dataKey="submitted"
                      name={t.statusSubmitted}
                      stackId="a"
                      fill="#0ea5e9"
                    />
                    <Bar
                      dataKey="pending"
                      name={t.statusPending}
                      stackId="a"
                      fill="#f59e0b"
                    />
                    <Bar
                      dataKey="rejected"
                      name={t.statusRejected}
                      stackId="a"
                      fill="#f43f5e"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
              <div className="border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
                <h2 className="text-sm font-semibold">{t.auditTableTitle}</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">{t.colTime}</th>
                      <th className="px-4 py-2.5 font-medium">{t.colActor}</th>
                      <th className="px-4 py-2.5 font-medium">{t.colAction}</th>
                      <th className="px-4 py-2.5 font-medium">{t.colDetail}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] text-zinc-500">
                          {new Date(log.createdAt).toLocaleString()}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5">
                          <span className="font-medium">{log.actorName}</span>{" "}
                          <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                            {log.actorRole}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px]">
                          {log.action}
                        </td>
                        <td className="px-4 py-2.5 text-zinc-700 dark:text-zinc-300">
                          {log.detail}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
