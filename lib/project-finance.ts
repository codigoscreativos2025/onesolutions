export type FinanceCategoryKey =
  | "solar"
  | "roof"
  | "water"
  | "fence"
  | "gutter"
  | "remodelacion"
  | "other";

export interface ProjectTypeFinanceMapping {
  category: FinanceCategoryKey;
  saleKey:
    | "solarSalePrice"
    | "roofSalePrice"
    | "waterSalePrice"
    | "fenceSalePrice"
    | "gutterSalePrice"
    | "remodelacionSalePrice"
    | "otherSalePrice";
  costKey:
    | "solarCostPrice"
    | "roofCostPrice"
    | "waterCostPrice"
    | "fenceCostPrice"
    | "gutterCostPrice"
    | "remodelacionCostPrice"
    | "otherCostPrice";
  commKey:
    | "solarCommission"
    | "roofCommission"
    | "waterCommission"
    | "fenceCommission"
    | "gutterCommission"
    | "remodelacionCommission"
    | "otherCommission";
}

export const ALL_FINANCE_MAPPINGS: ProjectTypeFinanceMapping[] = [
  {
    category: "solar",
    saleKey: "solarSalePrice",
    costKey: "solarCostPrice",
    commKey: "solarCommission",
  },
  {
    category: "roof",
    saleKey: "roofSalePrice",
    costKey: "roofCostPrice",
    commKey: "roofCommission",
  },
  {
    category: "water",
    saleKey: "waterSalePrice",
    costKey: "waterCostPrice",
    commKey: "waterCommission",
  },
  {
    category: "fence",
    saleKey: "fenceSalePrice",
    costKey: "fenceCostPrice",
    commKey: "fenceCommission",
  },
  {
    category: "gutter",
    saleKey: "gutterSalePrice",
    costKey: "gutterCostPrice",
    commKey: "gutterCommission",
  },
  {
    category: "remodelacion",
    saleKey: "remodelacionSalePrice",
    costKey: "remodelacionCostPrice",
    commKey: "remodelacionCommission",
  },
  {
    category: "other",
    saleKey: "otherSalePrice",
    costKey: "otherCostPrice",
    commKey: "otherCommission",
  },
];

