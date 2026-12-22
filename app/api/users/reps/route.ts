import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { isExcludedRankingUser } from "@/lib/ranking-metrics";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role === "PARTNER") {
    return NextResponse.json([]);
  }

  try {
    const users = await prisma.user.findMany({
      where: {
        isActive: true,
        role: { in: ["CLOSER", "SETTER", "SETTER_JR", "TRAINEE", "ADMIN"] },
      },
      select: { id: true, name: true, role: true },
      orderBy: { name: "asc" },
    });

    return NextResponse.json(
      users.filter((u) => !isExcludedRankingUser(u.name)),
    );
  } catch (error) {
    console.error("Error fetching reps:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
