import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { verifyApiAuth } from "@/lib/auth-utils";
import { getRankingDateRange } from "@/lib/ranking-dates";
import {
  RANKING_VISIT_SELECT,
  computeUserRankingMetrics,
  isExcludedRankingUser,
} from "@/lib/ranking-metrics";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  const authRes = await verifyApiAuth();
  if (authRes.error) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }

  const type = request.nextUrl.searchParams.get("type") || "closers";
  const period = request.nextUrl.searchParams.get("period") || "quarter";
  const startParam = request.nextUrl.searchParams.get("startDate");
  const endParam = request.nextUrl.searchParams.get("endDate");

  const range = getRankingDateRange(period, startParam, endParam);

  // Clasificación de tabs:
  // - "setters": SETTER_JR (Junior Setters)
  // - "closers" | "trainers": CLOSER
  // - "trainees": SETTER, TRAINEE
  let roleCondition: { in: string[] };
  if (type === "setters") {
    roleCondition = { in: ["SETTER_JR"] };
  } else if (type === "trainees") {
    roleCondition = { in: ["SETTER", "TRAINEE"] };
  } else {
    roleCondition = { in: ["CLOSER"] };
  }

  const historyDateFilter =
    range.rangeStart || range.rangeEnd
      ? {
          OR: [
            {
              visitedAt: {
                ...(range.rangeStart ? { gte: range.rangeStart } : {}),
                ...(range.rangeEnd ? { lte: range.rangeEnd } : {}),
              },
            },
            {
              createdAt: {
                ...(range.rangeStart ? { gte: range.rangeStart } : {}),
                ...(range.rangeEnd ? { lte: range.rangeEnd } : {}),
              },
            },
          ],
        }
      : {};

  const rawUsers = await prisma.user.findMany({
    where: {
      role: roleCondition,
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      role: true,
      phone: true,
      userBadges: {
        include: { badge: { select: { id: true, name: true, icon: true } } },
      },
      parcelHistory: {
        where: historyDateFilter,
        select: {
          id: true,
          parcelId: true,
          visitedAt: true,
          createdAt: true,
          status: true,
        },
      },
      visitsAsSetter: {
        where: { stage: { not: "CANCELLED" } },
        select: RANKING_VISIT_SELECT,
      },
      visitsAsCloser: {
        where: { stage: "CLOSED" },
        select: RANKING_VISIT_SELECT,
      },
      commissions: {
        where: {
          visit: { stage: "CLOSED" },
        },
        select: {
          visitId: true,
          visit: {
            select: RANKING_VISIT_SELECT,
          },
        },
      },
    },
  });

  const data = rawUsers
    .filter((user) => !isExcludedRankingUser(user.name))
    .map((user) => {
      const metrics = computeUserRankingMetrics(user, range);

      return {
        id: user.id,
        name: user.name,
        role: user.role,
        phone: user.phone,
        badgeCount: user.userBadges.length,
        badges: user.userBadges.map((ub) => ({
          icon: ub.badge.icon,
          name: ub.badge.name,
        })),
        ...metrics,
      };
    });

  if (type === "setters") {
    // Para Setters: Citas Agendadas, luego Leads, luego Puertas
    data.sort(
      (a, b) =>
        b.appointmentsScheduled - a.appointmentsScheduled ||
        b.leadsCreated - a.leadsCreated ||
        b.doors - a.doors
    );
  } else if (type === "trainees") {
    // Para Trainees: Proyectos Cerrados, luego Citas, luego Leads, luego Puertas
    data.sort(
      (a, b) =>
        b.projectsClosed - a.projectsClosed ||
        b.appointmentsScheduled - a.appointmentsScheduled ||
        b.leadsCreated - a.leadsCreated ||
        b.doors - a.doors
    );
  } else {
    // Para Closers: Proyectos Cerrados, luego Puertas, luego Leads
    data.sort(
      (a, b) =>
        b.projectsClosed - a.projectsClosed ||
        b.doors - a.doors ||
        b.leadsCreated - a.leadsCreated
    );
  }

  return NextResponse.json(data, {
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      Pragma: "no-cache",
      Expires: "0",
    },
  });
}
