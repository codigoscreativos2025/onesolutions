import {
  RankingDateRange,
  getNYDateKey,
  isCalendarDateInRange,
  isTimestampInRange,
} from "./ranking-dates";

export const ALL_TIME_RANGE: RankingDateRange = {
  rangeStart: null,
  rangeEnd: null,
  startDateKey: null,
  endDateKey: null,
};

export const RANKING_VISIT_SELECT = {
  id: true,
  parcelId: true,
  setterId: true,
  closerId: true,
  stage: true,
  scheduledAt: true,
  completedAt: true,
  leadGeneratedAt: true,
  legacyNotes: true,
  createdAt: true,
  bill: {
    select: {
      phone: true,
      clientName: true,
      clientEmail: true,
      imageUrl: true,
      additionalFileUrl: true,
    },
  },
  projectDetails: {
    select: {
      clientName: true,
      clientEmail: true,
      closingDate: true,
    },
  },
  projects: {
    select: {
      projectType: {
        select: { name: true },
      },
    },
  },
  commissions: {
    select: { userId: true },
  },
} as const;

export function isExcludedRankingUser(name?: string | null): boolean {
  const normalized = name?.toLowerCase().trim() || "";
  return !normalized || normalized.includes("leads one solution");
}

export interface ParcelHistoryRow {
  id: number;
  parcelId: string;
  visitedAt: Date;
  createdAt: Date;
  status: string;
}

export interface VisitMetricRow {
  id: number;
  parcelId: string;
  setterId: number;
  closerId: number | null;
  stage: string;
  scheduledAt: Date | null;
  completedAt: Date | null;
  leadGeneratedAt: Date | null;
  legacyNotes: string | null;
  createdAt: Date;
  bill: {
    phone: string;
    clientName: string | null;
    clientEmail: string | null;
    imageUrl: string | null;
    additionalFileUrl: string | null;
  } | null;
  projectDetails: {
    clientName: string | null;
    clientEmail: string | null;
    closingDate: Date | null;
  } | null;
  projects: {
    projectType: { name: string };
  }[];
  commissions?: {
    userId: number;
  }[];
}

export interface UserMetricSource {
  id: number;
  role: string;
  parcelHistory: ParcelHistoryRow[];
  visitsAsSetter: VisitMetricRow[];
  visitsAsCloser: VisitMetricRow[];
  commissions: {
    visitId: number;
    visit: VisitMetricRow | null;
  }[];
}

const LEAD_PROGRESSED_STAGES = new Set(["PROPOSAL_ACCEPTED", "PROJECT", "CLOSED"]);
const DOOR_KNOCK_EXCLUDED_STAGES = new Set(["CANCELLED"]);

export function isRealLeadVisit(v: VisitMetricRow): boolean {
  if (LEAD_PROGRESSED_STAGES.has(v.stage)) {
    return true;
  }
  if (v.stage !== "IN_PROGRESS") {
    // Excludes CANCELLED, NOT_AVAILABLE, OBJECTION
    return false;
  }
  const hasBillData = Boolean(
    v.bill &&
      (v.bill.phone?.trim() ||
        v.bill.clientName?.trim() ||
        v.bill.clientEmail?.trim() ||
        v.bill.imageUrl ||
        v.bill.additionalFileUrl)
  );
  const hasDetailsData = Boolean(
    v.projectDetails &&
      (v.projectDetails.clientName?.trim() || v.projectDetails.clientEmail?.trim())
  );
  const hasProjects = v.projects && v.projects.length > 0;
  const hasLegacyNotes = Boolean(v.legacyNotes?.trim());

  return hasBillData || hasDetailsData || hasProjects || hasLegacyNotes;
}

export function isActiveAppointmentVisit(v: VisitMetricRow): boolean {
  if (v.stage === "CANCELLED" || v.closerId === null) return false;
  if (v.stage === "PROJECT" || v.stage === "CLOSED") return true;
  if (v.scheduledAt !== null) return true;
  if (
    v.stage === "PROPOSAL_ACCEPTED" &&
    !v.legacyNotes?.startsWith("[RECHAZO]")
  ) {
    return true;
  }
  return false;
}

