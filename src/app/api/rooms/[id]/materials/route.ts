import { NextResponse } from "next/server";
import { db } from "@/db";
import { studyMaterials, rooms } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { authorizeRoom, isRoomIdentity } from "@/lib/room-auth";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const identity = authorizeRoom(request, id);
  if (!isRoomIdentity(identity)) return identity;
  const materials = await db.select().from(studyMaterials).where(eq(studyMaterials.roomId, id)).orderBy(desc(studyMaterials.isPinned), desc(studyMaterials.createdAt));
  return NextResponse.json({ materials });
}
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const identity = authorizeRoom(request, id);
  if (!isRoomIdentity(identity)) return identity;
  if (identity.role === "viewer") return NextResponse.json({ error: "Viewers cannot upload materials" }, { status: 403 });
  try {
    const [room] = await db.select().from(rooms).where(eq(rooms.id, id)).limit(1);
    if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
    const form = await request.formData(); const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "A file is required" }, { status: 400 });
    if (file.size < 1 || file.size > 50 * 1024 * 1024) return NextResponse.json({ error: "Files must be between 1 byte and 50 MB" }, { status: 413 });
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 180) || "material";
    const key = `${id}/${randomUUID()}-${safeName}`;
    const directory = path.join(process.cwd(), ".data", "uploads", id);
    const filePath = path.join(directory, path.basename(key));
    await mkdir(directory, { recursive: true });
    await writeFile(filePath, Buffer.from(await file.arrayBuffer()), { flag: "wx" });
    try {
      const [material] = await db.insert(studyMaterials).values({
        roomId: id, orgId: room.orgId, uploadedByExternalId: identity.userId,
        fileName: file.name.slice(0, 255), mimeType: file.type || "application/octet-stream",
        fileSizeBytes: file.size, storageKey: key,
      }).returning();
      return NextResponse.json({ material }, { status: 201 });
    } catch (error) { await unlink(filePath).catch(() => {}); throw error; }
  } catch (error) {
    console.error("Material upload failed", error);
    return NextResponse.json({ error: "Could not save this material. Please try again." }, { status: 500 });
  }
}
