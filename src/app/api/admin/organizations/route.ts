import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { organizations } from "@/db/schema";
import { isOwnerSession } from "@/lib/owner-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isOwnerSession())) {
    return NextResponse.json({ error: "Owner access only." }, { status: 401 });
  }
  const rows = await db
    .select({
      id: organizations.id,
      name: organizations.name,
      slug: organizations.slug,
      planTier: organizations.planTier,
      createdAt: organizations.createdAt,
    })
    .from(organizations)
    .orderBy(asc(organizations.name));
  return NextResponse.json({ organizations: rows });
}