export function isClosedProjectInRange(
  v: Pick<VisitMetricRow, "stage" | "completedAt" | "createdAt" | "projectDetails">,
  range: RankingDateRange
): boolean {
  if (v.stage !== "CLOSED") return false;
  if (v.projectDetails?.closingDate) {
    return isCalendarDateInRange(v.projectDetails.closingDate, range);
  }
  return isTimestampInRange(v.completedAt || v.createdAt, range);
}

export function computeUserRankingMetrics(
  user: UserMetricSource,
  range: RankingDateRange
) {
  // 1. Puertas Tocadas:
  // Unifica ParcelVisitHistory + Visits (para recuperar puertas previas al registro en ParcelVisitHistory)
  // deduplicando por (parcelId + día en America/New_York) para evitar contar doble una misma puerta tocada.
  const doorKeys = new Set<string>();

  for (const h of user.parcelHistory) {
    const ts = h.visitedAt || h.createdAt;
    if (isTimestampInRange(ts, range)) {
      doorKeys.add(`${h.parcelId}::${getNYDateKey(new Date(ts))}`);
    }
  }

  for (const v of user.visitsAsSetter) {
    if (DOOR_KNOCK_EXCLUDED_STAGES.has(v.stage)) continue;
    if (isTimestampInRange(v.createdAt, range)) {
      doorKeys.add(`${v.parcelId}::${getNYDateKey(new Date(v.createdAt))}`);
    }
  }

  const doors = doorKeys.size;

  // 2. Leads Generados:
  // Excluye puertas fallidas (NOT_AVAILABLE, OBJECTION, CANCELLED) y visitas vacías en IN_PROGRESS sin datos.
  // Fecha de referencia: leadGeneratedAt || createdAt.
  const leadsCreated = user.visitsAsSetter.filter((v) => {
    if (!isRealLeadVisit(v)) return false;
    const leadTs = v.leadGeneratedAt || v.createdAt;
    return isTimestampInRange(leadTs, range);
  }).length;

  // 3. Citas Agendadas:
  // Visitas con closer asignado y cita activa (excluye citas rechazadas o canceladas).
  // Fecha de referencia: leadGeneratedAt || createdAt.
  const appointmentsScheduled = user.visitsAsSetter.filter((v) => {
    if (!isActiveAppointmentVisit(v)) return false;
    const apptTs = v.leadGeneratedAt || v.createdAt;
    return isTimestampInRange(apptTs, range);
  }).length;

  // 4. Proyectos Cerrados:
  // Solo stage === "CLOSED" (excluye "PROJECT" / En Proyecto).
  const closedVisitsMap = new Map<number, VisitMetricRow>();

  for (const v of user.visitsAsCloser) {
    if (v.stage === "CLOSED") {
      closedVisitsMap.set(v.id, v);
    }
  }

  for (const comm of user.commissions) {
    if (comm.visit && comm.visit.stage === "CLOSED") {
      closedVisitsMap.set(comm.visit.id, comm.visit);
    }
  }

  // Para Trainees (SETTER / TRAINEE): en proyectos de Panel Solar, el Trainee asigna un Closer
  // y si no se registraron filas en CloserCommission, el Trainee sigue siendo el setterId del cierre.
  if (user.role === "SETTER" || user.role === "TRAINEE") {
    for (const v of user.visitsAsSetter) {
      if (v.stage !== "CLOSED") continue;
      const hasExplicitCommissions = (v.commissions?.length || 0) > 0;
      const hasSolar = v.projects?.some((p) =>
        p.projectType.name.toLowerCase().includes("solar")
      );
      if (!hasExplicitCommissions && hasSolar) {
        closedVisitsMap.set(v.id, v);
      }
    }
  }

  const projectsClosed = Array.from(closedVisitsMap.values()).filter((v) =>
    isClosedProjectInRange(v, range)
  ).length;

  return {
    doors,
    leadsCreated,
    appointmentsScheduled,
    projectsClosed,
  };
}
