import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { buildAdminAnalyticsPayload } from "@/lib/metrics-analytics";
import { computeVisitFinancials } from "@/lib/project-finance";
import { getRankingDateRange, isTimestampInRange } from "@/lib/ranking-dates";
import { isRealLeadVisit, isClosedProjectInRange } from "@/lib/ranking-metrics";
export const dynamic = "force-dynamic";

function getDateRanges() {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - now.getDay());
  startOfWeek.setHours(0, 0, 0, 0);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  return { startOfToday, startOfWeek, startOfMonth };
}

async function resolveUserNames(
  items: { id: number; count: number }[]
): Promise<{ id: number; name: string; count: number }[]> {
  const result: { id: number; name: string; count: number }[] = [];
  for (const item of items) {
    const user = await prisma.user.findUnique({
      where: { id: item.id },
      select: { name: true },
    });
    if (user) {
      result.push({ id: item.id, name: user.name, count: item.count });
    }
  }
  return result;
}

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = parseInt(session.user.id);
  const role = session.user.role;

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  const mode = searchParams.get("mode");
  const period = searchParams.get("period") || "all";
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");
  const sellerIdParam = searchParams.get("sellerId");

  const { startOfToday, startOfWeek, startOfMonth } = getDateRanges();

  let whereClause: Record<string, unknown> = {};
  if (role === "SETTER" || role === "SETTER_JR") {
    whereClause = { setterId: userId };
  } else if (role === "CLOSER") {
    whereClause = { closerId: userId };
  } else if (role === "PARTNER") {
    whereClause = { parcel: { partnerId: userId } };
  }

  // ── ADMIN VIEW ──────────────────────────────────────────────
  if (type === "admin") {
    const dayRange = getRankingDateRange("day");
    const weekRange = getRankingDateRange("week");
    const monthRange = getRankingDateRange("month");
    const yearRange = getRankingDateRange("year");

    const [
      allVisitsForAdmin,
      topClosersRaw,
      topSettersRaw,
    ] = await Promise.all([
      prisma.visit.findMany({
        where: { stage: { not: "CANCELLED" } },
        select: {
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
          projectDetails: true,
          projects: {
            select: {
              projectType: { select: { id: true, name: true } },
            },
          },
        },
      }),
      prisma.visit.groupBy({
        by: ["closerId"],
        _count: { closerId: true },
        where: { stage: "CLOSED", closerId: { not: null } },
        orderBy: { _count: { closerId: "desc" } },
        take: 3,
      }),
      prisma.visit.groupBy({
        by: ["setterId"],
        _count: { setterId: true },
        where: { stage: { not: "CANCELLED" } },
        orderBy: { _count: { setterId: "desc" } },
        take: 3,
      }),
    ]);

    let doorsToday = 0, doorsWeek = 0, doorsMonth = 0, doorsTotal = 0;
    let leadsToday = 0, leadsWeek = 0, leadsMonth = 0, leadsTotal = 0;
    let closedToday = 0, closedWeek = 0, closedMonth = 0, closedTotal = 0;
    let totalBilling = 0, totalBillingWeek = 0, totalBillingMonth = 0, totalBillingYear = 0;

    for (const v of allVisitsForAdmin) {
      doorsTotal++;
      if (isTimestampInRange(v.createdAt, dayRange)) doorsToday++;
      if (isTimestampInRange(v.createdAt, weekRange)) doorsWeek++;
      if (isTimestampInRange(v.createdAt, monthRange)) doorsMonth++;

      if (isRealLeadVisit(v)) {
        const leadTs = v.leadGeneratedAt || v.createdAt;
        leadsTotal++;
        if (isTimestampInRange(leadTs, dayRange)) leadsToday++;
        if (isTimestampInRange(leadTs, weekRange)) leadsWeek++;
        if (isTimestampInRange(leadTs, monthRange)) leadsMonth++;
      }

      if (v.stage === "CLOSED") {
        closedTotal++;
        const sale = computeVisitFinancials(v).totalSale;
        totalBilling += sale;
        if (isClosedProjectInRange(v, dayRange)) closedToday++;
        if (isClosedProjectInRange(v, weekRange)) {
          closedWeek++;
          totalBillingWeek += sale;
        }
        if (isClosedProjectInRange(v, monthRange)) {
          closedMonth++;
          totalBillingMonth += sale;
        }
        if (isClosedProjectInRange(v, yearRange)) {
          totalBillingYear += sale;
        }
      }
    }

    const topClosers = await resolveUserNames(
      topClosersRaw
        .filter((i) => i.closerId != null)
        .map((i) => ({ id: i.closerId!, count: i._count.closerId }))
    );
    const topSetters = await resolveUserNames(
      topSettersRaw.map((i) => ({ id: i.setterId, count: i._count.setterId }))
    );

    return NextResponse.json({
      doorsKnockedToday: doorsToday,
      doorsKnockedWeek: doorsWeek,
      doorsKnockedMonth: doorsMonth,
      doorsKnockedTotal: doorsTotal,
      leadsCreatedToday: leadsToday,
      leadsCreatedWeek: leadsWeek,
      leadsCreatedMonth: leadsMonth,
      leadsCreatedTotal: leadsTotal,
      projectsClosedToday: closedToday,
      projectsClosedWeek: closedWeek,
      projectsClosedMonth: closedMonth,
      projectsClosedTotal: closedTotal,
      totalBilling,
      totalBillingWeek,
      totalBillingMonth,
      totalBillingYear,
      topClosers,
      topSetters,
    });
  }

  // ── PERSONAL VIEW ───────────────────────────────────────────
  if (mode === "own") {
    const personalWhereClause = role === "ADMIN" ? { setterId: userId } : whereClause;
    const personalCloserWhere = role === "ADMIN" ? { closerId: userId } : whereClause;

    const [
      doorsToday,
      doorsWeek,
      doorsMonth,
      doorsTotal,
      leadsToday,
      leadsWeek,
      leadsMonth,
      leadsTotal,
      closedToday,
      closedWeek,
      closedMonth,
      closedTotal,
    ] = await Promise.all([
      prisma.visit.count({ where: { ...personalWhereClause, createdAt: { gte: startOfToday } } }),
      prisma.visit.count({ where: { ...personalWhereClause, createdAt: { gte: startOfWeek } } }),
      prisma.visit.count({ where: { ...personalWhereClause, createdAt: { gte: startOfMonth } } }),
      prisma.visit.count({ where: personalWhereClause }),
      prisma.visit.count({
        where: { ...personalWhereClause, stage: "PROPOSAL_ACCEPTED", createdAt: { gte: startOfToday } },
      }),
      prisma.visit.count({
        where: { ...personalWhereClause, stage: "PROPOSAL_ACCEPTED", createdAt: { gte: startOfWeek } },
      }),
      prisma.visit.count({
        where: { ...personalWhereClause, stage: "PROPOSAL_ACCEPTED", createdAt: { gte: startOfMonth } },
      }),
      prisma.visit.count({ where: { ...personalWhereClause, stage: "PROPOSAL_ACCEPTED" } }),
      prisma.visit.count({
        where: { ...personalCloserWhere, stage: "CLOSED", completedAt: { gte: startOfToday } },
      }),
      prisma.visit.count({
        where: { ...personalCloserWhere, stage: "CLOSED", completedAt: { gte: startOfWeek } },
      }),
      prisma.visit.count({
        where: { ...personalCloserWhere, stage: "CLOSED", completedAt: { gte: startOfMonth } },
      }),
      prisma.visit.count({ where: { ...personalCloserWhere, stage: "CLOSED" } }),
    ]);

    return NextResponse.json({
      doorsKnockedToday: doorsToday,
      doorsKnockedWeek: doorsWeek,
      doorsKnockedMonth: doorsMonth,
      doorsKnockedTotal: doorsTotal,
      leadsGeneratedToday: leadsToday,
      leadsGeneratedWeek: leadsWeek,
      leadsGeneratedMonth: leadsMonth,
      leadsGeneratedTotal: leadsTotal,
      projectsClosedToday: closedToday,
      projectsClosedWeek: closedWeek,
      projectsClosedMonth: closedMonth,
      projectsClosedTotal: closedTotal,
    });
  }

  // ── FULL ANALYTICS & PERIOD/SELLER FILTERED RESPONSE ────────
  const effectiveSellerId =
    role === "ADMIN"
      ? sellerIdParam && sellerIdParam !== "all"
        ? parseInt(sellerIdParam, 10)
        : null
      : userId;

  const now = new Date();
  const [visits, parcelHistory, users, projectTypes, weeklyGoal, monthlyGoal] =
    await Promise.all([
      prisma.visit.findMany({
        select: {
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
          parcel: {
            select: {
              id: true,
              address: true,
              ownerName: true,
            },
          },
          setter: {
            select: { id: true, name: true, role: true },
          },
          closer: {
            select: { id: true, name: true, role: true },
          },
          bill: {
            select: {
              phone: true,
              clientName: true,
              clientEmail: true,
              imageUrl: true,
              additionalFileUrl: true,
            },
          },
          projectDetails: true,
          projects: {
            select: {
              projectType: {
                select: { id: true, name: true },
              },
            },
          },
          commissions: {
            select: {
              userId: true,
              percentage: true,
              role: true,
              user: { select: { id: true, name: true, role: true } },
            },
          },
          objections: {
            select: {
              objection: { select: { id: true, name: true, color: true } },
            },
          },
          closerObjections: {
            select: {
              closerObjection: { select: { id: true, name: true, color: true } },
            },
          },
        },
      }),
      prisma.parcelVisitHistory.findMany({
        select: {
          id: true,
          parcelId: true,
          setterId: true,
          visitedAt: true,
          createdAt: true,
          status: true,
        },
      }),
      prisma.user.findMany({
        where: {
          isActive: true,
          role: { in: ["CLOSER", "SETTER", "SETTER_JR", "TRAINEE", "ADMIN"] },
        },
        select: { id: true, name: true, role: true },
      }),
      prisma.projectType.findMany({
        where: {
          isActive: true,
          name: { not: "Campos Comunes" },
        },
        select: { id: true, name: true },
      }),
      prisma.businessGoal.findFirst({
        where: { period: "weekly", startDate: { lte: now }, endDate: { gte: now } },
      }),
      prisma.businessGoal.findFirst({
        where: { period: "monthly", startDate: { lte: now }, endDate: { gte: now } },
      }),
    ]);

  const payload = buildAdminAnalyticsPayload({
    visits,
    parcelHistory,
    users,
    projectTypes,
    weeklyGoal,
    monthlyGoal,
    options: {
      period,
      startDate,
      endDate,
      sellerId: effectiveSellerId,
    },
  });

  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
}
