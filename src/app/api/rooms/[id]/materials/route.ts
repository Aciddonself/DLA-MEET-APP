import { NextResponse } from "next/server";
import { db } from "@/db";
import { studyMaterials, rooms } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { authorizeRoom, isRoomIdentity } from "@/lib/room-auth";
import { verifyJwt, jwtSecret } from "@/lib/auth";
import { hasS3Settings, headS3Object } from "@/lib/s3-storage";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const MAX_BYTES = 50 * 1024 * 1024;
const TYPES: Record<string, string> = {
  pdf: "application/pdf", ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  txt: "text/plain", odp: "application/vnd.oasis.opendocument.presentation",
  odt: "application/vnd.oasis.opendocument.text", key: "application/vnd.apple.keynote",
};
function materialType(fileName: string, supplied: string) {
  const ext = fileName.split(".").pop()?.toLowerCase() || ""; const expected = TYPES[ext];
  return expected && (!supplied || supplied === "application/octet-stream" || supplied === expected) ? expected : null;
}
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
    if (request.headers.get("content-type")?.includes("application/json")) {
      if (!hasS3Settings()) return NextResponse.json({ error: "S3 uploads are not enabled" }, { status: 400 });
      const body = await request.json();
      const claim = verifyJwt(String(body.upload_token || ""), jwtSecret());
      const key = String(body.storage_key || ""); const fileName = String(body.file_name || "");
      const mimeType = materialType(fileName, String(body.mime_type || ""));
      const size = Number(body.file_size_bytes);
      if (!claim || claim.purpose !== "material-upload" || claim.room_id !== id || claim.sub !== identity.userId ||
          claim.key !== key || claim.file_name !== fileName || claim.mime_type !== mimeType || claim.file_size_bytes !== size ||
          !key.startsWith(`s3/${id}/`) || key.includes("..")) {
        return NextResponse.json({ error: "Upload authorization is invalid or expired" }, { status: 401 });
      }
      if (!mimeType || !Number.isSafeInteger(size) || size < 1 || size > MAX_BYTES) return NextResponse.json({ error: "Invalid uploaded file metadata" }, { status: 400 });
      const remote = await headS3Object(key.slice(3));
      if (remote.size !== size || remote.size > MAX_BYTES || remote.contentType.split(";")[0].trim() !== mimeType)
        return NextResponse.json({ error: "Uploaded file does not match its signed metadata" }, { status: 400 });
      const [material] = await db.insert(studyMaterials).values({ roomId: id, orgId: room.orgId, uploadedByExternalId: identity.userId, fileName, mimeType, fileSizeBytes: size, storageKey: key }).returning();
      return NextResponse.json({ material }, { status: 201 });
    }
    if (hasS3Settings()) return NextResponse.json({ error: "Use the presigned upload flow for object storage" }, { status: 400 });
    const form = await request.formData(); const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "A file is required" }, { status: 400 });
    if (file.size < 1 || file.size > MAX_BYTES) return NextResponse.json({ error: "Files must be between 1 byte and 50 MB" }, { status: 413 });
    const fileName = file.name.slice(0, 255); const mimeType = materialType(fileName, file.type || "");
    if (!mimeType) return NextResponse.json({ error: "Only PDF, presentation, spreadsheet, and document files are supported" }, { status: 415 });
    const key = `${id}/${randomUUID()}-${fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const directory = path.join(process.cwd(), ".data", "uploads", id);
    const filePath = path.join(directory, path.basename(key));
    await mkdir(directory, { recursive: true });
    await writeFile(filePath, Buffer.from(await file.arrayBuffer()), { flag: "wx" });
    try {
      const [material] = await db.insert(studyMaterials).values({ roomId: id, orgId: room.orgId, uploadedByExternalId: identity.userId, fileName, mimeType, fileSizeBytes: file.size, storageKey: key }).returning();
      return NextResponse.json({ material }, { status: 201 });
    } catch (error) { await unlink(filePath).catch(() => {}); throw error; }
  } catch (error) {
    console.error("Material upload failed", error);
    return NextResponse.json({ error: "Could not save this material. Please try again." }, { status: 500 });
  }
}
