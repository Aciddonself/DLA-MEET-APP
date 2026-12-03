import { AdminLogin } from "@/components/admin-login";

export const metadata = { title: "Owner sign in — DLA-Meet" };

export default function AdminLoginPage() {
  const configured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
    process.env.OWNER_EMAIL,
  );
  return <AdminLogin configured={configured} />;
}
