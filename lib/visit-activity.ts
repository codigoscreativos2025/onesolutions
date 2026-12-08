import { prisma } from "./prisma";

/**
 * Updates Visit.updatedAt so that any modification on child records
 * (ProjectDetails, Bill, VisitNote, VisitProject, commissions, contracts)
 * surfaces the visit at the top of its active Kanban column.
 */
export async function touchVisit(visitId: number): Promise<void> {
  if (!visitId || isNaN(visitId)) return;
  await prisma.visit
    .update({
      where: { id: visitId },
      data: { updatedAt: new Date() },
    })
    .catch((err) => {
      console.error("touchVisit failed:", visitId, err);
    });
}

export interface VisitActivityTimestamps {
  createdAt: Date | string;
  updatedAt?: Date | string | null;
  projectDetails?: { updatedAt?: Date | string | null } | null;
  notes?: { createdAt?: Date | string | null }[] | null;
}

/**
 * Computes the most recent activity timestamp for a visit across:
 * Visit.updatedAt, ProjectDetails.updatedAt, latest VisitNote.createdAt, and Visit.createdAt.
 */
export function computeVisitLastActivityAt(v: VisitActivityTimestamps): Date {
  const candidates: (Date | string | null | undefined)[] = [
    v.createdAt,
    v.updatedAt,
    v.projectDetails?.updatedAt,
    v.notes?.[0]?.createdAt,
  ];

  let latestMs = new Date(v.createdAt).getTime();
  for (const c of candidates) {
    if (!c) continue;
    const ms = new Date(c).getTime();
    if (!isNaN(ms) && ms > latestMs) {
      latestMs = ms;
    }
  }
  return new Date(latestMs);
}
