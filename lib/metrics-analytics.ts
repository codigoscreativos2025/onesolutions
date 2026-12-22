import { getRankingDateRange, isTimestampInRange, getNYDateKey, RankingDateRange } from "./ranking-dates";
import {
  isRealLeadVisit,
  isClosedProjectInRange,
  isActiveAppointmentVisit,
  isExcludedRankingUser,
  VisitMetricRow,
  ParcelHistoryRow,
} from "./ranking-metrics";
import {
  computeVisitFinancials,
  resolveVisitSellerShares,
  isUserParticipantOnVisit,
  normalizeText,
  VisitFinanceInput,
  VisitSellerInput,
} from "./project-finance";

export interface AnalyticsVisitRow extends Omit<VisitMetricRow, "projectDetails" | "commissions"> {
  projectDetails:
    | ({
        clientName: string | null;
        clientEmail: string | null;
        closingDate: Date | null;
      } & Record<string, unknown>)
    | null;
  parcel: {
    id: string;
    address: string;
    ownerName: string | null;
  };
  setter: {
    id: number;
    name: string;
    role: string;
  };
  closer: {
    id: number;
    name: string;
    role: string;
  } | null;
  projects: {
    projectType: { id: number; name: string };
  }[];
  commissions: {
    userId: number;
    percentage: number;
    role: string;
    user: { id: number; name: string; role: string };
  }[];
  objections: {
    objection: { id: number; name: string; color: string };
  }[];
  closerObjections: {
    closerObjection: { id: number; name: string; color: string };
  }[];
}

export interface AnalyticsUserRow {
  id: number;
  name: string;
  role: string;
}

export interface AnalyticsProjectTypeRow {
  id: number;
  name: string;
}

export interface AnalyticsParcelHistoryRow extends ParcelHistoryRow {
  setterId: number;
}

export interface PeriodSummaryMetrics {
  doorsKnocked: number;
  leadsGenerated: number;
  projectsClosed: number;
  totalRevenue: number;
  totalCost: number;
  averageTicket: number;
}

