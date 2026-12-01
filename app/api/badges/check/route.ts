import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import {
  ALL_TIME_RANGE,
  RANKING_VISIT_SELECT,
  computeUserRankingMetrics,
} from "@/lib/ranking-metrics";

async function checkAndAwardBadges() {
  const badges = await prisma.badge.findMany();

  const doorsBadges = badges
    .filter((b) => b.doorsThreshold !== null)
    .sort((a, b) => b.doorsThreshold! - a.doorsThreshold!);
  const prospectsBadges = badges
    .filter((b) => b.prospectsThreshold !== null)
    .sort((a, b) => b.prospectsThreshold! - a.prospectsThreshold!);
  const projectsBadges = badges
    .filter((b) => b.projectsThreshold !== null)
    .sort((a, b) => b.projectsThreshold! - a.projectsThreshold!);

  const users = await prisma.user.findMany({
    where: {
      role: { in: ["SETTER", "SETTER_JR", "TRAINEE", "CLOSER"] },
      isActive: true,
    },
    select: {
      id: true,
      role: true,
      userBadges: true,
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

  async function updateCategoryBadges(
    userId: number,
    currentBadges: { badgeId: number }[],
    categoryBadges: { id: number }[],
    highestBadge: { id: number; icon: string | null; name: string } | undefined,
    showNotification: boolean
  ) {
    if (!highestBadge) return;

    const hasHighest = currentBadges.some((ub) => ub.badgeId === highestBadge.id);

    if (!hasHighest) {
      await prisma.userBadge.upsert({
        where: {
          userId_badgeId: { userId, badgeId: highestBadge.id },
        },
        create: { userId, badgeId: highestBadge.id },
        update: {},
      });

      if (showNotification) {
        await prisma.notification.create({
          data: {
            userId,
            title: "¡Nueva medalla obtenida!",
            body: `Felicidades, has obtenido la medalla ${highestBadge.icon} ${highestBadge.name}`,
            link: "/ranking",
          },
        });
      }
    }

    const lowerBadgeIds = categoryBadges
      .filter((b) => b.id !== highestBadge.id)
      .map((b) => b.id);

    if (lowerBadgeIds.length > 0) {
      await prisma.userBadge.deleteMany({
        where: {
          userId,
          badgeId: { in: lowerBadgeIds },
        },
      });
    }
  }

  for (const user of users) {
    const metrics = computeUserRankingMetrics(user, ALL_TIME_RANGE);

    const highestDoorsBadge = doorsBadges.find(
      (b) => metrics.doors >= b.doorsThreshold!
    );
    const highestProspectsBadge = prospectsBadges.find(
      (b) => metrics.leadsCreated >= b.prospectsThreshold!
    );

    const showNotif = user.role !== "SETTER";

    await updateCategoryBadges(
      user.id,
      user.userBadges,
      doorsBadges,
      highestDoorsBadge,
      showNotif
    );
    await updateCategoryBadges(
      user.id,
      user.userBadges,
      prospectsBadges,
      highestProspectsBadge,
      showNotif
    );

    if (
      user.role === "CLOSER" ||
      user.role === "TRAINEE" ||
      user.role === "SETTER"
    ) {
      const highestProjectsBadge = projectsBadges.find(
        (b) => metrics.projectsClosed >= b.projectsThreshold!
      );
      await updateCategoryBadges(
        user.id,
        user.userBadges,
        projectsBadges,
        highestProjectsBadge,
        true
      );
    }
  }
}

export async function GET() {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await checkAndAwardBadges();
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Error checking badges" },
      { status: 500 }
    );
  }
}

export async function POST() {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await checkAndAwardBadges();
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Error checking badges" },
      { status: 500 }
    );
  }
}
