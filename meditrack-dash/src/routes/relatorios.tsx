import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/AdminShell";
import { FormSelect } from "@/components/FormSelect";
import { useDrugs, useReports, useResidentOptions } from "@/lib/queries";
import { exportTablePdf } from "@/lib/pdf";
import { requireAuth } from "@/lib/auth";
import { downloadText } from "@/lib/audit";
import { reportCsv } from "@/lib/report-csv";
import { todayString } from "@/lib/time";

export const Route = createFileRoute("/relatorios")({
  beforeLoad: requireAuth,
  head: () => ({
    meta: [
      { title: "Relatórios — MediTrack" },
      { name: "description", content: "Análise de aderência aos tratamentos prescritos." },
    ],
  }),
  component: RelatoriosPage,
});

type Tone = "success" | "primary" | "warning" | "danger" | "info";

const toneMap: Record<Tone, string> = {
  success: "bg-success-soft text-success",
  primary: "bg-primary-soft text-primary",
  warning: "bg-warning-soft text-warning",
  danger: "bg-destructive/10 text-destructive",
  info: "bg-info-soft text-info",
};

function FilterField({
  label,
  icon,
  children,
}: {
  label: string;
  icon: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
        {label}
      </p>
      <div className="relative">
        <span
          className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
          style={{ fontSize: 18 }}
        >
          {icon}
        </span>
        {children}
      </div>
    </div>
  );
}

function rateTone(rate: number): Tone {
  if (rate >= 90) return "success";
  if (rate >= 80) return "primary";
  if (rate >= 70) return "warning";
  return "danger";
}

function rateBarClass(rate: number) {
  if (rate >= 90) return "bg-success";
  if (rate >= 80) return "bg-primary";
  if (rate >= 70) return "bg-warning";
  return "bg-destructive";
}

const DEFAULT_PERIOD = "7";

