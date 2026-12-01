import { verifyApiAuth } from "@/lib/auth-utils";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
import { emailTemplates } from "@/lib/email-templates";
import { NextResponse } from "next/server";

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const authRes = await verifyApiAuth();
  if (authRes.error) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const session = authRes.session!;

  const body = await request.json();
  const { notes, billImageUrl, billFileName, action, clientName, clientEmail, clientPhone, projectTypeIds, commissions } = body;

  if (!action || action !== "start-project") {
    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden: only admins can close projects" }, { status: 403 });
    }
  }

  const { id } = await params;

  try {
    const userId = parseInt(session.user.id);

    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const existingVisit = await prisma.visit.findUnique({
      where: { id: parseInt(id) },
      include: {
        slot: true,
        chatRooms: true,
        setter: { select: { id: true, role: true } },
        projectDetails: { select: { closingDate: true } },
        parcel: { select: { visitHistory: { include: { setter: { select: { name: true } } } } } },
      },
    });

    if (!existingVisit) {
      return NextResponse.json({ error: "Visit not found" }, { status: 404 });
    }

    const role = session.user.role;
    if (role !== 'ADMIN') {
      const isOwner = existingVisit.setterId === userId || existingVisit.closerId === userId || existingVisit.parcel?.visitHistory?.some((h: any) => h.setter?.name === session.user.name);
      if (!isOwner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    let newStage = "CLOSED";
    if (action === "start-project") {
      newStage = "PROJECT";
    }

    const resolvedCompletedAt =
      newStage === "CLOSED"
        ? (existingVisit.projectDetails?.closingDate ||
            (existingVisit.stage === "CLOSED" && existingVisit.completedAt
              ? existingVisit.completedAt
              : new Date()))
        : undefined;

    const visit = await prisma.visit.update({
      where: { id: parseInt(id) },
      data: {
        stage: newStage,
        outcome: newStage === "CLOSED" ? "CLOSED" : undefined,
        notes,
        ...(resolvedCompletedAt ? { completedAt: resolvedCompletedAt } : {}),
        ...(!existingVisit.leadGeneratedAt ? { leadGeneratedAt: new Date() } : {}),
      },
      include: {
        setter: { select: { id: true, email: true, name: true, role: true } },
        closer: { select: { id: true, name: true } },
        parcel: { select: { address: true } },
        slot: true,
      },
    });

    const existingBill = await prisma.bill.findUnique({
      where: { visitId: visit.id },
    });

    const billData = {
      ...(clientName && { clientName }),
      ...(clientEmail && { clientEmail }),
      ...(clientPhone && { phone: clientPhone }),
      ...(billImageUrl && { imageUrl: billImageUrl, additionalFileUrl: billImageUrl, additionalFileName: billFileName || "Archivo adjunto" }),
    };

    if (Object.keys(billData).length > 0) {
      if (existingBill) {
        await prisma.bill.update({
          where: { visitId: visit.id },
          data: billData,
        });
      } else if (clientName || clientPhone || billImageUrl) {
        await prisma.bill.create({
          data: {
            visitId: visit.id,
            phone: clientPhone || "",
            clientName: clientName || billFileName || "Sin nombre",
            clientEmail: clientEmail || "",
            ...(billImageUrl ? { imageUrl: billImageUrl, additionalFileUrl: billImageUrl, additionalFileName: billFileName || "Archivo adjunto" } : {}),
            notes: notes || "",
          },
        });
      }
    }

    if (clientName) {
      if (visit.parcelId) {
        await prisma.parcel.update({
          where: { id: visit.parcelId },
          data: { ownerName: clientName },
        }).catch(() => {});
      }
      await prisma.projectDetails.upsert({
        where: { visitId: visit.id },
        update: { clientName },
        create: { visitId: visit.id, clientName },
      }).catch(() => {});
    }

    if (projectTypeIds && Array.isArray(projectTypeIds) && projectTypeIds.length > 0) {
      await prisma.visitProject.deleteMany({
        where: { visitId: visit.id },
      });

      await prisma.visitProject.createMany({
        data: projectTypeIds.map((projectTypeId: number) => ({
          visitId: visit.id,
          projectTypeId,
        })),
      });
    }

    if (newStage === "CLOSED") {
      await prisma.parcel.update({
        where: { id: visit.parcelId },
        data: { status: "CUSTOMER" },
      });

      const existingChat = await prisma.chatRoom.findFirst({
        where: { visitId: visit.id, type: "GENERAL" },
      });

      if (!existingChat) {
        await prisma.chatRoom.create({
          data: {
            visitId: visit.id,
          },
        });

        await prisma.visit.update({
          where: { id: visit.id },
          data: {
            chatCreatedAt: new Date(),
            chatCreatedBy: userId,
          },
        });
      }

      const admins = await prisma.user.findMany({ where: { role: "ADMIN" }, select: { email: true, name: true, id: true } });
      for (const admin of admins) {
        try {
          await sendEmail({
            to: admin.email,
            subject: "Proyecto Cerrado - One Solutions",
            html: emailTemplates.projectClosed(admin.name, visit.parcel.address, "Proyecto Cerrado"),
          });
        } catch (e) { console.error("Error email admin", e); }
        
        await prisma.notification.create({
          data: {
            userId: admin.id,
            title: "Proyecto Cerrado",
            body: `Se ha cerrado un proyecto en ${visit.parcel.address}.`,
            link: `/lead/${visit.id}`,
          },
        });
      }

      if (visit.setter && visit.setter.id) {
        if (visit.setter.email) {
          try {
            await sendEmail({
              to: visit.setter.email,
              subject: "Proyecto Cerrado - One Solutions",
              html: emailTemplates.projectProgress(visit.setter.name, visit.parcel.address, "Proyecto Cerrado"),
            });
          } catch (e) { console.error("Error email setter", e); }
        }
        await prisma.notification.create({
          data: {
            userId: visit.setter.id,
            title: "Proyecto Cerrado",
            body: `Tu proyecto en ${visit.parcel.address} ha sido cerrado.`,
            link: `/lead/${visit.id}`,
          },
        });
      }
      
      // Notify the closer
      if (visit.closer && visit.closer.id) {
        let hasSolar = false;
        if (projectTypeIds && Array.isArray(projectTypeIds) && projectTypeIds.length > 0) {
          const types = await prisma.projectType.findMany({ where: { id: { in: projectTypeIds } } });
          hasSolar = types.some((t: any) => t.name.toLowerCase().includes("solar"));
        }
        
        const closerUser = await prisma.user.findUnique({ where: { id: visit.closer.id } });
        if (closerUser?.email) {
          try {
            await sendEmail({
              to: closerUser.email,
              subject: hasSolar ? "Proyecto Solar Transferido - One Solutions" : "Proyecto Cerrado - One Solutions",
              html: emailTemplates.projectProgress(closerUser.name, visit.parcel.address, hasSolar ? "Proyecto Solar Transferido" : "Proyecto Cerrado"),
            });
          } catch (e) { console.error("Error email closer", e); }
        }
        await prisma.notification.create({
          data: {
            userId: visit.closer.id,
            title: hasSolar ? "Proyecto Solar Transferido" : "Proyecto Cerrado",
            body: hasSolar 
              ? `Se te ha transferido un proyecto cerrado con paneles solares en ${visit.parcel.address}.`
              : `Tu proyecto en ${visit.parcel.address} ha sido cerrado.`,
            link: `/lead/${visit.id}`,
          },
        });
      }
      // Gamification broadcast
      let roleName = "Usuario";
      if (session.user.role === "SETTER") roleName = "Trainee";
      else if (session.user.role === "SETTER_JR") roleName = "Setter";
      else if (session.user.role === "CLOSER") roleName = "Closer";
      else if (session.user.role === "ADMIN") roleName = "Admin";
      
      const { broadcastGamificationEvent } = await import("@/lib/gamification");
      await broadcastGamificationEvent(
        "🏆 Proyecto Cerrado",
        `¡Boom! El ${roleName} ${session.user.name || "Usuario"} acaba de cerrar un proyecto en ${visit.parcel.address}.`,
        `/lead/${visit.id}`,
        parseInt(session.user.id)
      );
    }

    if (commissions && Array.isArray(commissions) && commissions.length > 0) {
      await prisma.closerCommission.deleteMany({
        where: { visitId: visit.id },
      });

      const validCommissions = commissions.filter(
        (c: { userId: number; percentage: number }) =>
          c.userId && c.percentage !== undefined && c.percentage > 0
      );

      if (validCommissions.length > 0) {
        await prisma.closerCommission.createMany({
          data: validCommissions.map((c: { userId: number; percentage: number }) => ({
            visitId: visit.id,
            userId: c.userId,
            percentage: c.percentage,
            role: "TRAINEE",
          })),
        });
      }

      const traineeTotal = validCommissions.reduce(
        (sum: number, c: { percentage: number }) => sum + c.percentage,
        0
      );
      const closerPct = Math.max(0, 100 - traineeTotal);
      // Atribuir la comisión al closer real de la visita (o trainee si aplica), NO al admin que aprueba el cierre
      const closerUserId =
        existingVisit.closerId ??
        (existingVisit.setter?.role === "SETTER" || existingVisit.setter?.role === "TRAINEE"
          ? existingVisit.setterId
          : userId);
      if (closerPct > 0) {
        await prisma.closerCommission.create({
          data: {
            visitId: visit.id,
            userId: closerUserId,
            percentage: closerPct,
            role: "CLOSER",
          },
        });
      }
    }

    if (existingVisit.slot && newStage !== "PROJECT") {
      await prisma.closerSlot.update({
        where: { id: existingVisit.slot.id },
        data: {
          isBooked: false,
          visitId: null,
        },
      });
    }

    return NextResponse.json(visit);
  } catch (error) {
    console.error("Error closing visit:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
