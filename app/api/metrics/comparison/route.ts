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

  const currentUserId = parseInt(session.user.id);

  try {
    const users = await prisma.user.findMany({
      where: {
        role: { in: ["SETTER", "SETTER_JR", "TRAINEE", "CLOSER"] },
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
      },
    });

    const computed = users
      .filter((u) => u.id === currentUserId || !isExcludedRankingUser(u.name))
      .map((u) => ({
        id: u.id,
        name: u.name,
        role: u.role,
        metrics: computeUserRankingMetrics(u, ALL_TIME_RANGE),
      }));

    const me = computed.find((u) => u.id === currentUserId);
    const myStats = {
      doorsKnocked: me?.metrics.doors ?? 0,
      leadsGenerated: me?.metrics.leadsCreated ?? 0,
      projectsClosed: me?.metrics.projectsClosed ?? 0,
    };

    const setterLike = computed
      .filter(
        (u) =>
          !isExcludedRankingUser(u.name) &&
          (u.role === "SETTER" || u.role === "SETTER_JR" || u.role === "TRAINEE")
      )
      .map((u) => ({
        id: u.id,
        name: u.name,
        doorsKnocked: u.metrics.doors,
        leadsGenerated: u.metrics.leadsCreated,
        projectsClosed: u.metrics.projectsClosed,
      }));

    const doorsRanking = [...setterLike].sort(
      (a, b) => b.doorsKnocked - a.doorsKnocked
    );
    const leadsRanking = [...setterLike].sort(
      (a, b) => b.leadsGenerated - a.leadsGenerated
    );

    const projectsRanking = computed
      .filter(
        (u) =>
          !isExcludedRankingUser(u.name) &&
          (u.role === "CLOSER" || u.role === "SETTER" || u.role === "TRAINEE")
      )
      .map((u) => ({
        id: u.id,
        name: u.name,
        doorsKnocked: u.metrics.doors,
        leadsGenerated: u.metrics.leadsCreated,
        projectsClosed: u.metrics.projectsClosed,
      }))
      .sort((a, b) => b.projectsClosed - a.projectsClosed);

    return NextResponse.json({
      myStats,
      rankings: {
        doorsKnocked: doorsRanking,
        leadsGenerated: leadsRanking,
        projectsClosed: projectsRanking,
      },
    });
  } catch (error) {
    console.error("Error fetching comparison data:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
