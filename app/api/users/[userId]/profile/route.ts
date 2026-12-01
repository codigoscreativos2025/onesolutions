import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/auth';
import { encrypt, decrypt } from '@/lib/encryption';
import { ALL_TIME_RANGE, RANKING_VISIT_SELECT, computeUserRankingMetrics } from '@/lib/ranking-metrics';
export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: { userId: string } }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const userId = parseInt(params.userId);

    if (isNaN(userId)) {
      return NextResponse.json({ error: 'Invalid user ID' }, { status: 400 });
    }

    const isOwnProfile = session.user.id === String(userId);
    const isAdmin = session.user.role === 'ADMIN';

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        phone: true,
        avatarUrl: true,
        closer: {
          select: { id: true, name: true },
        },
        setters: {
          select: { id: true, name: true },
        },
        userBadges: {
          include: {
            badge: {
              select: {
                id: true,
                name: true,
                icon: true,
                color: true,
              },
            },
          },
        },
        ...(isOwnProfile || isAdmin ? {
              profile: {
            select: {
              address: true,
              ssn: true,
              dateOfBirth: true,
              bankName: true,
              routingNumber: true,
              zelle: true,
              accountNumber: true,
              profilePhoto: true,
              representativeName: true,
              companyName: true,
              itinNumber: true,
            },
          },
        } : {}),
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const [stats, userMetricData] = await Promise.all([
      prisma.visit.aggregate({
        where: {
          OR: [
            { setterId: userId },
            { closerId: userId },
          ],
        },
        _count: {
          id: true,
        },
      }),
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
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
            where: { stage: { not: 'CANCELLED' } },
            select: RANKING_VISIT_SELECT,
          },
          visitsAsCloser: {
            where: { stage: 'CLOSED' },
            select: RANKING_VISIT_SELECT,
          },
          commissions: {
            where: { visit: { stage: 'CLOSED' } },
            select: {
              visitId: true,
              visit: { select: RANKING_VISIT_SELECT },
            },
          },
        },
      }),
    ]);

    const computedMetrics = userMetricData
      ? computeUserRankingMetrics(userMetricData, ALL_TIME_RANGE)
      : { doors: 0, leadsCreated: 0, appointmentsScheduled: 0, projectsClosed: 0 };

    const doorsKnocked = computedMetrics.doors;
    const leadsGenerated = computedMetrics.leadsCreated;
    const appointmentsScheduled = computedMetrics.appointmentsScheduled;
    const projectsClosed = computedMetrics.projectsClosed;

    const visitsByMonth = await prisma.$queryRaw<Array<{ month: string; count: bigint }>>`
      SELECT 
        strftime('%Y-%m', createdAt) as month,
        COUNT(*) as count
      FROM Visit
      WHERE setterId = ${userId} OR closerId = ${userId}
      GROUP BY month
      ORDER BY count DESC
      LIMIT 1
    `;

    const bestMonth = visitsByMonth[0] 
      ? { month: visitsByMonth[0].month, count: Number(visitsByMonth[0].count) }
      : null;

    const allBadges = await prisma.badge.findMany();

    const availableBadges = allBadges.map((badge) => {
      let doorsCount = badge.doorsThreshold && badge.doorsThreshold > 0 ? Math.floor(doorsKnocked / badge.doorsThreshold) : Infinity;
      let prospectsCount = badge.prospectsThreshold && badge.prospectsThreshold > 0 ? Math.floor(leadsGenerated / badge.prospectsThreshold) : Infinity;
      let projectsCount = badge.projectsThreshold && badge.projectsThreshold > 0 ? Math.floor(projectsClosed / badge.projectsThreshold) : Infinity;
      
      let counts = [doorsCount, prospectsCount, projectsCount].filter(c => c !== Infinity);
      let count = counts.length > 0 ? Math.min(...counts) : 0;

      return {
        id: badge.id,
        name: badge.name,
        icon: badge.icon,
        color: badge.color,
        description: badge.description,
        count: count
      };
    });

    const result: Record<string, unknown> = {
      ...user,
      stats: {
        totalVisits: stats._count.id,
        doorsKnocked,
        leadsGenerated,
        appointmentsScheduled,
        projectsClosed,
      },
      bestMonth,
      availableBadges,
    };

    if (result.profile && (isOwnProfile || isAdmin)) {
      const profile = result.profile as Record<string, unknown>;
      if (profile.ssn && typeof profile.ssn === 'string') {
        profile.ssn = decrypt(profile.ssn);
      }
      if (profile.routingNumber && typeof profile.routingNumber === 'string') {
        profile.routingNumber = decrypt(profile.routingNumber);
      }
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching user profile:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { userId: string } }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const userId = parseInt(params.userId);

    if (isNaN(userId)) {
      return NextResponse.json({ error: 'Invalid user ID' }, { status: 400 });
    }

    const isOwnProfile = session.user.id === String(userId);
    const isAdmin = session.user.role === 'ADMIN';

    if (!isOwnProfile && !isAdmin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const body = await request.json();
    const { phone, address, dateOfBirth, bankName, zelle, accountNumber, ssn, routingNumber, representativeName, companyName, itinNumber } = body;

    if (phone !== undefined) {
      await prisma.user.update({
        where: { id: userId },
        data: { phone },
      });
    }

    const profileData: Record<string, unknown> = {};
    if (address !== undefined) profileData.address = address;
    if (dateOfBirth !== undefined) profileData.dateOfBirth = dateOfBirth ? new Date(dateOfBirth + "T12:00:00") : null;
    if (bankName !== undefined) profileData.bankName = bankName;
    if (zelle !== undefined) profileData.zelle = zelle;
    if (accountNumber !== undefined) profileData.accountNumber = accountNumber;
    if (representativeName !== undefined) profileData.representativeName = representativeName;
    if (companyName !== undefined) profileData.companyName = companyName;
    if (itinNumber !== undefined) profileData.itinNumber = itinNumber;
    if (ssn !== undefined) profileData.ssn = ssn ? encrypt(ssn) : null;
    if (routingNumber !== undefined) profileData.routingNumber = routingNumber ? encrypt(routingNumber) : null;

    if (Object.keys(profileData).length > 0) {
      await prisma.userProfile.upsert({
        where: { userId },
        create: { userId, ...profileData },
        update: profileData,
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating user profile:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