export function normalizeText(str: string | null | undefined): string {
  if (!str) return "";
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function toFiniteNumber(val: unknown): number {
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  if (typeof val === "string") {
    const cleaned = val.replace(/[$,\s]/g, "");
    const n = parseFloat(cleaned);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

export function getProjectTypeFinanceMapping(
  projectTypeName: string | null | undefined,
): ProjectTypeFinanceMapping {
  const norm = normalizeText(projectTypeName);
  if (norm.includes("solar")) return ALL_FINANCE_MAPPINGS[0];
  if (norm.includes("techo") || norm.includes("roof")) return ALL_FINANCE_MAPPINGS[1];
  if (norm.includes("agua") || norm.includes("purific") || norm.includes("water")) {
    return ALL_FINANCE_MAPPINGS[2];
  }
  if (norm.includes("fence") || norm.includes("cerca") || norm.includes("valla")) {
    return ALL_FINANCE_MAPPINGS[3];
  }
  if (norm.includes("gutter") || norm.includes("canaleta")) {
    return ALL_FINANCE_MAPPINGS[4];
  }
  if (norm.includes("remodel")) return ALL_FINANCE_MAPPINGS[5];
  return ALL_FINANCE_MAPPINGS[6];
}

export interface ProjectTypeBreakdown {
  projectTypeId: number;
  projectTypeName: string;
  sale: number;
  cost: number;
  commission: number;
}

export interface VisitFinancialSummary {
  totalSale: number;
  totalCost: number;
  totalCommission: number;
  byProjectType: ProjectTypeBreakdown[];
}

export interface VisitFinanceInput {
  projects?: { projectType: { id: number; name: string } }[] | null;
  projectDetails?: Record<string, unknown> | null;
}

/**
 * Computes total sale/cost/commission for a visit and attributes each amount
 * cleanly to its ProjectType, avoiding double counting on shared projects
 * (e.g. Panel Solar + Fence) while preserving backward compatibility for legacy
 * single-product deals saved in `otherSalePrice`.
 */
export function computeVisitFinancials(
  visit: VisitFinanceInput,
): VisitFinancialSummary {
  const pd = visit.projectDetails || {};
  const projects = visit.projects || [];

  const byProjectType: ProjectTypeBreakdown[] = [];
  const usedSaleKeys = new Set<string>();
  const usedCostKeys = new Set<string>();
  const usedCommKeys = new Set<string>();

  const hasOtherProjectType = projects.some(
    (p) => getProjectTypeFinanceMapping(p.projectType?.name).category === "other",
  );

  for (const vp of projects) {
    const pt = vp.projectType;
    if (!pt) continue;
    const mapping = getProjectTypeFinanceMapping(pt.name);

    let sale = !usedSaleKeys.has(mapping.saleKey)
      ? toFiniteNumber(pd[mapping.saleKey])
      : 0;
    let cost = !usedCostKeys.has(mapping.costKey)
      ? toFiniteNumber(pd[mapping.costKey])
      : 0;
    let comm = !usedCommKeys.has(mapping.commKey)
      ? toFiniteNumber(pd[mapping.commKey])
      : 0;

    usedSaleKeys.add(mapping.saleKey);
    usedCostKeys.add(mapping.costKey);
    usedCommKeys.add(mapping.commKey);

    // Legacy fallback: before dedicated fence/gutter/remodelacion columns existed,
    // single-project visits sometimes stored amounts in `otherSalePrice`/`otherCostPrice`.
    if (
      projects.length === 1 &&
      !hasOtherProjectType &&
      mapping.category !== "other"
    ) {
      if (sale === 0 && !usedSaleKeys.has("otherSalePrice")) {
        const legacySale = toFiniteNumber(pd.otherSalePrice);
        if (legacySale > 0) {
          sale = legacySale;
          usedSaleKeys.add("otherSalePrice");
        }
      }
      if (cost === 0 && !usedCostKeys.has("otherCostPrice")) {
        const legacyCost = toFiniteNumber(pd.otherCostPrice);
        if (legacyCost > 0) {
          cost = legacyCost;
          usedCostKeys.add("otherCostPrice");
        }
      }
      if (comm === 0 && !usedCommKeys.has("otherCommission")) {
        const legacyComm = toFiniteNumber(pd.otherCommission);
        if (legacyComm > 0) {
          comm = legacyComm;
          usedCommKeys.add("otherCommission");
        }
      }
    }

    byProjectType.push({
      projectTypeId: pt.id,
      projectTypeName: pt.name,
      sale,
      cost,
      commission: comm,
    });
  }

  let totalSale = 0;
  let totalCost = 0;
  let totalCommission = 0;
  for (const m of ALL_FINANCE_MAPPINGS) {
    totalSale += toFiniteNumber(pd[m.saleKey]);
    totalCost += toFiniteNumber(pd[m.costKey]);
    totalCommission += toFiniteNumber(pd[m.commKey]);
  }

  return {
    totalSale,
    totalCost,
    totalCommission,
    byProjectType,
  };
}

export interface SellerShare {
  userId: number;
  share: number; // 0..1, sums to 1 across sellers on the visit
  percentage: number; // 0..100
  source: "commission" | "rep_field" | "closer" | "setter";
}

export interface VisitSellerInput {
  setterId: number;
  closerId?: number | null;
  commissions?: { userId: number; percentage: number; role?: string }[] | null;
  projectDetails?: Record<string, unknown> | null;
}

/**
 * Resolves who sold/participated in a visit and their normalized attribution share
 * (summing to 1.0 across the visit so company revenue is never double-counted).
 */
export function resolveVisitSellerShares(
  visit: VisitSellerInput,
  userIdByNormalizedName: Map<string, number>,
): SellerShare[] {
  const commissions = (visit.commissions || []).filter(
    (c) => c.userId && toFiniteNumber(c.percentage) > 0,
  );

  if (commissions.length > 0) {
    const grouped = new Map<number, number>();
    for (const c of commissions) {
      grouped.set(
        c.userId,
        (grouped.get(c.userId) || 0) + toFiniteNumber(c.percentage),
      );
    }
    const totalPct = Array.from(grouped.values()).reduce((a, b) => a + b, 0);
    if (totalPct > 0) {
      return Array.from(grouped.entries()).map(([userId, pct]) => ({
        userId,
        share: pct / totalPct,
        percentage: Math.round((pct / totalPct) * 1000) / 10,
        source: "commission",
      }));
    }
  }

  const pd = visit.projectDetails;
  if (pd) {
    const repSpecs = [
      { name: pd.primaryRep, pct: pd.primaryRepCommPct },
      { name: pd.secondaryRep, pct: pd.secondaryRepCommPct },
      { name: pd.tertiaryRep, pct: pd.tertiaryRepCommPct },
    ];
    const matched = new Map<number, number>();
    for (const spec of repSpecs) {
      if (typeof spec.name !== "string") continue;
      const uid = userIdByNormalizedName.get(normalizeText(spec.name));
      if (!uid) continue;
      matched.set(uid, (matched.get(uid) || 0) + Math.max(0, toFiniteNumber(spec.pct)));
    }
    if (matched.size > 0) {
      const totalPct = Array.from(matched.values()).reduce((a, b) => a + b, 0);
      return Array.from(matched.entries()).map(([userId, pct]) => {
        const share = totalPct > 0 ? pct / totalPct : 1 / matched.size;
        return {
          userId,
          share,
          percentage: Math.round(share * 1000) / 10,
          source: "rep_field",
        };
      });
    }
  }

  if (visit.closerId) {
    return [
      {
        userId: visit.closerId,
        share: 1,
        percentage: 100,
        source: "closer",
      },
    ];
  }

  if (visit.setterId) {
    return [
      {
        userId: visit.setterId,
        share: 1,
        percentage: 100,
        source: "setter",
      },
    ];
  }

  return [];
}

/**
 * Checks whether a given user participates on a visit across setter, closer,
 * commission splits, or rep name fields.
 */
export function isUserParticipantOnVisit(
  visit: VisitSellerInput,
  targetUserId: number,
  targetUserNormalizedName?: string,
): boolean {
  if (visit.setterId === targetUserId || visit.closerId === targetUserId) {
    return true;
  }
  if (visit.commissions?.some((c) => c.userId === targetUserId)) {
    return true;
  }
  if (targetUserNormalizedName && visit.projectDetails) {
    const reps = [
      visit.projectDetails.primaryRep,
      visit.projectDetails.secondaryRep,
      visit.projectDetails.tertiaryRep,
    ];
    for (const r of reps) {
      if (typeof r === "string" && normalizeText(r) === targetUserNormalizedName) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Matches a free-text search query (accent- and case-insensitive) against multiple
 * visit fields (address, client, project types including shared combinations, reps).
 * Every whitespace-separated token must match at least one field.
 */
export function matchesSearchTokens(
  fields: (string | null | undefined)[],
  query: string,
): boolean {
  const normQuery = normalizeText(query);
  if (!normQuery) return true;
  const tokens = normQuery.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const combined = fields.map((f) => normalizeText(f)).filter(Boolean).join(" ");
  return tokens.every((tok) => combined.includes(tok));
}