export function RelatoriosPage() {
  const [period, setPeriod] = useState(DEFAULT_PERIOD);
  const [residentId, setResidentId] = useState("all");
  const [drug, setDrug] = useState("all");

  const { data: residentOptions = [] } = useResidentOptions();
  const { data: drugOptions = [] } = useDrugs();
  const {
    data,
    isPending: loading,
    isError,
    error,
    refetch,
  } = useReports({ period, residentId, drug });

  const handleGenerate = async () => {
    const result = await refetch();
    if (result.isError) toast.error(result.error.message);
    else toast.success("Relatório atualizado");
  };

  const clearFilters = () => {
    setPeriod(DEFAULT_PERIOD);
    setResidentId("all");
    setDrug("all");
  };

  const exportCsv = () => {
    if (!data || isError || loading || data.residents.length === 0) {
      toast.error("Não há dados para exportar");
      return;
    }
    const periodLabel =
      period === "30" ? "Últimos 30 dias" : period === "month" ? "Este mês" : "Últimos 7 dias";
    const resident =
      residentId === "all"
        ? "Todos"
        : (residentOptions.find((r) => r.id === residentId)?.name ?? "Selecionado");
    downloadText(
      `meditrack-adesao-${todayString()}.csv`,
      reportCsv(data.residents, {
        period: periodLabel,
        resident,
        drug: drug === "all" ? "Todos" : drug,
      }),
    );
    toast.success("CSV gerado com sucesso");
  };

  const handleExport = () => {
    if (!data || data.residents.length === 0) {
      toast.error("Não há dados para exportar");
      return;
    }
    const periodLabel =
      period === "30" ? "Últimos 30 dias" : period === "month" ? "Este mês" : "Últimos 7 dias";
    const residentLabel =
      residentId === "all"
        ? "Todos"
        : (residentOptions.find((r) => r.id === residentId)?.name ?? "—");
    exportTablePdf({
      title: "Relatório de Adesão",
      subtitle: "Adesão no horário: doses no prazo / doses finalizadas; pendentes não entram.",
      filename: `meditrack-relatorio-adesao-${new Date().toISOString().split("T")[0]}.pdf`,
      meta: [
        { label: "Período", value: periodLabel },
        { label: "Residente", value: residentLabel },
        { label: "Medicamento", value: drug === "all" ? "Todos" : drug },
        { label: "Adesão no horário", value: `${data.kpis.adherenceRate}%` },
        { label: "No prazo", value: String(data.kpis.confirmed) },
        { label: "Não administradas", value: String(data.kpis.skipped) },
        { label: "Com atraso", value: String(data.kpis.late) },
      ],
      head: [
        "Residente",
        "Quarto",
        "Finalizadas",
        "No prazo",
        "Não administradas",
        "Atraso",
        "Taxa (%)",
      ],
      body: data.residents.map((r) => [
        r.name,
        r.room,
        r.programmed,
        r.confirmed,
        r.skipped,
        r.delayed,
        r.rate,
      ]),
    });
    toast.success("PDF gerado com sucesso");
  };

  const kpis = data?.kpis;
  const hasFinalized = (kpis?.programmed ?? 0) > 0;
  const hasPrevious = (kpis?.previousProgrammed ?? 0) > 0;
  const daily = hasFinalized ? (data?.dailyAdhesion ?? []) : [];
  const residents = data?.residents ?? [];
  const hasDailySamples = daily.every((d) => typeof d.total === "number");
  const maxDaily = Math.max(1, ...daily.filter((d) => (d.total ?? 0) > 0).map((d) => d.value));
  const periodLabel = period === "30" ? "30 dias" : period === "month" ? "este mês" : "7 dias";

  return (
    <AdminShell
      title="Relatórios de Adesão"
      subtitle="Análise de aderência aos tratamentos prescritos"
    >
      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <FilterField label="Período" icon="calendar_today">
            <FormSelect
              className="pl-10"
              value={period}
              onChange={setPeriod}
              options={[
                { value: "7", label: "Últimos 7 dias" },
                { value: "30", label: "Últimos 30 dias" },
                { value: "month", label: "Este mês" },
              ]}
            />
          </FilterField>
          <FilterField label="Residente" icon="person">
            <FormSelect
              className="pl-10"
              value={residentId}
              onChange={setResidentId}
              options={[
                { value: "all", label: "Todos os residentes" },
                ...residentOptions.map((r) => ({ value: r.id, label: r.name })),
              ]}
            />
          </FilterField>
          <FilterField label="Medicamento" icon="pill">
            <FormSelect
              className="pl-10"
              value={drug}
              onChange={setDrug}
              options={[
                { value: "all", label: "Todos os medicamentos" },
                ...drugOptions.map((d) => ({ value: d, label: d })),
              ]}
            />
          </FilterField>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
          <button
            onClick={clearFilters}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted transition"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
              filter_alt_off
            </span>
            Limpar filtros
          </button>
          <button
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 transition"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
              summarize
            </span>
            Gerar relatório
          </button>
          <button
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted transition"
          >
            <span className="material-symbols-outlined text-destructive" style={{ fontSize: 18 }}>
              picture_as_pdf
            </span>
            Exportar PDF
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={loading || isError || !data || data.residents.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-50"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
              download
            </span>
            Exportar CSV
          </button>
        </div>
      </section>

      {loading ? (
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
            Não foi possível gerar o relatório
          </h2>
          <p className="text-sm text-muted-foreground mt-1">{error.message}</p>
          <button
            onClick={() => refetch()}
            className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition"
          >
            Tentar novamente
          </button>
        </section>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              label="Adesão no horário"
              icon="percent"
              tone="success"
              value={hasFinalized ? `${kpis?.adherenceRate ?? 0}%` : "—"}
              hint={
                hasFinalized && hasPrevious
                  ? `${(kpis?.adherenceDelta ?? 0) >= 0 ? "+" : ""}${kpis?.adherenceDelta ?? 0} p.p. vs. período anterior`
                  : hasFinalized
                    ? "Sem dados de comparação"
                    : "Sem doses finalizadas no período"
              }
              hintIcon={
                hasFinalized && hasPrevious
                  ? (kpis?.adherenceDelta ?? 0) >= 0
                    ? "arrow_upward"
                    : "arrow_downward"
                  : undefined
              }
              hintTone={
                hasFinalized && hasPrevious
                  ? (kpis?.adherenceDelta ?? 0) >= 0
                    ? "success"
                    : "danger"
                  : "muted"
              }
            />
            <KpiCard
              label="Doses no prazo"
              icon="check_circle"
              tone="primary"
              value={String(kpis?.confirmed ?? 0)}
              hint={`/ ${kpis?.programmed ?? 0} finalizadas`}
              hintTone="muted"
            />
            <KpiCard
              label="Não administradas"
              icon="cancel"
              tone="danger"
              value={String(kpis?.skipped ?? 0)}
              hint="Inclui doses sem registro"
              hintIcon="warning"
              hintTone="warning"
            />
            <KpiCard
              label="Doses com atraso"
              icon="schedule"
              tone="warning"
              value={String(kpis?.late ?? 0)}
              hint={kpis?.avgLateMin ? `Média de ${kpis.avgLateMin}min` : "—"}
              hintTone="muted"
            />
          </div>

          <p className="text-sm text-muted-foreground">
            A taxa considera doses confirmadas até 30 minutos após o horário, divididas pelas doses
            finalizadas (no prazo, administradas com atraso ou não administradas). Doses pendentes
            ficam fora do cálculo.
          </p>

          <section className="rounded-2xl border border-border bg-card overflow-hidden">
            <header className="px-6 py-5 border-b border-border">
              <h2 className="text-base font-bold text-foreground">Adesão Diária ({periodLabel})</h2>
              <p className="text-xs text-muted-foreground">
                Percentual de doses finalizadas confirmadas no prazo por dia
              </p>
            </header>
            <div className="p-6">
              {daily.length === 0 ? (
                <p className="text-center text-sm text-muted-foreground py-10">
                  Sem dados no período.
                </p>
              ) : !hasDailySamples ? (
                <p className="text-center text-sm text-muted-foreground py-10">
                  Detalhamento diário indisponível nesta versão da API.
                </p>
              ) : (
                <div
                  className="grid gap-2 items-end h-56"
                  style={{ gridTemplateColumns: `repeat(${daily.length}, minmax(0, 1fr))` }}
                >
                  {daily.map((d, i) => {
                    const hasData = (d.total ?? 0) > 0;
                    const heightPct = hasData ? (d.value / maxDaily) * 100 : 0;
                    const tone = rateBarClass(d.value);
                    return (
                      <div
                        key={`${d.date}-${i}`}
                        className="flex flex-col items-center gap-2 h-full"
                        role="img"
                        aria-label={
                          hasData
                            ? `${d.date}: ${d.value}% em ${d.total} ${d.total === 1 ? "dose finalizada" : "doses finalizadas"}`
                            : `${d.date}: sem doses finalizadas`
                        }
                      >
                        <div className="flex-1 w-full flex items-end">
                          <div
                            className={`w-full rounded-t-lg ${tone} transition-all`}
                            style={{ height: `${heightPct}%` }}
                            title={
                              hasData
                                ? `${d.date}: ${d.value}%`
                                : `${d.date}: sem doses finalizadas`
                            }
                          />
                        </div>
                        {(daily.length <= 10 || !hasData) && (
                          <span className="text-xs font-bold text-foreground tabular-nums">
                            {hasData ? `${d.value}%` : "—"}
                          </span>
                        )}
                        <span className="text-[10px] font-semibold text-muted-foreground">
                          {d.day}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card overflow-hidden">
            <header className="px-6 py-5 border-b border-border flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-foreground">Adesão por Residente</h2>
                <p className="text-xs text-muted-foreground">
                  {residents.length} residentes no período
                </p>
              </div>
              <button
                onClick={handleExport}
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-3.5 py-2 text-sm font-semibold text-foreground hover:bg-muted transition"
              >
                <span
                  className="material-symbols-outlined text-destructive"
                  style={{ fontSize: 18 }}
                >
                  picture_as_pdf
                </span>
                Exportar PDF
              </button>
            </header>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="text-left font-semibold px-6 py-3">Residente</th>
                    <th className="text-left font-semibold px-3 py-3">Quarto</th>
                    <th className="text-right font-semibold px-3 py-3">Finalizadas</th>
                    <th className="text-right font-semibold px-3 py-3">No prazo</th>
                    <th className="text-right font-semibold px-3 py-3">Não administradas</th>
                    <th className="text-right font-semibold px-3 py-3">Atraso</th>
                    <th className="text-left font-semibold px-6 py-3 min-w-[220px]">
                      Adesão no horário
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {residents.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-6 py-10 text-center text-sm text-muted-foreground"
                      >
                        Sem dados de adesão no período.
                      </td>
                    </tr>
                  ) : (
                    residents.map((r) => {
                      const tone = rateTone(r.rate);
                      return (
                        <tr key={r.id} className="hover:bg-muted/30 transition">
                          <td className="px-6 py-3">
                            <div className="flex items-center gap-3">
                              <div className="h-9 w-9 rounded-full bg-gradient-to-br from-primary to-info flex items-center justify-center text-primary-foreground text-xs font-bold">
                                {r.initials}
                              </div>
                              <span className="font-semibold text-foreground">{r.name}</span>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-foreground">{r.room}</td>
                          <td className="px-3 py-3 text-right tabular-nums text-foreground">
                            {r.programmed}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-foreground">
                            {r.confirmed}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-foreground">
                            {r.skipped}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-foreground">
                            {r.delayed}
                          </td>
                          <td className="px-6 py-3">
                            <div className="flex items-center gap-3">
                              <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                                <div
                                  className={`h-full ${rateBarClass(r.rate)} rounded-full`}
                                  style={{ width: `${r.rate}%` }}
                                />
                              </div>
                              <span
                                className={`text-xs font-bold tabular-nums px-2 py-0.5 rounded-full ${toneMap[tone]}`}
                              >
                                {r.rate}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </AdminShell>
  );
}

function KpiCard({
  label,
  icon,
  tone,
  value,
  hint,
  hintIcon,
  hintTone,
}: {
  label: string;
  icon: string;
  tone: Tone;
  value: string;
  hint: string;
  hintIcon?: string;
  hintTone?: "success" | "warning" | "muted" | "danger";
}) {
  const hintColor =
    hintTone === "success"
      ? "text-success"
      : hintTone === "warning"
        ? "text-warning"
        : hintTone === "danger"
          ? "text-destructive"
          : "text-muted-foreground";
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <div
          className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${toneMap[tone]}`}
        >
          <span className="material-symbols-outlined icon-fill" style={{ fontSize: 20 }}>
            {icon}
          </span>
        </div>
      </div>
      <p className="mt-3 text-3xl font-bold text-foreground tabular-nums">{value}</p>
      <div className="mt-1.5 flex items-center gap-1 text-xs">
        {hintIcon && (
          <span className={`material-symbols-outlined ${hintColor}`} style={{ fontSize: 14 }}>
            {hintIcon}
          </span>
        )}
        <span className={`font-semibold ${hintColor}`}>{hint}</span>
      </div>
    </div>
  );
}
