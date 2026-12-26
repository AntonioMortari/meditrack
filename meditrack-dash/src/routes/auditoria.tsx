import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { FormSelect } from "@/components/FormSelect";
import { RequireAction } from "@/components/RequireAction";
import { TablePagination } from "@/components/TablePagination";
import { toast } from "sonner";
import { auditActor, auditDetail, auditMeta, downloadText, ENTITY_LABELS } from "@/lib/audit";
import { requireAuth } from "@/lib/auth";
import { useDebouncedValue } from "@/lib/debounce";
import { TONE_CLASSES } from "@/lib/doses";
import { exportAudit } from "@/lib/api";
import { useAudit } from "@/lib/queries";
import { formatDateTimeFull } from "@/lib/time";
import { AUDIT_ENTITIES, type AuditEntity, type AuditEntry } from "@/lib/types";

const PAGE_SIZE = 20;

type Search = {
  entity?: AuditEntity;
  result?: "failed";
  from?: string;
  to?: string;
  q?: string;
  page?: number;
};

const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

export const Route = createFileRoute("/auditoria")({
  beforeLoad: requireAuth,
  validateSearch: (s: Record<string, unknown>): Search => ({
    entity: AUDIT_ENTITIES.includes(s.entity as AuditEntity)
      ? (s.entity as AuditEntity)
      : undefined,
    result: s.result === "failed" ? "failed" : undefined,
    from: isDate(s.from) ? s.from : undefined,
    to: isDate(s.to) ? s.to : undefined,
    q: typeof s.q === "string" && s.q ? s.q : undefined,
    page: Number(s.page) > 1 ? Math.floor(Number(s.page)) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Auditoria — MediTrack" },
      { name: "description", content: "Quem fez o quê e quando no sistema." },
    ],
  }),
  component: () => (
    <RequireAction action="audit:read">
      <AuditoriaPage />
    </RequireAction>
  ),
});

