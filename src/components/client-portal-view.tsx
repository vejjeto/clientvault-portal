"use client";

import type { ClientPortalViewDTO } from "@/core/portal";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileWarning,
  Globe,
  Lock,
  Moon,
  Send,
  Sun,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Lang = "es" | "en";

const COPY = {
  es: {
    backWorkspace: "Volver al workspace",
    passwordlessBadge: "Acceso sin contraseña verificado (HMAC-SHA256)",
    progressLabel: "Avance de documentación aprobada",
    filenamePlaceholder: "ej. retenciones-dic-2026.pdf",
    notePlaceholder: "Nota opcional para el equipo revisor...",
    submitBtn: "Enviar documento",
    submittedOk: "Documento enviado a revisión.",
    statusPending: "Pendiente",
    statusSubmitted: "En revisión",
    statusApproved: "Aprobado",
    statusRejected: "Rechazado",
    required: "Obligatorio",
    optional: "Opcional",
    submittedFile: "Archivo entregado",
    reviewNote: "Observación del estudio",
    invalidTitle: "Enlace mágico inválido o expirado",
    support: "Soporte",
  },
  en: {
    backWorkspace: "Back to workspace",
    passwordlessBadge: "Verified passwordless access (HMAC-SHA256)",
    progressLabel: "Approved documentation progress",
    filenamePlaceholder: "e.g. tax-certificates-dec-2026.pdf",
    notePlaceholder: "Optional note for reviewers...",
    submitBtn: "Submit document",
    submittedOk: "Document submitted for review.",
    statusPending: "Pending",
    statusSubmitted: "In review",
    statusApproved: "Approved",
    statusRejected: "Rejected",
    required: "Required",
    optional: "Optional",
    submittedFile: "Submitted file",
    reviewNote: "Reviewer note",
    invalidTitle: "Invalid or expired magic link",
    support: "Support",
  },
} as const;

