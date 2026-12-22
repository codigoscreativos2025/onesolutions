import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/auth';
import { computeVisitLastActivityAt } from '@/lib/visit-activity';
export const dynamic = 'force-dynamic';

import { COMMON_FIELDS, OPTIONAL_FIELDS, FILE_FIELD_KEYS } from '@/lib/project-constants';

function computeProgress(
  projectDetails: Record<string, unknown> | null,
  fieldMetasByType: Record<number, { fieldName: string; isRequired?: boolean }[]>,
  projectTypeIds: number[],
  stage?: string
): number {
  if (!projectDetails) return 0;
  const isValid = (val: unknown) => {
    if (val === undefined || val === null) return false;
    if (typeof val === 'string' && val.trim() === "") return false;
    return true;
  };

  const requiredCommonFields = COMMON_FIELDS.filter((f) => !OPTIONAL_FIELDS.includes(f));
  let totalFields = requiredCommonFields.length;
  let completedFields = requiredCommonFields.filter((f) => isValid(projectDetails[f])).length;

  const billFields = ['_billClientName', '_billClientEmail', '_billPhone'];
  for (const field of billFields) {
    totalFields++;
    if (isValid(projectDetails[field])) {
      completedFields++;
    }
  }



  for (const ptId of projectTypeIds) {
    const metas = fieldMetasByType[ptId] || [];
    for (const meta of metas) {
      if (COMMON_FIELDS.includes(meta.fieldName) || FILE_FIELD_KEYS.has(meta.fieldName)) continue;
      
    if (meta.isRequired !== false) {
      totalFields++;
      if (isValid(projectDetails[meta.fieldName])) completedFields++;
    }
    }
  }

  if (stage === "PROJECT" || stage === "CLOSED") {
    totalFields += 2;
    if (isValid(projectDetails["idDocumentUrl"])) completedFields++;
    if (isValid(projectDetails["electricBillUrl"])) completedFields++;
  }

  return totalFields > 0 ? Math.round((completedFields / totalFields) * 100) : 0;
}

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const currentUserId = parseInt(session.user.id);
  const role = session.user.role;

  try {
    let whereClause: Record<string, unknown> = {};

    if (role === 'SETTER') {
      whereClause.setterId = currentUserId;
    } else if (role === 'SETTER_JR') {
      whereClause.setterId = currentUserId;
    } else if (role === 'CLOSER') {
      const setterIds = await prisma.user.findMany({
        where: { closerId: currentUserId },
        select: { id: true },
      });
      const ids = setterIds.map((s) => s.id);
      whereClause.OR = [
        { closerId: currentUserId },
        { setterId: currentUserId },
        {
          AND: [
            { setterId: { in: ids } },
            { projects: { some: { projectType: { name: { contains: "panel solar" } } } } }
          ]
        }
      ];
    } else if (role === 'PARTNER') {
      whereClause = {
        OR: [
          { parcel: { partnerId: currentUserId } },
          { projects: { some: { partnerId: currentUserId } } },
        ],
        stage: { in: ['PROJECT', 'CLOSED'] },
      };
    }

    const visits = await prisma.visit.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      include: {
        parcel: {
          select: {
            id: true,
            address: true,
            ownerName: true,
            parcelTags: true,
          },
        },
        setter: {
          select: { id: true, name: true },
        },
        closer: {
          select: { id: true, name: true },
        },
        projects: {
          include: {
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
            user: { select: { id: true, name: true } },
          },
        },
        projectDetails: true,
        notes: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { createdAt: true },
        },
        bill: {
          select: { clientName: true, clientEmail: true, phone: true, imageUrl: true, additionalFileUrl: true }
        }
      },
    });

    const allProjectTypeIds = new Set<number>();
    for (const v of visits) {
      for (const p of v.projects) {
        allProjectTypeIds.add(p.projectType.id);
      }
    }

    const commonsId = (await prisma.projectType.findFirst({
      where: { name: "Campos Comunes" },
      select: { id: true },
    }))?.id;

    if (commonsId) allProjectTypeIds.add(commonsId);

    const fieldMetasByType: Record<number, { fieldName: string; isRequired?: boolean }[]> = {};
    for (const ptId of Array.from(allProjectTypeIds)) {
      const fields = await prisma.projectTypeField.findMany({
        where: { projectTypeId: ptId },
        select: { fieldName: true, isRequired: true },
      });
      fieldMetasByType[ptId] = fields;
    }

    const commonsFieldNames = commonsId
      ? (fieldMetasByType[commonsId] || []).map((f) => f.fieldName)
      : [];

    const enriched = visits.map((v) => {
      const lastActivityAt = computeVisitLastActivityAt(v);
      // Para CLOSED: fecha oficial del cierre (closingDate > completedAt > createdAt)
      // Para etapas activas (Leads, Potential Leads, In Project, Cancelled): última actualización real
      const effectiveDate = v.stage === "CLOSED"
        ? (v.projectDetails?.closingDate || v.completedAt || v.createdAt)
        : lastActivityAt;

      return {
        id: v.id,
        stage: v.stage,
        createdAt: v.createdAt,
        updatedAt: v.updatedAt,
        completedAt: v.completedAt,
        lastActivityAt: lastActivityAt,
        effectiveDate: effectiveDate,
        contractFields: v.contractFields,
        parcel: v.parcel,
        setter: v.setter,
        closer: v.closer,
        projects: v.projects,
        commissions: v.commissions,
        bill: v.bill ? { clientName: v.bill.clientName } : null,
        projectDetails: v.projectDetails,
        progress: computeProgress(
          { 
            ...(v.projectDetails as Record<string, unknown> || {}), 
            _billClientName: v.bill?.clientName, 
            _billClientEmail: v.bill?.clientEmail, 
            _billPhone: v.bill?.phone,
            electricBillUrl: (v.projectDetails as Record<string, unknown>)?.electricBillUrl || v.bill?.imageUrl,
            idDocumentUrl: (v.projectDetails as Record<string, unknown>)?.idDocumentUrl || v.bill?.additionalFileUrl,
          },
          fieldMetasByType,
          [...v.projects.map((p) => p.projectType.id), ...(commonsId ? [commonsId] : [])],
          v.stage
        ),
      };
    });

    const grouped: Record<string, typeof enriched> = {
      IN_PROGRESS: [],
      PROPOSAL_ACCEPTED: [],
      PROJECT: [],
      CLOSED: [],
      CANCELLED: [],
    };

    for (const v of enriched) {
      if (v.stage in grouped) {
        grouped[v.stage].push(v);
      }
    }

    // Ordenar todas las columnas:
    // - CLOSED por fecha de cierre desc (desempate por última actividad desc)
    // - IN_PROGRESS, PROPOSAL_ACCEPTED, PROJECT, CANCELLED por última actividad desc
    grouped.CLOSED.sort((a, b) => {
      const aClose = new Date(a.effectiveDate ?? a.createdAt).getTime();
      const bClose = new Date(b.effectiveDate ?? b.createdAt).getTime();
      if (bClose !== aClose) return bClose - aClose;
      const aAct = new Date(a.lastActivityAt ?? a.createdAt).getTime();
      const bAct = new Date(b.lastActivityAt ?? b.createdAt).getTime();
      return bAct - aAct;
    });

    for (const stage of ["IN_PROGRESS", "PROPOSAL_ACCEPTED", "PROJECT", "CANCELLED"]) {
      grouped[stage].sort((a, b) => {
        const aAct = new Date(a.lastActivityAt ?? a.createdAt).getTime();
        const bAct = new Date(b.lastActivityAt ?? b.createdAt).getTime();
        return bAct - aAct;
      });
    }

    return NextResponse.json(grouped, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (error) {
    console.error('Error fetching kanban data:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