export interface ProductDealItem {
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

export interface ProductSellerBreakdown {
  userId: number;
  name: string;
  closedCount: number;
  revenue: number;
}

export interface RichProjectTypeMetric {
  id: number;
  name: string;
  count: number; // closed + in-project total or closedCount (kept compatible + explicit fields)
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
  bySeller: ProductSellerBreakdown[];
  deals: ProductDealItem[];
}

export interface SellerPerformanceRow {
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

export interface AdminAnalyticsOptions {
  period: string;
  startDate?: string | null;
  endDate?: string | null;
  sellerId?: number | null;
}

function buildPeriodSummary(
  visits: AnalyticsVisitRow[],
  parcelHistory: AnalyticsParcelHistoryRow[],
  range: RankingDateRange,
  sellerId: number | null,
  sellerNormName: string,
  userIdByNormName: Map<string, number>,
): PeriodSummaryMetrics {
  const doorKeys = new Set<string>();
  for (const h of parcelHistory) {
    if (sellerId !== null && h.setterId !== sellerId) continue;
    const ts = h.visitedAt || h.createdAt;
    if (isTimestampInRange(ts, range)) {
      doorKeys.add(`${h.parcelId}::${getNYDateKey(new Date(ts))}`);
    }
  }
  for (const v of visits) {
    if (v.stage === "CANCELLED") continue;
    if (sellerId !== null && v.setterId !== sellerId) continue;
    if (isTimestampInRange(v.createdAt, range)) {
      doorKeys.add(`${v.parcelId}::${getNYDateKey(new Date(v.createdAt))}`);
    }
  }

  let leadsGenerated = 0;
  let projectsClosed = 0;
  let totalRevenue = 0;
  let totalCost = 0;

  for (const v of visits) {
    if (v.stage === "CANCELLED") continue;
    const matchesParticipant =
      sellerId === null || isUserParticipantOnVisit(v, sellerId, sellerNormName);

    if (matchesParticipant && isRealLeadVisit(v)) {
      const leadTs = v.leadGeneratedAt || v.createdAt;
      if (isTimestampInRange(leadTs, range)) {
        leadsGenerated++;
      }
    }

    if (isClosedProjectInRange(v, range)) {
      const fin = computeVisitFinancials(v);
      if (sellerId === null) {
        projectsClosed++;
        totalRevenue += fin.totalSale;
        totalCost += fin.totalCost;
      } else {
        const shares = resolveVisitSellerShares(v, userIdByNormName);
        const myShare = shares.find((s) => s.userId === sellerId);
        if (myShare) {
          projectsClosed++;
          totalRevenue += fin.totalSale * myShare.share;
          totalCost += fin.totalCost * myShare.share;
        }
      }
    }
  }

  return {
    doorsKnocked: doorKeys.size,
    leadsGenerated,
    projectsClosed,
    totalRevenue,
    totalCost,
    averageTicket: projectsClosed > 0 ? totalRevenue / projectsClosed : 0,
  };
}

export function buildAdminAnalyticsPayload(params: {
  visits: AnalyticsVisitRow[];
  parcelHistory: AnalyticsParcelHistoryRow[];
  users: AnalyticsUserRow[];
  projectTypes: AnalyticsProjectTypeRow[];
  weeklyGoal: unknown;
  monthlyGoal: unknown;
  options: AdminAnalyticsOptions;
}) {
  const { visits, parcelHistory, users, projectTypes, weeklyGoal, monthlyGoal, options } = params;
  const period = options.period || "all";
  const sellerId = options.sellerId && !isNaN(options.sellerId) ? options.sellerId : null;

  const userById = new Map<number, AnalyticsUserRow>();
  const userIdByNormName = new Map<string, number>();
  for (const u of users) {
    userById.set(u.id, u);
    const norm = normalizeText(u.name);
    if (norm) userIdByNormName.set(norm, u.id);
  }

  const selectedSeller = sellerId ? userById.get(sellerId) || null : null;
  const selectedSellerNormName = normalizeText(selectedSeller?.name);

  const activeRange = getRankingDateRange(period, options.startDate, options.endDate);
  const weekRange = getRankingDateRange("week");
  const monthRange = getRankingDateRange("month");
  const yearRange = getRankingDateRange("year");

  // 1. Company/Seller comparative summaries (Semanal / Mensual / Anual)
  const companySummary = {
    week: buildPeriodSummary(visits, parcelHistory, weekRange, sellerId, selectedSellerNormName, userIdByNormName),
    month: buildPeriodSummary(visits, parcelHistory, monthRange, sellerId, selectedSellerNormName, userIdByNormName),
    year: buildPeriodSummary(visits, parcelHistory, yearRange, sellerId, selectedSellerNormName, userIdByNormName),
  };

  // 2. Doors knocked in active range
  const doorKeys = new Set<string>();
  const doorsByUser = new Map<number, Set<string>>();

  for (const h of parcelHistory) {
    const ts = h.visitedAt || h.createdAt;
    if (!isTimestampInRange(ts, activeRange)) continue;
    const key = `${h.parcelId}::${getNYDateKey(new Date(ts))}`;
    if (!doorsByUser.has(h.setterId)) doorsByUser.set(h.setterId, new Set());
    doorsByUser.get(h.setterId)!.add(key);
    if (sellerId === null || h.setterId === sellerId) {
      doorKeys.add(key);
    }
  }

  for (const v of visits) {
    if (v.stage === "CANCELLED") continue;
    if (!isTimestampInRange(v.createdAt, activeRange)) continue;
    const key = `${v.parcelId}::${getNYDateKey(new Date(v.createdAt))}`;
    if (!doorsByUser.has(v.setterId)) doorsByUser.set(v.setterId, new Set());
    doorsByUser.get(v.setterId)!.add(key);
    if (sellerId === null || v.setterId === sellerId) {
      doorKeys.add(key);
    }
  }

  const doorsKnocked = doorKeys.size;

  // 3. Leads, opportunities, closed projects, revenue & objections in active range
  let leadsGenerated = 0;
  let qualifiedOpportunities = 0;
  let parcels = 0;
  let closerLeads = 0;
  let projectsInProgress = 0;
  let projectsClosed = 0;
  let projectsCancelled = 0;
  let appointments = 0;
  let setterObjectionsCount = 0;
  let closerObjectionsCount = 0;

  let totalRevenue = 0;
  let fullDealRevenue = 0;
  let totalCost = 0;
  let totalCommissionAmount = 0;
  let activePipelineRevenue = 0;
  let sharedDealsCount = 0;
  let soloDealsCount = 0;

  const prospectsBySetter = new Map<number, number>();
  const opportunitiesByCloser = new Map<number, number>();
  const closedByUser = new Map<number, number>();

  const setterObjMap = new Map<number, { id: number; name: string; color: string; count: number }>();
  const closerObjMap = new Map<number, { id: number; name: string; color: string; count: number }>();
  const setterObjByUser = new Map<number, number>();
  const closerObjByUser = new Map<number, number>();

  // Initialize product buckets
  const productBuckets = new Map<
    number,
    {
      id: number;
      name: string;
      closedCount: number;
      inProjectCount: number;
      allStagesCount: number;
      revenue: number;
      cost: number;
      commission: number;
      pipelineRevenue: number;
      bySeller: Map<number, ProductSellerBreakdown>;
      deals: ProductDealItem[];
    }
  >();

  for (const pt of projectTypes) {
    productBuckets.set(pt.id, {
      id: pt.id,
      name: pt.name,
      closedCount: 0,
      inProjectCount: 0,
      allStagesCount: 0,
      revenue: 0,
      cost: 0,
      commission: 0,
      pipelineRevenue: 0,
      bySeller: new Map(),
      deals: [],
    });
  }

  // Initialize per-seller stats
  const sellerStatsMap = new Map<
    number,
    {
      id: number;
      name: string;
      role: string;
      doors: number;
      leads: number;
      opportunities: number;
      projectsClosed: number;
      sharedDeals: number;
      projectsInProgress: number;
      totalRevenue: number;
      fullDealRevenue: number;
      totalCost: number;
      products: Map<number, { projectTypeId: number; name: string; closedCount: number; revenue: number }>;
    }
  >();

  for (const u of users) {
    if (isExcludedRankingUser(u.name)) continue;
    sellerStatsMap.set(u.id, {
      id: u.id,
      name: u.name,
      role: u.role,
      doors: doorsByUser.get(u.id)?.size || 0,
      leads: 0,
      opportunities: 0,
      projectsClosed: 0,
      sharedDeals: 0,
      projectsInProgress: 0,
      totalRevenue: 0,
      fullDealRevenue: 0,
      totalCost: 0,
      products: new Map(),
    });
  }

  const ensureProductBucket = (pt: { id: number; name: string }) => {
    if (!productBuckets.has(pt.id)) {
      productBuckets.set(pt.id, {
        id: pt.id,
        name: pt.name,
        closedCount: 0,
        inProjectCount: 0,
        allStagesCount: 0,
        revenue: 0,
        cost: 0,
        commission: 0,
        pipelineRevenue: 0,
        bySeller: new Map(),
        deals: [],
      });
    }
    return productBuckets.get(pt.id)!;
  };

  for (const v of visits) {
    const fin = computeVisitFinancials(v);
    const shares = resolveVisitSellerShares(v, userIdByNormName);
    const matchesSeller =
      sellerId === null || isUserParticipantOnVisit(v, sellerId, selectedSellerNormName);

    const leadTs = v.leadGeneratedAt || v.createdAt;
    const isLeadInPeriod = v.stage !== "CANCELLED" && isRealLeadVisit(v) && isTimestampInRange(leadTs, activeRange);
    const isCreatedInPeriod = isTimestampInRange(v.createdAt, activeRange);
    const isClosedInPeriod = isClosedProjectInRange(v, activeRange);
    const isProjectStage = v.stage === "PROJECT";

    // Global seller leaderboard accumulation (independent of sellerId filter so table compares all sellers)
    if (isLeadInPeriod) {
      prospectsBySetter.set(v.setterId, (prospectsBySetter.get(v.setterId) || 0) + 1);
      const setterStat = sellerStatsMap.get(v.setterId);
      if (setterStat) setterStat.leads++;
    }

    if (
      (v.stage === "PROPOSAL_ACCEPTED" || v.stage === "PROJECT" || v.stage === "CLOSED") &&
      isTimestampInRange(leadTs, activeRange)
    ) {
      const oppIds = new Set<number>();
      if (v.closerId) oppIds.add(v.closerId);
      for (const s of shares) oppIds.add(s.userId);
      for (const uid of Array.from(oppIds)) {
        opportunitiesByCloser.set(uid, (opportunitiesByCloser.get(uid) || 0) + 1);
        const st = sellerStatsMap.get(uid);
        if (st) st.opportunities++;
      }
    }

    if (isProjectStage) {
      const projIds = new Set<number>();
      if (v.closerId) projIds.add(v.closerId);
      for (const s of shares) projIds.add(s.userId);
      for (const uid of Array.from(projIds)) {
        const st = sellerStatsMap.get(uid);
        if (st) st.projectsInProgress++;
      }
    }

    if (isClosedInPeriod) {
      const isShared = shares.length > 1;
      for (const s of shares) {
        closedByUser.set(s.userId, (closedByUser.get(s.userId) || 0) + 1);
        const st = sellerStatsMap.get(s.userId);
        if (st) {
          st.projectsClosed++;
          if (isShared) st.sharedDeals++;
          st.totalRevenue += fin.totalSale * s.share;
          st.fullDealRevenue += fin.totalSale;
          st.totalCost += fin.totalCost * s.share;
          for (const item of fin.byProjectType) {
            const prev = st.products.get(item.projectTypeId) || {
              projectTypeId: item.projectTypeId,
              name: item.projectTypeName,
              closedCount: 0,
              revenue: 0,
            };
            prev.closedCount += 1;
            prev.revenue += item.sale * s.share;
            st.products.set(item.projectTypeId, prev);
          }
        }
      }
    }

    // Filtered dashboard totals (company-wide or selected seller)
    if (!matchesSeller) continue;

    if (isLeadInPeriod) leadsGenerated++;
    if (
      (v.stage === "PROPOSAL_ACCEPTED" || v.stage === "PROJECT" || v.stage === "CLOSED") &&
      isTimestampInRange(leadTs, activeRange)
    ) {
      qualifiedOpportunities++;
    }

    if (v.stage === "IN_PROGRESS" && isCreatedInPeriod) parcels++;
    if (v.stage === "PROPOSAL_ACCEPTED" && isTimestampInRange(leadTs, activeRange)) closerLeads++;
    if (isProjectStage) {
      projectsInProgress++;
      const myShare = sellerId !== null ? shares.find((s) => s.userId === sellerId) : null;
      const factor = sellerId === null ? 1 : (myShare?.share ?? 0);
      activePipelineRevenue += fin.totalSale * factor;
    }
    if (v.stage === "CANCELLED" && isCreatedInPeriod) projectsCancelled++;
    if (isActiveAppointmentVisit(v) && isTimestampInRange(leadTs, activeRange)) appointments++;

    if (isCreatedInPeriod) {
      for (const vo of v.objections) {
        setterObjectionsCount++;
        const ex = setterObjMap.get(vo.objection.id) || {
          id: vo.objection.id,
          name: vo.objection.name,
          color: vo.objection.color,
          count: 0,
        };
        ex.count++;
        setterObjMap.set(vo.objection.id, ex);
        setterObjByUser.set(v.setterId, (setterObjByUser.get(v.setterId) || 0) + 1);
      }

      for (const vco of v.closerObjections) {
        closerObjectionsCount++;
        const ex = closerObjMap.get(vco.closerObjection.id) || {
          id: vco.closerObjection.id,
          name: vco.closerObjection.name,
          color: vco.closerObjection.color,
          count: 0,
        };
        ex.count++;
        closerObjMap.set(vco.closerObjection.id, ex);
        if (v.closerId) {
          closerObjByUser.set(v.closerId, (closerObjByUser.get(v.closerId) || 0) + 1);
        }
      }
    }

    // Product metrics attribution
    const clientName =
      (v.projectDetails?.clientName as string | undefined) ||
      v.bill?.clientName ||
      v.parcel.ownerName ||
      "Sin nombre";
    const sellersLabel = shares
      .map((s) => {
        const u = userById.get(s.userId);
        const name = u?.name || `ID ${s.userId}`;
        return shares.length > 1 ? `${name} (${s.percentage}%)` : name;
      })
      .join(", ") || v.closer?.name || v.setter.name;

    if (isCreatedInPeriod) {
      for (const vp of v.projects) {
        const bucket = ensureProductBucket(vp.projectType);
        bucket.allStagesCount++;
      }
    }

    if (isProjectStage) {
      const myShare = sellerId !== null ? shares.find((s) => s.userId === sellerId) : null;
      const factor = sellerId === null ? 1 : (myShare?.share ?? 0);
      if (sellerId === null || myShare || v.setterId === sellerId || v.closerId === sellerId) {
        const effectiveFactor = factor > 0 ? factor : 1;
        for (const item of fin.byProjectType) {
          const bucket = ensureProductBucket({ id: item.projectTypeId, name: item.projectTypeName });
          bucket.inProjectCount++;
          bucket.pipelineRevenue += item.sale * effectiveFactor;
          bucket.deals.push({
            visitId: v.id,
            address: v.parcel.address,
            clientName,
            closingDate: v.projectDetails?.closingDate
              ? new Date(v.projectDetails.closingDate).toISOString()
              : null,
            stage: "PROJECT",
            amount: item.sale * effectiveFactor,
            fullVisitAmount: fin.totalSale,
            sharePct: Math.round(effectiveFactor * 100),
            isSharedProject: v.projects.length > 1,
            allProjectTypes: v.projects.map((p) => p.projectType.name),
            sellersLabel,
          });
        }
      }
    }

    if (isClosedInPeriod) {
      const myShare = sellerId !== null ? shares.find((s) => s.userId === sellerId) : null;
      if (sellerId === null || myShare) {
        const factor = sellerId === null ? 1 : myShare!.share;
        projectsClosed++;
        if (shares.length > 1) sharedDealsCount++;
        else soloDealsCount++;

        totalRevenue += fin.totalSale * factor;
        fullDealRevenue += fin.totalSale;
        totalCost += fin.totalCost * factor;
        totalCommissionAmount += fin.totalCommission * factor;

        for (const item of fin.byProjectType) {
          const bucket = ensureProductBucket({ id: item.projectTypeId, name: item.projectTypeName });
          bucket.closedCount++;
          bucket.revenue += item.sale * factor;
          bucket.cost += item.cost * factor;
          bucket.commission += item.commission * factor;

          const relevantShares = sellerId === null ? shares : shares.filter((s) => s.userId === sellerId);
          for (const s of relevantShares) {
            const u = userById.get(s.userId);
            if (!u) continue;
            const prevSeller = bucket.bySeller.get(s.userId) || {
              userId: s.userId,
              name: u.name,
              closedCount: 0,
              revenue: 0,
            };
            prevSeller.closedCount += 1;
            prevSeller.revenue += item.sale * s.share;
            bucket.bySeller.set(s.userId, prevSeller);
          }

          bucket.deals.push({
            visitId: v.id,
            address: v.parcel.address,
            clientName,
            closingDate: v.projectDetails?.closingDate
              ? new Date(v.projectDetails.closingDate).toISOString()
              : (v.completedAt ? new Date(v.completedAt).toISOString() : null),
            stage: "CLOSED",
            amount: item.sale * factor,
            fullVisitAmount: fin.totalSale,
            sharePct: Math.round(factor * 100),
            isSharedProject: v.projects.length > 1,
            allProjectTypes: v.projects.map((p) => p.projectType.name),
            sellersLabel,
          });
        }
      }
    }
  }

  // Compute product totals & percentages
  let totalClosedProductCount = 0;
  let totalClosedProductRevenue = 0;
  for (const b of Array.from(productBuckets.values())) {
    totalClosedProductCount += b.closedCount;
    totalClosedProductRevenue += b.revenue;
  }

  const projectMetrics: RichProjectTypeMetric[] = Array.from(productBuckets.values())
    .map((b) => {
      const dealsSorted = [...b.deals].sort((a, c) => {
        if (a.stage !== c.stage) return a.stage === "CLOSED" ? -1 : 1;
        const da = a.closingDate ? new Date(a.closingDate).getTime() : 0;
        const dc = c.closingDate ? new Date(c.closingDate).getTime() : 0;
        return dc - da;
      });
      const sellersSorted = Array.from(b.bySeller.values()).sort(
        (a, c) => c.revenue - a.revenue || c.closedCount - a.closedCount,
      );
      return {
        id: b.id,
        name: b.name,
        count: b.closedCount > 0 ? b.closedCount : b.allStagesCount,
        closedCount: b.closedCount,
        inProjectCount: b.inProjectCount,
        allStagesCount: b.allStagesCount,
        revenue: b.revenue,
        cost: b.cost,
        commission: b.commission,
        pipelineRevenue: b.pipelineRevenue,
        averageTicket: b.closedCount > 0 ? b.revenue / b.closedCount : 0,
        salesPct: totalClosedProductCount > 0 ? (b.closedCount / totalClosedProductCount) * 100 : 0,
        revenuePct: totalClosedProductRevenue > 0 ? (b.revenue / totalClosedProductRevenue) * 100 : 0,
        bySeller: sellersSorted,
        deals: dealsSorted,
      };
    })
    .sort((a, b) => b.closedCount - a.closedCount || b.revenue - a.revenue || b.inProjectCount - a.inProjectCount);

  // Company revenue denominator for seller % share
  let companyRangeRevenue = 0;
  for (const st of Array.from(sellerStatsMap.values())) {
    companyRangeRevenue += st.totalRevenue;
  }

  const sellerPerformance: SellerPerformanceRow[] = Array.from(sellerStatsMap.values())
    .filter(
      (s) =>
        s.doors > 0 ||
        s.leads > 0 ||
        s.projectsClosed > 0 ||
        s.projectsInProgress > 0 ||
        s.totalRevenue > 0,
    )
    .map((s) => ({
      id: s.id,
      name: s.name,
      role: s.role,
      doors: s.doors,
      leads: s.leads,
      doorToLeadRate: s.doors > 0 ? Math.min(100, (s.leads / s.doors) * 100) : 0,
      opportunities: s.opportunities,
      projectsClosed: s.projectsClosed,
      sharedDeals: s.sharedDeals,
      projectsInProgress: s.projectsInProgress,
      leadToCloseRate: s.opportunities > 0 ? Math.min(100, (s.projectsClosed / s.opportunities) * 100) : 0,
      totalRevenue: s.totalRevenue,
      fullDealRevenue: s.fullDealRevenue,
      totalCost: s.totalCost,
      revenuePct: companyRangeRevenue > 0 ? (s.totalRevenue / companyRangeRevenue) * 100 : 0,
      averageTicket: s.projectsClosed > 0 ? s.totalRevenue / s.projectsClosed : 0,
      productBreakdown: Array.from(s.products.values()).sort(
        (a, b) => b.revenue - a.revenue || b.closedCount - a.closedCount,
      ),
    }))
    .sort(
      (a, b) =>
        b.totalRevenue - a.totalRevenue ||
        b.projectsClosed - a.projectsClosed ||
        b.leads - a.leads ||
        b.doors - a.doors,
    );

  // Rankings & Conversion cards
  const topDoorsKnocked = Array.from(doorsByUser.entries())
    .map(([id, set]) => ({ id, name: userById.get(id)?.name || "", count: set.size }))
    .filter((u) => u.name && !isExcludedRankingUser(u.name))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const topProspects = Array.from(prospectsBySetter.entries())
    .map(([id, count]) => ({ id, name: userById.get(id)?.name || "", count }))
    .filter((u) => u.name && !isExcludedRankingUser(u.name))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const topProjectsClosed = Array.from(closedByUser.entries())
    .map(([id, count]) => ({ id, name: userById.get(id)?.name || "", count }))
    .filter((u) => u.name && !isExcludedRankingUser(u.name))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const topConversionBySetter = sellerPerformance
    .filter((s) => s.role === "SETTER" || s.role === "SETTER_JR" || s.role === "TRAINEE")
    .filter((s) => s.doors > 0 || s.leads > 0)
    .map((s) => ({
      id: s.id,
      name: s.name,
      doors: s.doors,
      prospects: s.leads,
      rate: s.doorToLeadRate,
    }))
    .sort((a, b) => b.rate - a.rate || b.prospects - a.prospects);

  const topConversionByCloser = sellerPerformance
    .filter((s) => s.role === "CLOSER" || s.projectsClosed > 0)
    .filter((s) => s.opportunities > 0 || s.projectsClosed > 0)
    .map((s) => ({
      id: s.id,
      name: s.name,
      prospects: s.opportunities,
      closed: s.projectsClosed,
      rate: s.leadToCloseRate,
    }))
    .sort((a, b) => b.rate - a.rate || b.closed - a.closed);

  const topSetterObjections = Array.from(setterObjMap.values()).sort((a, b) => b.count - a.count).slice(0, 10);
  const topCloserObjections = Array.from(closerObjMap.values()).sort((a, b) => b.count - a.count).slice(0, 10);

  const topSetterObjectionsByUser = Array.from(setterObjByUser.entries())
    .map(([id, count]) => ({ id, name: userById.get(id)?.name || "", count }))
    .filter((u) => u.name)
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const topCloserObjectionsByUser = Array.from(closerObjByUser.entries())
    .map(([id, count]) => ({ id, name: userById.get(id)?.name || "", count }))
    .filter((u) => u.name)
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const conversionDoorToProspect = doorsKnocked > 0 ? Math.min(100, (leadsGenerated / doorsKnocked) * 100) : 0;
  const conversionProspectToClosed =
    qualifiedOpportunities > 0 ? Math.min(100, (projectsClosed / qualifiedOpportunities) * 100) : 0;

  const grossMargin = totalRevenue - totalCost;
  const grossMarginPct = totalRevenue > 0 ? (grossMargin / totalRevenue) * 100 : 0;
  const averageTicket = projectsClosed > 0 ? totalRevenue / projectsClosed : 0;

  return {
    // Filter metadata
    period,
    sellerId,
    selectedSeller,
    dateRange: {
      startDateKey: activeRange.startDateKey,
      endDateKey: activeRange.endDateKey,
    },

    // Existing fields (backward compatible & bugs fixed!)
    doorsKnocked,
    parcels,
    setterObjections: setterObjectionsCount,
    leadsGenerated,
    qualifiedOpportunities,
    closerLeads,
    projectsInProgress,
    projectsClosed,
    projectsCancelled,
    closerObjectionsCount,
    appointments,
    weeklyGoal,
    monthlyGoal,
    topDoorsKnocked,
    topProspects,
    topProjectsClosed,
    topSetterObjections,
    topCloserObjections,
    topSetterObjectionsByUser,
    topCloserObjectionsByUser,
    projectMetrics,
    conversionDoorToProspect,
    conversionProspectToClosed,
    topConversionBySetter,
    topConversionByCloser,

    // New financial, period comparison & seller analytics fields
    financials: {
      totalRevenue,
      fullDealRevenue,
      totalCost,
      totalCommissionAmount,
      grossMargin,
      grossMarginPct,
      averageTicket,
      activePipelineRevenue,
      sharedDealsCount,
      soloDealsCount,
    },
    companySummary,
    sellerPerformance,
    sellersList: users
      .filter((u) => !isExcludedRankingUser(u.name))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}
