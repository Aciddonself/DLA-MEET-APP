"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/logo";

export function AdminLogin({ configured }: { configured: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!configured || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error || "Unable to sign in.");
        return;
      }
      router.replace("/admin");
      router.refresh();
    } catch {
      setError("Could not reach the sign-in service.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="paper-grid grid min-h-screen place-items-center px-5 py-12">
    <div className="w-full max-w-md rounded-[28px] border border-black/10 bg-[#fbfaf6] p-7 shadow-[0_25px_80px_-35px_rgba(25,27,24,.3)] sm:p-9">
      <Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold text-[#777a71] hover:text-[#191b18]"><ArrowLeft size={14} /> Back to DLA-Meet</Link>
      <div className="mt-8"><Logo /></div>
      <span className="mt-8 grid size-11 place-items-center rounded-2xl bg-[#e9f8cd] text-[#191b18]"><LockKeyhole size={19} /></span>
      <p className="section-kicker mt-5">Private workspace</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-[-.055em]">Owner sign in</h1>
      <p className="mt-2 text-sm leading-relaxed text-[#70746a]">This admin area is reserved for the DLA-Meet owner. There is no public admin sign-up.</p>

      {!configured ? <div role="status" className="mt-6 rounded-2xl border border-[#e6d7a6] bg-[#fbf5df] p-4 text-sm leading-relaxed text-[#75633b]">
        Add <code>NEXT_PUBLIC_SUPABASE_URL</code>, <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>, and <code>OWNER_EMAIL</code> to your local environment, then restart the app.
      </div> : <form onSubmit={submit} className="mt-7 space-y-4">
        <label className="block text-xs font-semibold">Owner email
          <input autoComplete="username" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required className="mt-2 w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#9bbd52]" />
        </label>
        <label className="block text-xs font-semibold">Password
          <input autoComplete="current-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required className="mt-2 w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#9bbd52]" />
        </label>
        {error && <p role="alert" className="rounded-xl bg-[#ffebe5] px-3 py-2 text-xs text-[#9a4936]">{error}</p>}
        <button disabled={busy} className="w-full rounded-full bg-[#191b18] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#34372f] disabled:cursor-wait disabled:opacity-60">{busy ? "Signing in…" : "Sign in as owner"}</button>
      </form>}
      <p className="mt-6 text-[11px] leading-relaxed text-[#8a8d83]">DLA-Meet remains open source under MIT. Owner access controls the hosted workspace and plan assignments.</p>
    </div>
  </main>;
}