function EntryRow({ entry }: { entry: AuditEntry }) {
  const meta = auditMeta(entry.action);
  const detail = auditDetail(entry);
  return (
    <tr className="border-t border-border align-top">
      <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground tabular-nums">
        {formatDateTimeFull(entry.createdAt)}
      </td>
      <td className="px-4 py-3 text-sm">
        <p className="font-semibold text-foreground">{auditActor(entry)}</p>
        {entry.actorName && entry.actorEmail && (
          <p className="text-xs text-muted-foreground">{entry.actorEmail}</p>
        )}
      </td>
      <td className="px-4 py-3">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
            entry.success ? TONE_CLASSES[meta.tone] : TONE_CLASSES.danger
          }`}
        >
          <span className="material-symbols-outlined" style={{ fontSize: 14 }} aria-hidden>
            {meta.icon}
          </span>
          {meta.label}
          {!entry.success && " (falhou)"}
        </span>
      </td>
      <td className="px-4 py-3 text-sm">
        {entry.entityLabel ? (
          entry.residentId && entry.entity === "Resident" && entry.action !== "resident.delete" ? (
            <Link
              to="/residentes/$id"
              params={{ id: entry.residentId }}
              className="font-semibold text-primary hover:underline"
            >
              {entry.entityLabel}
            </Link>
          ) : (
            <span className="font-semibold text-foreground">{entry.entityLabel}</span>
          )
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
        {detail && <p className="text-xs text-muted-foreground mt-0.5">{detail}</p>}
      </td>
    </tr>
  );
}

function AuditoriaPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/auditoria" });
  const setSearch = (patch: Partial<Search>) =>
    navigate({ search: (prev) => ({ ...prev, page: undefined, ...patch }), replace: true });

  const [text, setText] = useState(search.q ?? "");
  const q = useDebouncedValue(text.trim(), 300);
  const page = search.page ?? 1;

  const { data, isPending, isError, error, refetch, isFetching } = useAudit({
    page,
    pageSize: PAGE_SIZE,
    q: q || undefined,
    entity: search.entity,
    success: search.result === "failed" ? "false" : undefined,
    from: search.from,
    to: search.to,
  });

  const [exporting, setExporting] = useState(false);
  const exportCsv = async () => {
    setExporting(true);
    try {
      const { csv, truncated } = await exportAudit({
        q: q || undefined,
        entity: search.entity,
        success: search.result === "failed" ? "false" : undefined,
        from: search.from,
        to: search.to,
      });
      downloadText(`auditoria-${new Date().toISOString().slice(0, 10)}.csv`, csv);
      if (truncated)
        toast.warning(
          "Arquivo limitado aos 10.000 registros mais recentes. Restrinja os filtros para exportar o restante.",
        );
      else toast.success("Exportação pronta");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível exportar");
    } finally {
      setExporting(false);
    }
  };

  const filtered = !!(search.entity || search.result || search.from || search.to || q);

  return (
    <AdminShell
      title="Auditoria"
      subtitle="Registro de quem fez o quê e quando. Só leitura: nada aqui pode ser editado ou apagado."
    >
      <section className="rounded-2xl border border-border bg-card p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <input
            type="search"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setSearch({ q: e.target.value.trim() || undefined });
            }}
            placeholder="Buscar por pessoa ou registro"
            aria-label="Buscar por pessoa ou registro"
            className="rounded-xl border border-input bg-background px-3 py-2 text-sm xl:col-span-2"
          />
          <FormSelect
            value={search.entity ?? "all"}
            onChange={(v) => setSearch({ entity: v === "all" ? undefined : (v as AuditEntity) })}
            options={[
              { value: "all", label: "Todas as áreas" },
              ...AUDIT_ENTITIES.map((e) => ({ value: e, label: ENTITY_LABELS[e] })),
            ]}
          />
          <FormSelect
            value={search.result ?? "all"}
            onChange={(v) => setSearch({ result: v === "failed" ? "failed" : undefined })}
            options={[
              { value: "all", label: "Todos os resultados" },
              { value: "failed", label: "Só falhas de acesso" },
            ]}
          />
          <div className="flex items-center gap-2">
            <input
              type="date"
              aria-label="De"
              value={search.from ?? ""}
              onChange={(e) => setSearch({ from: e.target.value || undefined })}
              className="min-w-0 flex-1 rounded-xl border border-input bg-background px-2 py-2 text-sm"
            />
            <span className="text-xs text-muted-foreground">até</span>
            <input
              type="date"
              aria-label="Até"
              value={search.to ?? ""}
              onChange={(e) => setSearch({ to: e.target.value || undefined })}
              className="min-w-0 flex-1 rounded-xl border border-input bg-background px-2 py-2 text-sm"
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={exportCsv}
            disabled={exporting}
            className="inline-flex items-center gap-2 rounded-xl border border-input px-3 py-2 text-sm font-semibold hover:bg-accent transition disabled:opacity-60"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden>
              download
            </span>
            {exporting ? "Exportando…" : "Exportar CSV"}
          </button>
          <span className="text-xs text-muted-foreground">
            Respeita os filtros acima, até os 10.000 registros mais recentes. A exportação também
            fica registrada.
          </span>
          {filtered && (
            <button
              type="button"
              onClick={() => {
                setText("");
                navigate({ search: {}, replace: true });
              }}
              className="text-sm font-semibold text-primary hover:underline"
            >
              Limpar filtros
            </button>
          )}
        </div>
      </section>

      {isPending ? (
        <div className="flex items-center justify-center p-20">
          <span
            className="material-symbols-outlined animate-spin text-primary"
            style={{ fontSize: 40 }}
          >
            progress_activity
          </span>
        </div>
      ) : isError ? (
        <section className="rounded-2xl border border-border bg-card p-10 text-center">
          <h2 className="text-base font-bold text-foreground">
            Não foi possível carregar a auditoria
          </h2>
          <p className="text-sm text-muted-foreground mt-1">{error.message}</p>
          <button
            onClick={() => refetch()}
            className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition"
          >
            Tentar novamente
          </button>
        </section>
      ) : data.items.length === 0 ? (
        <section className="rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
          {filtered ? "Nenhum registro com esses filtros." : "Ainda não há registros de auditoria."}
        </section>
      ) : (
        <section
          className={`rounded-2xl border border-border bg-card overflow-hidden transition-opacity ${
            isFetching ? "opacity-70" : ""
          }`}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-muted/50 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Quando</th>
                  <th className="px-4 py-3">Quem</th>
                  <th className="px-4 py-3">Ação</th>
                  <th className="px-4 py-3">Registro</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((e) => (
                  <EntryRow key={e.id} entry={e} />
                ))}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={data.page}
            pageCount={data.pageCount}
            total={data.total}
            pageSize={data.pageSize}
            onPageChange={(p) =>
              navigate({ search: (prev) => ({ ...prev, page: p > 1 ? p : undefined }) })
            }
            noun={{ singular: "registro", plural: "registros" }}
          />
        </section>
      )}
    </AdminShell>
  );
}
