import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { organizations } from "@/db/schema";
import { isOwnerSession } from "@/lib/owner-auth";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isOwnerSession())) {
    return NextResponse.json({ error: "Owner access only." }, { status: 401 });
  }
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const { id } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid organization id." }, { status: 400 });
  }
  let planTier: unknown;
  try {
    planTier = (await request.json() as { planTier?: unknown }).planTier;
  } catch {
    return NextResponse.json({ error: "Choose a valid plan." }, { status: 400 });
  }
  if (planTier !== "starter" && planTier !== "campus") {
    return NextResponse.json({ error: "Choose Community or Campus." }, { status: 400 });
  }

  const [organization] = await db
    .update(organizations)
    .set({ planTier })
    .where(eq(organizations.id, id))
    .returning({
      id: organizations.id,
      name: organizations.name,
      slug: organizations.slug,
      planTier: organizations.planTier,
    });
  if (!organization) return NextResponse.json({ error: "Organization not found." }, { status: 404 });
  return NextResponse.json({ organization });
}
