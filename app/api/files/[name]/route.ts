import { readFile } from "fs/promises";
import { existsSync } from "fs";
import { NextResponse } from "next/server";
import path from "path";
import { verifyApiAuth } from "@/lib/auth-utils";

export const dynamic = "force-dynamic";

function resolveCandidateFilePath(rawName: string): string | null {
  const decoded = (() => {
    try {
      return decodeURIComponent(rawName);
    } catch {
      return rawName;
    }
  })();
  const safeName = path.basename(decoded);
  if (!safeName || safeName === "." || safeName === "..") return null;

  const candidateDirs = Array.from(
    new Set(
      [
        process.env.UPLOAD_DIR,
        "/app/uploads",
        "./uploads",
        path.join(process.cwd(), "uploads"),
        "/app/data/uploads",
      ].filter((d): d is string => Boolean(d && d.trim()))
    )
  );

  for (const dir of candidateDirs) {
    const fullPath = path.join(dir, safeName);
    if (existsSync(fullPath)) {
      return fullPath;
    }
  }
  return null;
}

export async function GET(
  request: Request,
  { params }: { params: { name: string } }
) {
  const authRes = await verifyApiAuth();
  if (authRes.error) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }
  const { name } = await params;
  const filePath = resolveCandidateFilePath(name);

  if (!filePath) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const file = await readFile(filePath);
  const safeName = path.basename(filePath);
  const ext = path.extname(safeName).toLowerCase();

  const contentType: Record<string, string> = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".svg": "image/svg+xml",
    ".heic": "image/heic",
    ".heif": "image/heif",
    ".pdf": "application/pdf",
    ".txt": "text/plain; charset=utf-8",
    ".csv": "text/csv; charset=utf-8",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xls": "application/vnd.ms-excel",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };

  return new NextResponse(file, {
    headers: {
      "Content-Type": contentType[ext] || "application/octet-stream",
      "Content-Disposition": `inline; filename="${encodeURIComponent(safeName)}"`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
