import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { signJwt, jwtSecret } from "@/lib/auth";
import { authorizeRoom, isRoomIdentity } from "@/lib/room-auth";
import { hasS3Settings, presignS3Object } from "@/lib/s3-storage";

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
  const ext = fileName.split(".").pop()?.toLowerCase() || "";
  const expected = TYPES[ext];
  if (!expected || (supplied && supplied !== "application/octet-stream" && supplied !== expected)) return null;
  return expected;
}
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const identity = authorizeRoom(request, id);
  if (!isRoomIdentity(identity)) return identity;
  if (identity.role === "viewer") return NextResponse.json({ error: "Viewers cannot upload materials" }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const fileName = String(body.file_name || "material").replace(/[\\/]/g, "_").slice(0, 180);
  const mimeType = materialType(fileName, String(body.mime_type || ""));
  const size = Number(body.file_size_bytes);
  if (!mimeType) return NextResponse.json({ error: "Only PDF, presentation, spreadsheet, and document files are supported" }, { status: 415 });
  if (!Number.isSafeInteger(size) || size < 1 || size > MAX_BYTES) return NextResponse.json({ error: "Files must be between 1 byte and 50 MB" }, { status: 413 });
  if (hasS3Settings()) {
    try {
      const key = `s3/${id}/${randomUUID()}-${fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const presigned = presignS3Object("PUT", key.slice(3), { contentType: mimeType, expiresSeconds: 300 });
      const uploadToken = signJwt({ purpose: "material-upload", room_id: id, sub: identity.userId, key, file_name: fileName, mime_type: mimeType, file_size_bytes: size }, jwtSecret(), 300);
      return NextResponse.json({ mode: "s3", upload_url: presigned.url, method: "PUT", headers: presigned.headers, storage_key: key, upload_token: uploadToken, expires_in: presigned.expiresIn });
    } catch (error) {
      console.error("S3 presign failed", error);
      return NextResponse.json({ error: "Object storage is configured incorrectly" }, { status: 503 });
    }
  }
  return NextResponse.json({ mode: "local", upload_url: `/api/rooms/${encodeURIComponent(id)}/materials`, method: "POST", expires_in: 300, file_name: fileName });
}
