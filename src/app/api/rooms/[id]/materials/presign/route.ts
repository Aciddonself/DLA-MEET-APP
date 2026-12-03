import { NextResponse } from "next/server";
import { authorizeRoom, isRoomIdentity } from "@/lib/room-auth";
export const dynamic = "force-dynamic";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const identity = authorizeRoom(request, id);
  if (!isRoomIdentity(identity)) return identity;
  if (identity.role === "viewer") return NextResponse.json({ error: "Viewers cannot upload materials" }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const name = String(body.file_name || "material").slice(0, 180);
  return NextResponse.json({ mode: "local", upload_url: `/api/rooms/${encodeURIComponent(id)}/materials`, method: "POST", expires_in: 300, file_name: name });
}
