"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useLocale } from "@/lib/locale-context";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import {
  DoorOpen,
  PersonStanding,
  Handshake,
  MessageSquareWarning,
  Target,
  TrendingUp,
  Calendar,
  Settings,
  Loader2,
  Package,
  ArrowUpRight,
  DollarSign,
  Users,
  Download,
  Filter,
  X,
  ExternalLink,
  Award,
  BarChart3,
} from "lucide-react";

interface PeriodSummary {
  doorsKnocked: number;
  leadsGenerated: number;
  projectsClosed: number;
  totalRevenue: number;
  totalCost: number;
  averageTicket: number;
}

interface ProductDealItem {
  visitId: number;
  address: string;
  clientName: string;
  closingDate: string | null;
  stage: string;
  amount: number;
  fullVisitAmount: number;
  sharePct: number;
  isSharedProject: boolean;
  allProjectTypes: string[];
  sellersLabel: string;
}

interface ProductMetric {
  id: number;
  name: string;
  count: number;
  closedCount: number;
  inProjectCount: number;
  allStagesCount: number;
  revenue: number;
  cost: number;
  commission: number;
  pipelineRevenue: number;
  averageTicket: number;
  salesPct: number;
  revenuePct: number;
  bySeller: { userId: number; name: string; closedCount: number; revenue: number }[];
  deals: ProductDealItem[];
}

interface SellerPerformanceRow {
  id: number;
  name: string;
  role: string;
  doors: number;
  leads: number;
  doorToLeadRate: number;
  opportunities: number;
  projectsClosed: number;
  sharedDeals: number;
  projectsInProgress: number;
  leadToCloseRate: number;
  totalRevenue: number;
  fullDealRevenue: number;
  totalCost: number;
  revenuePct: number;
  averageTicket: number;
  productBreakdown: {
    projectTypeId: number;
    name: string;
    closedCount: number;
    revenue: number;
  }[];
}

interface Metrics {
  period: string;
  sellerId: number | null;
  selectedSeller: { id: number; name: string; role: string } | null;
  dateRange: { startDateKey: string | null; endDateKey: string | null };
  doorsKnocked: number;
  prospectsGenerated: number;
  leadsGenerated: number;
  qualifiedOpportunities?: number;
  projectsInProgress?: number;
  projectsClosed: number;
  objectionsCount: number;
  appointments: number;
  weeklyGoal: {
    id: number;
    doorsGoal: number;
    prospectsGoal: number;
    projectsGoal: number;
  } | null;
  monthlyGoal: {
    id: number;
    doorsGoal: number;
    prospectsGoal: number;
    projectsGoal: number;
  } | null;
  topDoorsKnocked: { id: number; name: string; count: number }[];
  topProspects: { id: number; name: string; count: number }[];
  topProjectsClosed: { id: number; name: string; count: number }[];
  topSetterObjections: { id: number; name: string; color: string; count: number }[];
  topCloserObjections: { id: number; name: string; color: string; count: number }[];
  topSetterObjectionsByUser: { id: number; name: string; count: number }[];
  topCloserObjectionsByUser: { id: number; name: string; count: number }[];
  projectMetrics: ProductMetric[];
  conversionDoorToProspect: number;
  conversionProspectToClosed: number;
  topConversionBySetter: { id: number; name: string; doors: number; prospects: number; rate: number }[];
  topConversionByCloser: { id: number; name: string; prospects: number; closed: number; rate: number }[];
  financials?: {
    totalRevenue: number;
    fullDealRevenue: number;
    totalCost: number;
    totalCommissionAmount: number;
    grossMargin: number;
    grossMarginPct: number;
    averageTicket: number;
    activePipelineRevenue: number;
    sharedDealsCount: number;
    soloDealsCount: number;
  };
  companySummary?: {
    week: PeriodSummary;
    month: PeriodSummary;
    year: PeriodSummary;
  };
  sellerPerformance?: SellerPerformanceRow[];
  sellersList?: { id: number; name: string; role: string }[];
}

function formatMoney(value: number | undefined | null): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Admin",
  CLOSER: "Closer",
  SETTER: "Trainee",
  SETTER_JR: "Setter",
  TRAINEE: "Trainee",
};

