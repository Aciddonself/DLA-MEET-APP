import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json();
  const name = String(body.file_name || "material");
  if (process.env.S3_BUCKET && process.env.S3_ENDPOINT && process.env.S3_ACCESS_KEY_ID) {
    return NextResponse.json({ mode: "s3", bucket: process.env.S3_BUCKET, key: `${id}/${Date.now()}-${name.replace(/[^a-zA-Z0-9._-]/g, "_")}`, endpoint: process.env.S3_ENDPOINT, expires_in: 300 });
  }
  return NextResponse.json({ mode: "local", upload_url: `/api/rooms/${id}/materials`, method: "POST", expires_in: 300 });
}