export function ClientPortalView({ token }: { token: string }) {
  const [lang, setLang] = useState<Lang>("es");
  const [dark, setDark] = useState(true);
  const [portal, setPortal] = useState<ClientPortalViewDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [forms, setForms] = useState<
    Record<string, { filename: string; note: string }>
  >({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const t = COPY[lang];

  const loadPortal = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/portal/${encodeURIComponent(token)}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        portal?: ClientPortalViewDTO;
        detail?: string;
      };
      if (!res.ok || !data.portal) {
        throw new Error(data.detail ?? t.invalidTitle);
      }
      setPortal(data.portal);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.invalidTitle);
    } finally {
      setLoading(false);
    }
  }, [token, t.invalidTitle]);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    void loadPortal();
  }, [loadPortal]);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("cv-theme", next ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  };

  const handleSubmitItem = async (e: React.FormEvent, itemId: string) => {
    e.preventDefault();
    const entry = forms[itemId];
    if (!entry?.filename.trim()) return;
    setSubmittingId(itemId);
    setNotice(null);
    setError(null);

    try {
      const res = await fetch(
        `/api/portal/${encodeURIComponent(token)}/submit`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            itemId,
            filename: entry.filename.trim(),
            note: entry.note.trim() || undefined,
          }),
        },
      );
      const data = (await res.json()) as { detail?: string };
      if (!res.ok) {
        throw new Error(data.detail ?? "No se pudo enviar el documento");
      }
      setForms((prev) =>
        Object.fromEntries(
          Object.entries(prev).filter(([key]) => key !== itemId),
        ),
      );
      setNotice(t.submittedOk);
      await loadPortal();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al enviar");
    } finally {
      setSubmittingId(null);
    }
  };

  const accent = portal?.tenant.brandColor ?? "#6366f1";

  if (loading && !portal) {
    return (
      <div className="min-h-screen bg-zinc-50 px-4 py-10 dark:bg-[#09090b]">
        <div className="mx-auto max-w-4xl space-y-4">
          <div className="shimmer-block h-28 rounded-2xl" />
          <div className="shimmer-block h-64 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error && !portal) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 dark:bg-[#09090b]">
        <div className="w-full max-w-md rounded-2xl border border-rose-500/30 bg-white p-6 text-center shadow-sm dark:bg-zinc-950">
          <AlertTriangle className="mx-auto h-9 w-9 text-rose-500" />
          <h1 className="mt-3 text-lg font-semibold">{t.invalidTitle}</h1>
          <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
            {error}
          </p>
          <Link
            href="/demo"
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t.backWorkspace}
          </Link>
        </div>
      </div>
    );
  }

  if (!portal) return null;

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-[#09090b] dark:text-zinc-100">
      {/* White-label branded top banner */}
      <header style={{ backgroundColor: accent }} className="text-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-4 py-6 sm:px-6">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 text-base font-bold backdrop-blur">
              {portal.tenant.logoInitials}
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight">
                {portal.tenant.name}
              </h1>
              <p className="text-xs text-white/85">
                {portal.client.companyName} · {portal.client.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === "es" ? "en" : "es")}
              className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/25"
            >
              <Globe className="h-3.5 w-3.5" />
              {lang.toUpperCase()}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center justify-center rounded-lg bg-white/15 p-1.5 text-white hover:bg-white/25"
              aria-label="Cambiar tema"
            >
              {dark ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <Link
              href="/demo"
              className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/25"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t.backWorkspace}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-xs dark:border-zinc-800 dark:bg-zinc-950">
          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
            <Lock className="h-3.5 w-3.5" />
            {t.passwordlessBadge}
          </span>
          <span className="text-zinc-500 dark:text-zinc-400">
            {t.support}: {portal.tenant.supportEmail}
          </span>
        </div>

        {/* Progress Summary */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">{t.progressLabel}</span>
            <span className="font-mono font-semibold tabular-nums">
              {portal.progress.approvedItems}/{portal.progress.totalItems} (
              {portal.progress.completionRate}%)
            </span>
          </div>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${portal.progress.completionRate}%`,
                backgroundColor: accent,
              }}
            />
          </div>
        </section>

        {notice ? (
          <output className="block rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-300">
            {notice}
          </output>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300"
          >
            {error}
          </div>
        ) : null}

        {/* Checklists */}
        {portal.checklists.map((ch) => (
          <section
            key={ch.id}
            className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-900">
              <div>
                <h2 className="text-base font-semibold">{ch.title}</h2>
                <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                  {ch.periodLabel} · Due {ch.dueDate}
                </p>
              </div>
              <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-mono text-xs font-medium dark:bg-zinc-900">
                {ch.completionRate}%
              </span>
            </div>

            <div className="mt-3 divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
              {ch.items.map((item) => {
                const canSubmit =
                  item.status === "pending" || item.status === "rejected";
                const formValue = forms[item.id] ?? { filename: "", note: "" };

                return (
                  <div
                    key={item.id}
                    data-testid={`portal-item-${item.id}`}
                    className="space-y-3 py-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold">
                            {item.title}
                          </h3>
                          <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                            {item.required ? t.required : t.optional}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                          {item.description}
                        </p>
                      </div>

                      <div>
                        {item.status === "approved" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {t.statusApproved}
                          </span>
                        ) : item.status === "submitted" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-xs font-medium text-sky-700 dark:text-sky-300">
                            <FileCheck2 className="h-3.5 w-3.5" />
                            {t.statusSubmitted}
                          </span>
                        ) : item.status === "rejected" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                            <FileWarning className="h-3.5 w-3.5" />
                            {t.statusRejected}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                            <Clock className="h-3.5 w-3.5" />
                            {t.statusPending}
                          </span>
                        )}
                      </div>
                    </div>

                    {item.submissionFilename ? (
                      <p className="rounded-lg bg-zinc-100 px-3 py-2 font-mono text-xs text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                        {t.submittedFile}:{" "}
                        <strong>{item.submissionFilename}</strong>
                        {item.submissionNote ? ` — ${item.submissionNote}` : ""}
                      </p>
                    ) : null}

                    {item.reviewNote ? (
                      <p className="rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                        {t.reviewNote}: {item.reviewNote}
                      </p>
                    ) : null}

                    {canSubmit ? (
                      <form
                        onSubmit={(e) => void handleSubmitItem(e, item.id)}
                        className="grid gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60 sm:grid-cols-12"
                      >
                        <div className="relative sm:col-span-5">
                          <Upload className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                          <input
                            required
                            data-testid={`filename-input-${item.id}`}
                            placeholder={t.filenamePlaceholder}
                            value={formValue.filename}
                            onChange={(e) =>
                              setForms((prev) => ({
                                ...prev,
                                [item.id]: {
                                  ...formValue,
                                  filename: e.target.value,
                                },
                              }))
                            }
                            className="w-full rounded-lg border border-zinc-300 bg-white py-2 pl-8 pr-2.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
                          />
                        </div>
                        <input
                          data-testid={`note-input-${item.id}`}
                          placeholder={t.notePlaceholder}
                          value={formValue.note}
                          onChange={(e) =>
                            setForms((prev) => ({
                              ...prev,
                              [item.id]: {
                                ...formValue,
                                note: e.target.value,
                              },
                            }))
                          }
                          className="rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950 sm:col-span-4"
                        />
                        <button
                          type="submit"
                          data-testid={`submit-btn-${item.id}`}
                          disabled={submittingId === item.id}
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50 sm:col-span-3"
                          style={{ backgroundColor: accent }}
                        >
                          <Send className="h-3.5 w-3.5" />
                          {t.submitBtn}
                        </button>
                      </form>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}
