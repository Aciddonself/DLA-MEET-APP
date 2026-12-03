import { NextResponse } from "next/server";
import { db } from "@/db";
import { studyMaterials } from "@/db/schema";
import { eq } from "drizzle-orm";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [material] = await db.select().from(studyMaterials).where(eq(studyMaterials.id, id)).limit(1);
  if (!material) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (material.storageKey.startsWith("demo/")) return NextResponse.redirect(new URL("/api/demo-material", _request.url));
  const file = await readFile(path.join(process.cwd(), ".data", "uploads", path.basename(material.storageKey)));
  return new Response(file, { headers: { "Content-Type": material.mimeType, "Content-Disposition": `inline; filename="${material.fileName}"` } });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await db.delete(studyMaterials).where(eq(studyMaterials.id, id));
  return NextResponse.json({ ok: true });
}
