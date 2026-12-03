import { NextResponse } from "next/server";
import { db } from "@/db";
import { studyMaterials } from "@/db/schema";
import { eq } from "drizzle-orm";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { unlink } from "node:fs/promises";
import { deleteS3Object, presignS3Object } from "@/lib/s3-storage";
import { authorizeRoom, isRoomIdentity } from "@/lib/room-auth";
export const runtime = "nodejs";
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [material] = await db.select().from(studyMaterials).where(eq(studyMaterials.id, id)).limit(1);
  if (!material) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const identity = authorizeRoom(request, material.roomId);
  if (!isRoomIdentity(identity)) return identity;
  if (material.storageKey.startsWith("demo/")) return NextResponse.redirect(new URL("/api/demo-material", request.url));
  if (material.storageKey.startsWith("s3/")) {
    try {
      const signed = presignS3Object("GET", material.storageKey.slice(3), { fileName: material.fileName, expiresSeconds: 300 });
      return NextResponse.redirect(signed.url, { status: 307, headers: { "Cache-Control": "private, no-store" } });
    } catch { return NextResponse.json({ error: "Object storage is unavailable" }, { status: 503 }); }
  }
  const safeName = path.basename(material.storageKey);
  const filePath = path.join(process.cwd(), ".data", "uploads", material.roomId, safeName);
  let file: Buffer;
  try { file = await readFile(filePath); } catch { return NextResponse.json({ error: "File is unavailable" }, { status: 404 }); }
  return new Response(file as unknown as BodyInit, { headers: { "Content-Type": material.mimeType, "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(material.fileName)}`, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" } });
}
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [material] = await db.select().from(studyMaterials).where(eq(studyMaterials.id, id)).limit(1);
  if (!material) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const identity = authorizeRoom(request, material.roomId);
  if (!isRoomIdentity(identity)) return identity;
  if (identity.userId !== material.uploadedByExternalId && identity.role !== "host" && identity.role !== "moderator")
    return NextResponse.json({ error: "Only the uploader or a room moderator can delete this material" }, { status: 403 });
  try {
    if (material.storageKey.startsWith("s3/")) await deleteS3Object(material.storageKey.slice(3));
    else if (!material.storageKey.startsWith("demo/")) await unlink(path.join(process.cwd(), ".data", "uploads", material.roomId, path.basename(material.storageKey))).catch(() => {});
    await db.delete(studyMaterials).where(eq(studyMaterials.id, id));
  } catch {
    return NextResponse.json({ error: "Could not remove the material from storage" }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
