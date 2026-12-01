import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import {
  ALL_TIME_RANGE,
  RANKING_VISIT_SELECT,
  computeUserRankingMetrics,
  isExcludedRankingUser,
} from "@/lib/ranking-metrics";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const users = await prisma.user.findMany({
      where: {
        role: {
          in: ["SETTER", "SETTER_JR", "TRAINEE", "CLOSER"],
        },
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        role: true,
        parcelHistory: {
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
          where: { visit: { stage: "CLOSED" } },
          select: {
            visitId: true,
            visit: { select: RANKING_VISIT_SELECT },
          },
        },
        userBadges: {
          include: {
            badge: {
              select: {
                id: true,
                name: true,
                icon: true,
              },
            },
          },
        },
      },
    });

    const ranking = users
      .filter((user) => !isExcludedRankingUser(user.name))
      .map((user) => {
        const metrics = computeUserRankingMetrics(user, ALL_TIME_RANGE);
        const doorsKnocked = metrics.doors;
        const leadsGenerated = metrics.leadsCreated;
        const projectsClosed = metrics.projectsClosed;

        const score = doorsKnocked * 1 + leadsGenerated * 3 + projectsClosed * 5;

        return {
          id: user.id,
          name: user.name,
          role: user.role,
          doorsKnocked,
          leadsGenerated,
          projectsClosed,
          score,
          badges: user.userBadges.map((ub) => ub.badge),
        };
      });

    ranking.sort((a, b) => b.score - a.score);

    return NextResponse.json(ranking);
  } catch (error) {
    console.error("Error fetching mini ranking:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