export default function AdminMetricsPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const { t } = useLocale();

  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<"week" | "month" | "year" | "all" | "custom">("year");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sellerId, setSellerId] = useState<string>("all");

  const [activeDetail, setActiveDetail] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<ProductMetric | null>(null);
  const [productStageFilter, setProductStageFilter] = useState<"ALL" | "CLOSED" | "PROJECT">("ALL");

  const [isGoalsModalOpen, setIsGoalsModalOpen] = useState(false);
  const [goalPeriod, setGoalPeriod] = useState("monthly");
  const [goalDoors, setGoalDoors] = useState(0);
  const [goalProspects, setGoalProspects] = useState(0);
  const [goalProjects, setGoalProjects] = useState(0);
  const [savingGoal, setSavingGoal] = useState(false);

  const fetchMetrics = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ period });
      if (sellerId !== "all") params.set("sellerId", sellerId);
      if (period === "custom") {
        if (startDate) params.set("startDate", startDate);
        if (endDate) params.set("endDate", endDate);
      }
      const res = await fetch(`/api/metrics?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      setMetrics(data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [period, sellerId, startDate, endDate]);

  useEffect(() => {
    if (!session) return;
    if (session.user?.role !== "ADMIN") {
      router.push("/dashboard");
      return;
    }
    if (period === "custom" && !startDate && !endDate) return;
    fetchMetrics();
  }, [session, router, period, sellerId, startDate, endDate, fetchMetrics]);

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGoal(true);

    const now = new Date();
    let gStartDate, gEndDate;

    if (goalPeriod === "weekly") {
      gStartDate = new Date(now);
      gStartDate.setDate(now.getDate() - now.getDay());
      gEndDate = new Date(gStartDate);
      gEndDate.setDate(gStartDate.getDate() + 6);
    } else {
      gStartDate = new Date(now.getFullYear(), now.getMonth(), 1);
      gEndDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    }

    await fetch("/api/admin/goals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        period: goalPeriod,
        doorsGoal: goalDoors,
        prospectsGoal: goalProspects,
        projectsGoal: goalProjects,
        startDate: gStartDate.toISOString(),
        endDate: gEndDate.toISOString(),
      }),
    });

    setSavingGoal(false);
    setIsGoalsModalOpen(false);
    fetchMetrics();
  };

  const openGoalsModal = () => {
    if (metrics?.monthlyGoal) {
      setGoalPeriod("monthly");
      setGoalDoors(metrics.monthlyGoal.doorsGoal);
      setGoalProspects(metrics.monthlyGoal.prospectsGoal);
      setGoalProjects(metrics.monthlyGoal.projectsGoal);
    } else if (metrics?.weeklyGoal) {
      setGoalPeriod("weekly");
      setGoalDoors(metrics.weeklyGoal.doorsGoal);
      setGoalProspects(metrics.weeklyGoal.prospectsGoal);
      setGoalProjects(metrics.weeklyGoal.projectsGoal);
    }
    setIsGoalsModalOpen(true);
  };

  const handleExportSummary = () => {
    if (!metrics) return;
    const rows: string[] = [
      `Reporte de Métricas (${period.toUpperCase()}),${metrics.selectedSeller ? metrics.selectedSeller.name : "Toda la Compañía"}`,
      "",
      "RESUMEN GENERAL",
      `Puertas Tocadas,${metrics.doorsKnocked}`,
      `Leads Generados,${metrics.leadsGenerated}`,
      `Proyectos Cerrados,${metrics.projectsClosed}`,
      `Proyectos en Curso,${metrics.projectsInProgress || 0}`,
      `Total Vendido ($),${(metrics.financials?.totalRevenue || 0).toFixed(2)}`,
      `Ticket Promedio ($),${(metrics.financials?.averageTicket || 0).toFixed(2)}`,
      `Costos ($),${(metrics.financials?.totalCost || 0).toFixed(2)}`,
      `Margen Bruto ($),${(metrics.financials?.grossMargin || 0).toFixed(2)}`,
      "",
      "PRODUCTOS (MAS VENDIDOS A MENOS VENDIDOS)",
      "Producto,Cerrados,En Proyecto,% Cantidad,Vendido ($),% Ingresos,Ticket Promedio ($)",
      ...metrics.projectMetrics.map((pm) =>
        [
          `"${pm.name.replace(/"/g, '""')}"`,
          pm.closedCount,
          pm.inProjectCount,
          `${pm.salesPct.toFixed(1)}%`,
          pm.revenue.toFixed(2),
          `${pm.revenuePct.toFixed(1)}%`,
          pm.averageTicket.toFixed(2),
        ].join(","),
      ),
      "",
      "RENDIMIENTO POR VENDEDOR",
      "Vendedor,Rol,Puertas,Leads,% Puerta->Lead,Cerrados,% Cierre,Vendido ($),% Compañía,Ticket Promedio ($),Desglose Productos",
      ...(metrics.sellerPerformance || []).map((s) =>
        [
          `"${s.name.replace(/"/g, '""')}"`,
          ROLE_LABELS[s.role] || s.role,
          s.doors,
          s.leads,
          `${s.doorToLeadRate.toFixed(1)}%`,
          s.projectsClosed,
          `${s.leadToCloseRate.toFixed(1)}%`,
          s.totalRevenue.toFixed(2),
          `${s.revenuePct.toFixed(1)}%`,
          s.averageTicket.toFixed(2),
          `"${s.productBreakdown.map((pb) => `${pb.name}: ${pb.closedCount} (${formatMoney(pb.revenue)})`).join("; ")}"`,
        ].join(","),
      ),
    ];

    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `metricas-${period}-${sellerId}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  if (loading && !metrics) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const leadsCount = metrics?.leadsGenerated ?? metrics?.prospectsGenerated ?? 0;
  const fin = metrics?.financials;
  const monthlyGoal = metrics?.monthlyGoal;
  const weeklyGoal = metrics?.weeklyGoal;

  const crmDateQuery =
    metrics?.dateRange?.startDateKey && metrics?.dateRange?.endDateKey
      ? `&startDate=${metrics.dateRange.startDateKey}&endDate=${metrics.dateRange.endDateKey}`
      : "";

  const filteredProductDeals = (selectedProduct?.deals || []).filter((d) =>
    productStageFilter === "ALL" ? true : d.stage === productStageFilter,
  );

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-start gap-4">
        <div>
          <h1 className="font-headline text-2xl font-bold text-on-surface">
            {t.metrics.title}
          </h1>
          <p className="text-on-surface-variant text-sm">
            {metrics?.selectedSeller
              ? `Resumen de desempeño para ${metrics.selectedSeller.name} (${ROLE_LABELS[metrics.selectedSeller.role] || metrics.selectedSeller.role})`
              : "Métricas automáticas de la compañía, ventas en $, productos y rendimiento por vendedor"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleExportSummary}>
            <Download className="w-4 h-4 mr-2" />
            Exportar CSV
          </Button>
          <Button onClick={openGoalsModal}>
            <Settings className="w-4 h-4 mr-2" />
            {t.metrics.configureGoals}
          </Button>
        </div>
      </div>

      {/* Filtros globales: Período + Vendedor */}
      <div className="glass-panel p-4 rounded-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant flex items-center gap-1.5 mr-1">
              <Filter className="w-3.5 h-3.5 text-primary" /> Período:
            </span>
            {(
              [
                { id: "week", label: "Esta Semana" },
                { id: "month", label: "Este Mes" },
                { id: "year", label: "Este Año" },
                { id: "all", label: "Todo" },
                { id: "custom", label: "Personalizado" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() => setPeriod(opt.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all border ${
                  period === opt.id
                    ? "bg-primary text-on-primary border-primary shadow-sm"
                    : "bg-surface-container-low text-on-surface-variant border-outline-variant hover:border-primary/40"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 min-w-[240px]">
            <Users className="w-4 h-4 text-primary shrink-0" />
            <select
              value={sellerId}
              onChange={(e) => setSellerId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant focus:border-primary outline-none text-sm text-on-surface"
            >
              <option value="all">Toda la Compañía (Todos los vendedores)</option>
              {(metrics?.sellersList || []).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({ROLE_LABELS[u.role] || u.role})
                </option>
              ))}
            </select>
            {sellerId !== "all" && (
              <button
                onClick={() => setSellerId("all")}
                className="p-2 rounded-lg text-on-surface-variant hover:bg-surface-container-high"
                title="Ver toda la compañía"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {period === "custom" && (
          <div className="flex flex-wrap gap-3 pt-2 border-t border-outline-variant/30">
            <div>
              <label className="text-xs text-on-surface-variant block mb-1">Desde</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface"
              />
            </div>
            <div>
              <label className="text-xs text-on-surface-variant block mb-1">Hasta</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface"
              />
            </div>
          </div>
        )}
      </div>

      {/* Resumen Comparativo Automático: Semana / Mes / Año */}
      {metrics?.companySummary && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(
            [
              { key: "week" as const, title: "Esta Semana", data: metrics.companySummary.week },
              { key: "month" as const, title: "Este Mes", data: metrics.companySummary.month },
              { key: "year" as const, title: "Este Año", data: metrics.companySummary.year },
            ]
          ).map((item) => {
            const isSelected = period === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setPeriod(item.key)}
                className={`glass-panel p-4 rounded-2xl text-left transition-all ${
                  isSelected ? "ring-2 ring-primary bg-primary/5" : "hover:border-primary/40"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                    {item.title}
                  </span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                    {item.data.projectsClosed} cerrados
                  </span>
                </div>
                <p className="font-display text-2xl font-bold text-on-surface">
                  {formatMoney(item.data.totalRevenue)}
                </p>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-on-surface-variant mt-2">
                  <span>Ticket prom: <strong className="text-on-surface">{formatMoney(item.data.averageTicket)}</strong></span>
                  <span>· {item.data.leadsGenerated} leads</span>
                  <span>· {item.data.doorsKnocked} puertas</span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* KPIs Financieros del Período */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel p-5 rounded-2xl border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Total Vendido ($)
            </span>
            <DollarSign className="w-5 h-5 text-emerald-500" />
          </div>
          <p className="font-display text-3xl font-bold text-on-surface mt-2">
            {formatMoney(fin?.totalRevenue)}
          </p>
          <p className="text-xs text-on-surface-variant mt-1">
            {metrics?.projectsClosed || 0} ventas cerradas
            {(fin?.sharedDealsCount || 0) > 0 && ` (${fin?.sharedDealsCount} compartidas)`}
          </p>
        </div>

        <div className="glass-panel p-5 rounded-2xl border-l-4 border-l-blue-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Ticket Promedio ($)
            </span>
            <BarChart3 className="w-5 h-5 text-blue-500" />
          </div>
          <p className="font-display text-3xl font-bold text-on-surface mt-2">
            {formatMoney(fin?.averageTicket)}
          </p>
          <p className="text-xs text-on-surface-variant mt-1">
            Promedio por proyecto cerrado
          </p>
        </div>

        <div className="glass-panel p-5 rounded-2xl border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Pipeline En Proyecto ($)
            </span>
            <TrendingUp className="w-5 h-5 text-amber-500" />
          </div>
          <p className="font-display text-3xl font-bold text-on-surface mt-2">
            {formatMoney(fin?.activePipelineRevenue)}
          </p>
          <p className="text-xs text-on-surface-variant mt-1">
            {metrics?.projectsInProgress || 0} proyectos activos por cerrar
          </p>
        </div>

        <div className="glass-panel p-5 rounded-2xl border-l-4 border-l-purple-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Margen Bruto Estimado
            </span>
            <Award className="w-5 h-5 text-purple-500" />
          </div>
          <p className="font-display text-3xl font-bold text-on-surface mt-2">
            {formatMoney(fin?.grossMargin)}
          </p>
          <p className="text-xs text-on-surface-variant mt-1">
            Costos: {formatMoney(fin?.totalCost)} · {(fin?.grossMarginPct || 0).toFixed(1)}% margen
          </p>
        </div>
      </div>

      {/* Métricas Operativas */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title={t.metrics?.doorsKnocked || "Puertas Tocadas"}
          value={metrics?.doorsKnocked || 0}
          icon={DoorOpen}
          onClick={() => setActiveDetail("doors")}
          clickable
        />
        <MetricCard
          title={t.metrics?.prospectsGenerated || "Prospectos Generados"}
          value={leadsCount}
          icon={PersonStanding}
          onClick={() => setActiveDetail("prospects")}
          clickable
        />
        <MetricCard
          title={t.metrics?.projectsClosed || "Proyectos Cerrados"}
          value={metrics?.projectsClosed || 0}
          icon={Handshake}
          onClick={() => setActiveDetail("projects")}
          clickable
        />
        <MetricCard
          title={t.metrics?.setterObjections || "Objeciones Trainee"}
          value={metrics?.topSetterObjections.reduce((sum, o) => sum + o.count, 0) || 0}
          icon={MessageSquareWarning}
          onClick={() => setActiveDetail("setterObjections")}
          clickable
        />
      </div>

      {/* Tasas de Conversión */}
      <div className="glass-panel p-6 rounded-2xl">
        <div className="flex items-center gap-3 mb-4">
          <TrendingUp className="w-6 h-6 text-primary" />
          <h2 className="font-headline text-lg font-bold text-on-surface">
            {t.metrics.conversionRates}
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/30">
            <p className="text-sm text-on-surface-variant mb-2">{t.metrics.doorsToProspects}</p>
            <p className="font-display text-3xl font-bold text-primary">
              {(metrics?.conversionDoorToProspect || 0).toFixed(1)}%
            </p>
            <p className="text-xs text-on-surface-variant mt-1">
              {leadsCount} de {metrics?.doorsKnocked || 0} puertas
            </p>
            {metrics?.topConversionBySetter && metrics.topConversionBySetter.length > 0 && (
              <div className="mt-3 pt-3 border-t border-outline-variant/20">
                <p className="text-xs text-on-surface-variant mb-1">{t.metrics?.bestSetter || "Mejor Trainee"}:</p>
                <p className="text-sm font-semibold text-on-surface">
                  {metrics.topConversionBySetter[0].name} - {metrics.topConversionBySetter[0].rate.toFixed(1)}%
                  <span className="text-xs font-normal text-on-surface-variant ml-1">
                    ({metrics.topConversionBySetter[0].prospects}/{metrics.topConversionBySetter[0].doors})
                  </span>
                </p>
              </div>
            )}
          </div>
          <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/30">
            <p className="text-sm text-on-surface-variant mb-2">{t.metrics.prospectsToClosed}</p>
            <p className="font-display text-3xl font-bold text-primary">
              {(metrics?.conversionProspectToClosed || 0).toFixed(1)}%
            </p>
            <p className="text-xs text-on-surface-variant mt-1">
              {metrics?.projectsClosed || 0} de {metrics?.qualifiedOpportunities || leadsCount} oportunidades calificadas
            </p>
            {metrics?.topConversionByCloser && metrics.topConversionByCloser.length > 0 && (
              <div className="mt-3 pt-3 border-t border-outline-variant/20">
                <p className="text-xs text-on-surface-variant mb-1">{t.metrics?.bestCloser || "Mejor Closer"}:</p>
                <p className="text-sm font-semibold text-on-surface">
                  {metrics.topConversionByCloser[0].name} - {metrics.topConversionByCloser[0].rate.toFixed(1)}%
                  <span className="text-xs font-normal text-on-surface-variant ml-1">
                    ({metrics.topConversionByCloser[0].closed}/{metrics.topConversionByCloser[0].prospects})
                  </span>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Productos Más Vendidos y Menos Vendidos (CLICABLES) */}
      <div className="glass-panel p-6 rounded-2xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <Package className="w-6 h-6 text-primary" />
            <div>
              <h2 className="font-headline text-lg font-bold text-on-surface">
                {t.metrics.projectsByType} (Más vendidos a menos vendidos)
              </h2>
              <p className="text-xs text-on-surface-variant">
                Haz clic en cualquier producto para ver ventas, clientes y vendedores en detalle
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {metrics?.projectMetrics.map((pm, idx) => (
            <button
              key={pm.id}
              onClick={() => {
                setSelectedProduct(pm);
                setProductStageFilter("ALL");
              }}
              className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/40 hover:border-primary hover:ring-2 hover:ring-primary/20 transition-all text-left cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-primary">#{idx + 1} · {pm.salesPct.toFixed(1)}% ventas</span>
                <ArrowUpRight className="w-4 h-4 text-on-surface-variant group-hover:text-primary transition-colors shrink-0" />
              </div>
              <p className="text-sm font-semibold text-on-surface truncate mt-1">{pm.name}</p>
              <div className="flex items-baseline justify-between mt-2">
                <span className="font-display text-2xl font-bold text-on-surface">{pm.closedCount}</span>
                <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                  {formatMoney(pm.revenue)}
                </span>
              </div>
              <div className="h-1.5 bg-surface-container-highest rounded-full overflow-hidden mt-2">
                <div
                  className="h-full bg-primary rounded-full transition-all"
                  style={{ width: `${Math.min(100, pm.salesPct)}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-on-surface-variant mt-1.5">
                <span>{pm.revenuePct.toFixed(1)}% del $</span>
                <span>{pm.inProjectCount} en proyecto</span>
              </div>
            </button>
          ))}
          {(!metrics?.projectMetrics || metrics.projectMetrics.length === 0) && (
            <p className="text-on-surface-variant col-span-4 text-center py-4">
              No hay proyectos registrados aún
            </p>
          )}
        </div>
      </div>

      {/* Rendimiento de Vendedores (Tabla Completa) */}
      <div className="glass-panel p-6 rounded-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <Users className="w-6 h-6 text-primary" />
            <div>
              <h2 className="font-headline text-lg font-bold text-on-surface">
                Rendimiento por Vendedor
              </h2>
              <p className="text-xs text-on-surface-variant">
                Haz clic en un vendedor para filtrar todo el dashboard por esa persona (incluye ventas compartidas por %)
              </p>
            </div>
          </div>
          {sellerId !== "all" && (
            <Button variant="outline" size="sm" onClick={() => setSellerId("all")}>
              Ver todos los vendedores
            </Button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-outline-variant/40 text-left text-xs uppercase text-on-surface-variant">
                <th className="py-2.5 pr-3">Vendedor</th>
                <th className="py-2.5 px-2 text-right">Puertas</th>
                <th className="py-2.5 px-2 text-right">Leads</th>
                <th className="py-2.5 px-2 text-right">Conv. Lead</th>
                <th className="py-2.5 px-2 text-right">Cerrados</th>
                <th className="py-2.5 px-2 text-right">Conv. Cierre</th>
                <th className="py-2.5 px-2 text-right">Total ($)</th>
                <th className="py-2.5 px-2 text-right">% Cía</th>
                <th className="py-2.5 px-2 text-right">Ticket Prom.</th>
                <th className="py-2.5 pl-3">Productos Vendidos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/20">
              {(metrics?.sellerPerformance || []).map((s) => {
                const isSelected = sellerId === String(s.id);
                return (
                  <tr
                    key={s.id}
                    onClick={() => setSellerId(isSelected ? "all" : String(s.id))}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? "bg-primary/10" : "hover:bg-surface-container-low"
                    }`}
                  >
                    <td className="py-3 pr-3 whitespace-nowrap">
                      <div className="font-semibold text-on-surface">{s.name}</div>
                      <div className="text-[11px] text-on-surface-variant">
                        {ROLE_LABELS[s.role] || s.role}
                        {s.sharedDeals > 0 && ` · ${s.sharedDeals} comp.`}
                      </div>
                    </td>
                    <td className="py-3 px-2 text-right font-medium">{s.doors}</td>
                    <td className="py-3 px-2 text-right font-medium">{s.leads}</td>
                    <td className="py-3 px-2 text-right text-on-surface-variant">{s.doorToLeadRate.toFixed(1)}%</td>
                    <td className="py-3 px-2 text-right font-bold text-primary">{s.projectsClosed}</td>
                    <td className="py-3 px-2 text-right text-on-surface-variant">{s.leadToCloseRate.toFixed(1)}%</td>
                    <td className="py-3 px-2 text-right font-bold text-emerald-600 dark:text-emerald-400">
                      {formatMoney(s.totalRevenue)}
                    </td>
                    <td className="py-3 px-2 text-right text-on-surface-variant">{s.revenuePct.toFixed(1)}%</td>
                    <td className="py-3 px-2 text-right">{formatMoney(s.averageTicket)}</td>
                    <td className="py-3 pl-3">
                      <div className="flex flex-wrap gap-1">
                        {s.productBreakdown.length === 0 ? (
                          <span className="text-xs text-on-surface-variant">—</span>
                        ) : (
                          s.productBreakdown.map((pb) => (
                            <span
                              key={pb.projectTypeId}
                              className="px-2 py-0.5 rounded-full bg-surface-container-high text-[11px] font-medium text-on-surface whitespace-nowrap"
                            >
                              {pb.name}: {pb.closedCount} ({formatMoney(pb.revenue)})
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {(!metrics?.sellerPerformance || metrics.sellerPerformance.length === 0) && (
                <tr>
                  <td colSpan={10} className="text-center py-6 text-on-surface-variant">
                    Sin actividad registrada para este período
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dashboard de Metas */}
      <div className="glass-panel p-6 rounded-2xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Target className="w-6 h-6 text-primary" />
            <h2 className="font-headline text-lg font-bold text-on-surface">
              {t.metrics.monthlyGoals}
            </h2>
          </div>
          {monthlyGoal && (
            <span className="text-xs text-on-surface-variant bg-surface-container px-3 py-1 rounded-full">
              {t.metrics?.monthlyGoalLabel || "Meta Mensual"}
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <GoalProgress
            label={t.metrics?.doorsKnocked || "Puertas Tocadas"}
            current={metrics?.doorsKnocked || 0}
            goal={monthlyGoal?.doorsGoal || 0}
            color="primary"
          />
          <GoalProgress
            label={t.metrics?.prospectsGenerated || "Prospectos Generados"}
            current={leadsCount}
            goal={monthlyGoal?.prospectsGoal || 0}
            color="secondary"
          />
          <GoalProgress
            label={t.metrics?.projectsClosed || "Proyectos Cerrados"}
            current={metrics?.projectsClosed || 0}
            goal={monthlyGoal?.projectsGoal || 0}
            color="primary"
          />
        </div>
      </div>

      {/* Objeciones Closer */}
      <div className="glass-panel p-5 rounded-2xl">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <MessageSquareWarning className="w-5 h-5 text-secondary" />
            <h3 className="font-semibold text-on-surface">Objeciones Closer</h3>
          </div>
          <button
            onClick={() => setActiveDetail("closerObjections")}
            className="text-xs text-primary hover:underline"
          >
            Ver detalle
          </button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {metrics?.topCloserObjections.slice(0, 4).map((obj) => (
            <div key={obj.id} className="p-2 rounded-lg bg-surface-container-low border border-outline-variant/30">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: obj.color }} />
                <span className="text-xs text-on-surface truncate">{obj.name}</span>
              </div>
              <p className="font-bold text-sm text-on-surface">{obj.count}</p>
            </div>
          ))}
          {(!metrics?.topCloserObjections || metrics.topCloserObjections.length === 0) && (
            <p className="text-on-surface-variant text-sm col-span-4 text-center py-2">
              {t.metrics?.noObjections || "Sin objeciones registradas"}
            </p>
          )}
        </div>
      </div>

      {/* Semana actual */}
      {weeklyGoal && (
        <div className="glass-panel p-6 rounded-2xl">
          <div className="flex items-center gap-3 mb-4">
            <Calendar className="w-6 h-6 text-secondary" />
            <h2 className="font-headline text-lg font-bold text-on-surface">
              {t.metrics.weeklyGoals}
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <GoalProgress
              label={t.metrics?.doorsKnocked || "Puertas Tocadas"}
              current={metrics?.doorsKnocked || 0}
              goal={weeklyGoal.doorsGoal}
              color="secondary"
            />
            <GoalProgress
              label="Prospectos"
              current={leadsCount}
              goal={weeklyGoal.prospectsGoal}
              color="secondary"
            />
            <GoalProgress
              label="Proyectos"
              current={metrics?.projectsClosed || 0}
              goal={weeklyGoal.projectsGoal}
              color="secondary"
            />
          </div>
        </div>
      )}

      {/* Modal de Drill-Down por Producto (al hacer clic en Techo, Solar, Fence, etc.) */}
      <Modal
        isOpen={!!selectedProduct}
        onClose={() => setSelectedProduct(null)}
        title={selectedProduct ? `Detalle de Producto: ${selectedProduct.name}` : "Producto"}
      >
        {selectedProduct && (
          <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="p-3 rounded-xl bg-surface-container-low">
                <p className="text-[11px] text-on-surface-variant uppercase">Cerrados</p>
                <p className="text-xl font-bold text-on-surface">{selectedProduct.closedCount}</p>
                <p className="text-[11px] text-primary">{selectedProduct.salesPct.toFixed(1)}% del total</p>
              </div>
              <div className="p-3 rounded-xl bg-surface-container-low">
                <p className="text-[11px] text-on-surface-variant uppercase">Total Vendido</p>
                <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                  {formatMoney(selectedProduct.revenue)}
                </p>
                <p className="text-[11px] text-on-surface-variant">{selectedProduct.revenuePct.toFixed(1)}% ingreso</p>
              </div>
              <div className="p-3 rounded-xl bg-surface-container-low">
                <p className="text-[11px] text-on-surface-variant uppercase">Ticket Prom.</p>
                <p className="text-xl font-bold text-on-surface">
                  {formatMoney(selectedProduct.averageTicket)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-surface-container-low">
                <p className="text-[11px] text-on-surface-variant uppercase">En Proyecto</p>
                <p className="text-xl font-bold text-amber-500">{selectedProduct.inProjectCount}</p>
                <p className="text-[11px] text-on-surface-variant">{formatMoney(selectedProduct.pipelineRevenue)}</p>
              </div>
            </div>

            {selectedProduct.bySeller.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase text-on-surface-variant mb-2">
                  Vendedores en {selectedProduct.name}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedProduct.bySeller.map((sb) => (
                    <button
                      key={sb.userId}
                      onClick={() => {
                        setSellerId(String(sb.userId));
                        setSelectedProduct(null);
                      }}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-surface-container-low hover:bg-primary/10 transition-colors text-left"
                    >
                      <div>
                        <p className="text-sm font-semibold text-on-surface">{sb.name}</p>
                        <p className="text-xs text-on-surface-variant">{sb.closedCount} ventas cerradas</p>
                      </div>
                      <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                        {formatMoney(sb.revenue)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <h4 className="text-xs font-bold uppercase text-on-surface-variant">
                  Proyectos ({filteredProductDeals.length})
                </h4>
                <div className="flex gap-1">
                  {(
                    [
                      { id: "ALL", label: "Todos" },
                      { id: "CLOSED", label: "Cerrados" },
                      { id: "PROJECT", label: "En Proyecto" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setProductStageFilter(tab.id)}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                        productStageFilter === tab.id
                          ? "bg-primary text-on-primary"
                          : "bg-surface-container-low text-on-surface-variant"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto">
                {filteredProductDeals.map((d) => (
                  <Link
                    key={`${d.visitId}-${d.stage}`}
                    href={`/lead/${d.visitId}`}
                    className="block p-3 rounded-xl bg-surface-container-low hover:bg-surface-container-high border border-outline-variant/30 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-on-surface truncate">
                          {d.clientName} · <span className="font-normal text-on-surface-variant">{d.address}</span>
                        </p>
                        <p className="text-xs text-on-surface-variant mt-0.5">
                          Vendedor: {d.sellersLabel}
                          {d.closingDate && ` · Cierre: ${new Date(d.closingDate).toLocaleDateString()}`}
                        </p>
                        {d.isSharedProject && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {d.allProjectTypes.map((ptName) => (
                              <span key={ptName} className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-medium">
                                {ptName}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                          {formatMoney(d.amount)}
                        </p>
                        <span className={`inline-block text-[10px] px-2 py-0.5 rounded-full ${
                          d.stage === "CLOSED"
                            ? "bg-green-100 text-green-700"
                            : "bg-amber-100 text-amber-700"
                        }`}>
                          {d.stage === "CLOSED" ? "Cerrado" : "En Proyecto"}
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
                {filteredProductDeals.length === 0 && (
                  <p className="text-center text-sm text-on-surface-variant py-4">
                    No hay proyectos en esta categoría para el filtro seleccionado
                  </p>
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-outline-variant/30 flex justify-end">
              <Link
                href={`/admin/crm?projectTypeId=${selectedProduct.id}${sellerId !== "all" ? `&closerId=${sellerId}` : ""}${crmDateQuery}`}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              >
                Abrir todos en CRM <ExternalLink className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal de Detalle (Puertas, Prospectos, Proyectos Cerrados, Objeciones) */}
      <Modal
        isOpen={!!activeDetail}
        onClose={() => setActiveDetail(null)}
        title={
          activeDetail === "doors"
            ? t.metrics.topDoorsKnocked
            : activeDetail === "prospects"
            ? t.metrics.topProspects
            : activeDetail === "projects"
            ? t.metrics.topProjectsClosed
            : activeDetail === "setterObjections"
            ? t.metrics.setterObjections
            : activeDetail === "closerObjections"
            ? t.metrics.closerObjections
            : "Detalle"
        }
      >
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {activeDetail === "doors" && (
            <>
              {metrics?.topDoorsKnocked.map((item, idx) => (
                <RankingItem
                  key={item.id}
                  position={idx + 1}
                  name={item.name}
                  count={item.count}
                  label="puertas"
                  linkTo={`/admin/crm?setterId=${item.id}${crmDateQuery}`}
                />
              ))}
              {(!metrics?.topDoorsKnocked || metrics.topDoorsKnocked.length === 0) && (
                <p className="text-center text-on-surface-variant py-4">Sin datos</p>
              )}
            </>
          )}
          {activeDetail === "prospects" && (
            <>
              {metrics?.topProspects.map((item, idx) => (
                <RankingItem
                  key={item.id}
                  position={idx + 1}
                  name={item.name}
                  count={item.count}
                  label="prospectos"
                  linkTo={`/admin/crm?setterId=${item.id}&filter=leads${crmDateQuery}`}
                />
              ))}
              {(!metrics?.topProspects || metrics.topProspects.length === 0) && (
                <p className="text-center text-on-surface-variant py-4">Sin datos</p>
              )}
            </>
          )}
          {activeDetail === "projects" && (
            <>
              {metrics?.topProjectsClosed.map((item, idx) => (
                <RankingItem
                  key={item.id}
                  position={idx + 1}
                  name={item.name}
                  count={item.count}
                  label="cerrados"
                  linkTo={`/admin/crm?closerId=${item.id}&filter=closed${crmDateQuery}`}
                />
              ))}
              {(!metrics?.topProjectsClosed || metrics.topProjectsClosed.length === 0) && (
                <p className="text-center text-on-surface-variant py-4">Sin datos</p>
              )}
            </>
          )}
          {activeDetail === "setterObjections" && (
            <div className="space-y-4">
              <div>
                <h4 className="text-sm font-semibold text-on-surface mb-2">Por Tipo</h4>
                {metrics?.topSetterObjections.map((item, idx) => (
                  <div key={item.id} className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low">
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-on-surface-variant w-6">#{idx + 1}</span>
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                      <span className="font-medium text-on-surface">{item.name}</span>
                    </div>
                    <span className="font-bold text-on-surface">{item.count}</span>
                  </div>
                ))}
                {(!metrics?.topSetterObjections || metrics.topSetterObjections.length === 0) && (
                  <p className="text-center text-on-surface-variant py-4">
                    {t.metrics?.noObjections || "Sin objeciones registradas"}
                  </p>
                )}
              </div>
              <div>
                <h4 className="text-sm font-semibold text-on-surface mb-2">Por Persona</h4>
                {metrics?.topSetterObjectionsByUser.map((item, idx) => (
                  <RankingItem
                    key={item.id}
                    position={idx + 1}
                    name={item.name}
                    count={item.count}
                    label="objeciones"
                    linkTo={`/admin/crm?setterId=${item.id}&filter=objections${crmDateQuery}`}
                  />
                ))}
                {(!metrics?.topSetterObjectionsByUser || metrics.topSetterObjectionsByUser.length === 0) && (
                  <p className="text-center text-on-surface-variant py-4">Sin datos</p>
                )}
              </div>
            </div>
          )}
          {activeDetail === "closerObjections" && (
            <div className="space-y-4">
              <div>
                <h4 className="text-sm font-semibold text-on-surface mb-2">Por Tipo</h4>
                {metrics?.topCloserObjections.map((item, idx) => (
                  <div key={item.id} className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low">
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-on-surface-variant w-6">#{idx + 1}</span>
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                      <span className="font-medium text-on-surface">{item.name}</span>
                    </div>
                    <span className="font-bold text-on-surface">{item.count}</span>
                  </div>
                ))}
                {(!metrics?.topCloserObjections || metrics.topCloserObjections.length === 0) && (
                  <p className="text-center text-on-surface-variant py-4">
                    {t.metrics?.noObjections || "Sin objeciones registradas"}
                  </p>
                )}
              </div>
              <div>
                <h4 className="text-sm font-semibold text-on-surface mb-2">Por Persona</h4>
                {metrics?.topCloserObjectionsByUser.map((item, idx) => (
                  <RankingItem
                    key={item.id}
                    position={idx + 1}
                    name={item.name}
                    count={item.count}
                    label="objeciones"
                    linkTo={`/admin/crm?closerId=${item.id}&filter=objections${crmDateQuery}`}
                  />
                ))}
                {(!metrics?.topCloserObjectionsByUser || metrics.topCloserObjectionsByUser.length === 0) && (
                  <p className="text-center text-on-surface-variant py-4">Sin datos</p>
                )}
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Modal de Metas */}
      <Modal
        isOpen={isGoalsModalOpen}
        onClose={() => setIsGoalsModalOpen(false)}
        title="Configurar Metas"
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
              Período
            </label>
            <select
              value={goalPeriod}
              onChange={(e) => setGoalPeriod(e.target.value)}
              className="w-full h-12 px-4 rounded-xl bg-surface-container-low border border-outline-variant focus:border-primary outline-none text-on-surface mt-1"
            >
              <option value="weekly">Semanal</option>
              <option value="monthly">Mensual</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
                Puertas
              </label>
              <input
                type="number"
                value={goalDoors}
                onChange={(e) => setGoalDoors(parseInt(e.target.value) || 0)}
                className="w-full h-12 px-4 rounded-xl bg-surface-container-low border border-outline-variant focus:border-primary outline-none text-on-surface mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
                Prospectos
              </label>
              <input
                type="number"
                value={goalProspects}
                onChange={(e) => setGoalProspects(parseInt(e.target.value) || 0)}
                className="w-full h-12 px-4 rounded-xl bg-surface-container-low border border-outline-variant focus:border-primary outline-none text-on-surface mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
                Proyectos
              </label>
              <input
                type="number"
                value={goalProjects}
                onChange={(e) => setGoalProjects(parseInt(e.target.value) || 0)}
                className="w-full h-12 px-4 rounded-xl bg-surface-container-low border border-outline-variant focus:border-primary outline-none text-on-surface mt-1"
              />
            </div>
          </div>
          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => setIsGoalsModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" className="flex-1" isLoading={savingGoal}>
              Guardar Metas
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function MetricCard({
  title,
  value,
  icon: Icon,
  onClick,
  clickable,
}: {
  title: string;
  value: number;
  icon: React.ElementType;
  onClick?: () => void;
  clickable?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`glass-panel p-5 rounded-2xl flex flex-col justify-between min-h-[130px] text-left w-full ${
        clickable ? "cursor-pointer hover:ring-2 hover:ring-primary/30 transition-all" : ""
      }`}
    >
      <div className="flex justify-between items-start">
        <div className="p-3 rounded-xl bg-primary/10 text-primary">
          <Icon className="w-5 h-5" />
        </div>
        {clickable && <TrendingUp className="w-4 h-4 text-on-surface-variant" />}
      </div>
      <div className="mt-4">
        <h3 className="text-on-surface-variant text-xs uppercase tracking-wider font-semibold">
          {title}
        </h3>
        <p className="font-display text-3xl font-bold text-on-surface mt-1">
          {value}
        </p>
      </div>
    </button>
  );
}

function GoalProgress({
  label,
  current,
  goal,
  color,
}: {
  label: string;
  current: number;
  goal: number;
  color: "primary" | "secondary";
}) {
  const percentage = goal > 0 ? Math.min((current / goal) * 100, 100) : 0;
  const isComplete = percentage >= 100;

  return (
    <div>
      <div className="flex justify-between items-center mb-2">
        <span className="text-sm font-medium text-on-surface">{label}</span>
        <span className={`text-sm font-bold ${isComplete ? "text-primary" : "text-on-surface-variant"}`}>
          {current} / {goal}
        </span>
      </div>
      <div className="h-3 bg-surface-container-highest rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${
            color === "primary" ? "bg-primary" : "bg-secondary"
          } ${isComplete ? "opacity-100" : "opacity-80"}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <p className="text-xs text-on-surface-variant mt-1">
        {percentage.toFixed(0)}% completado
      </p>
    </div>
  );
}

function RankingItem({
  position,
  name,
  count,
  label,
  linkTo,
}: {
  position: number;
  name: string;
  count: number;
  label: string;
  linkTo?: string;
}) {
  const content = (
    <div className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low hover:bg-surface-container-high transition-colors">
      <div className="flex items-center gap-3">
        <span
          className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${
            position === 1
              ? "bg-primary text-on-primary"
              : position === 2
              ? "bg-secondary text-on-secondary"
              : position === 3
              ? "bg-tertiary text-on-tertiary"
              : "bg-surface-container-highest text-on-surface-variant"
          }`}
        >
          {position}
        </span>
        <span className="font-medium text-on-surface">{name}</span>
      </div>
      <div className="flex items-center gap-2">
        <div className="text-right">
          <span className="font-bold text-on-surface">{count}</span>
          <span className="text-xs text-on-surface-variant ml-1">{label}</span>
        </div>
        {linkTo && <ArrowUpRight className="w-4 h-4 text-primary" />}
      </div>
    </div>
  );

  if (linkTo) {
    return <Link href={linkTo}>{content}</Link>;
  }
  return content;
}
