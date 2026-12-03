"use client";

import { ArrowUpRight, BookOpen, Boxes, Code2, GraduationCap, Menu, MonitorPlay, Sparkles, Users, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useState } from "react";
import { DropdownMenu, MagneticButton } from "@/components/motion-primitives";
import { Logo } from "@/components/logo";

export function SiteHeader({ onLaunch }: { onLaunch: () => void }) {
  const [mobile, setMobile] = useState(false);
  return <header className="glass sticky top-0 z-50 border-b border-black/[.07]">
    <div className="mx-auto flex h-[76px] max-w-[1280px] items-center justify-between px-5 sm:px-8">
      <Link href="#top" aria-label="DLA Meet home"><Logo /></Link>
      <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
        <DropdownMenu trigger="Product" items={[
          { label: "Live rooms", description: "Crystal-clear video for every group", icon: <MonitorPlay size={17} />, href: "#product" },
          { label: "Study tools", description: "Materials, slides, and whiteboards", icon: <BookOpen size={17} />, href: "#study" },
          { label: "Embed SDK", description: "Meetings inside your own product", icon: <Code2 size={17} />, href: "#developers" },
        ]} />
        <DropdownMenu trigger="Solutions" items={[
          { label: "For education", description: "Classrooms that feel connected", icon: <GraduationCap size={17} />, href: "#solutions" },
          { label: "For organizations", description: "Secure, scalable team spaces", icon: <Users size={17} />, href: "#solutions" },
          { label: "For study groups", description: "A shared place to figure it out", icon: <Sparkles size={17} />, href: "#study" },
        ]} />
        <DropdownMenu trigger="Developers" items={[
          { label: "Documentation", description: "Everything you need to self-host", icon: <BookOpen size={17} />, href: "#developers" },
          { label: "Embed SDK", description: "One component. No redirects.", icon: <Boxes size={17} />, href: "#developers" },
          { label: "GitHub", description: "Open source under MIT", icon: <Code2 size={17} />, href: "#open-source" },
        ]} />
        <a href="#pricing" className="rounded-full px-3 py-2 text-sm font-medium text-[#55584f] transition hover:bg-black/5 hover:text-[#191b18]">Pricing</a>
      </nav>
      <div className="hidden items-center gap-3 sm:flex">
        <Link href="/admin" className="rounded-full px-4 py-2.5 text-sm font-semibold text-[#55584f] transition hover:text-[#191b18]">Sign in</Link>
        <MagneticButton onClick={onLaunch} className="group flex items-center gap-2 rounded-full bg-[#191b18] px-5 py-3 text-sm font-semibold text-white shadow-[0_5px_0_#c8f36a] transition-shadow hover:shadow-[0_7px_0_#c8f36a]">Launch demo <ArrowUpRight size={15} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></MagneticButton>
      </div>
      <button onClick={() => setMobile(!mobile)} className="grid size-10 place-items-center rounded-full border border-black/10 sm:hidden" aria-label="Toggle navigation" aria-expanded={mobile} aria-controls="mobile-navigation">{mobile ? <X size={20} /> : <Menu size={20} />}</button>
    </div>
    <AnimatePresence>{mobile && <motion.div id="mobile-navigation" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-black/10 bg-[#f6f5ef] px-5 pb-5 lg:hidden">
      {[["Product", "#product"], ["Study tools", "#study"], ["Developers", "#developers"], ["Pricing", "#pricing"], ["Admin console", "/admin"]].map(([label, href]) => <a key={label} href={href} onClick={() => setMobile(false)} className="block border-b border-black/5 py-3.5 text-sm font-semibold">{label}</a>)}
      <MagneticButton onClick={() => { setMobile(false); onLaunch(); }} className="mt-4 w-full rounded-full bg-[#191b18] py-3.5 text-sm font-semibold text-white">Launch demo</MagneticButton>
    </motion.div>}</AnimatePresence>
  </header>;
}
