"use client";

import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { ArrowUp, Check, ChevronDown } from "lucide-react";
import { ButtonHTMLAttributes, HTMLAttributes, ReactNode, useEffect, useRef, useState } from "react";

export function CustomCursor() {
  const x = useMotionValue(-100), y = useMotionValue(-100);
  const ringX = useSpring(x, { stiffness: 450, damping: 35, mass: .45 });
  const ringY = useSpring(y, { stiffness: 450, damping: 35, mass: .45 });
  const [active, setActive] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches || document.documentElement.dataset.motion === "reduced");
    update(); media.addEventListener("change", update);
    const move = (e: PointerEvent) => {
      x.set(e.clientX); y.set(e.clientY); setVisible(true);
      const target = e.target as HTMLElement;
      setActive(Boolean(target.closest("a, button, input, textarea, select, [data-cursor='active']")));
    };
    const leave = () => setVisible(false);
    window.addEventListener("pointermove", move); document.addEventListener("pointerleave", leave);
    return () => { window.removeEventListener("pointermove", move); document.removeEventListener("pointerleave", leave); media.removeEventListener("change", update); };
  }, [x, y]);
  if (reduced) return null;
  return <><motion.div className="cursor-ring" style={{ x: ringX, y: ringY, opacity: visible ? 1 : 0 }} data-active={active} /><motion.div className="cursor-dot" style={{ x, y, opacity: visible ? 1 : 0 }} /></>;
}

type MagneticButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onDrag" | "onDragStart" | "onDragEnd" | "onAnimationStart"> & { strength?: number };
export function MagneticButton({ children, className = "", strength = .22, ...props }: MagneticButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const x = useMotionValue(0), y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 260, damping: 17, mass: .4 });
  const sy = useSpring(y, { stiffness: 260, damping: 17, mass: .4 });
  const reduced = useReducedMotion();
  return <motion.button ref={ref} className={className} style={{ x: reduced ? 0 : sx, y: reduced ? 0 : sy }}
    onMouseMove={(e) => { if (!ref.current || reduced) return; const r = ref.current.getBoundingClientRect(); x.set((e.clientX - r.left - r.width / 2) * strength); y.set((e.clientY - r.top - r.height / 2) * strength); }}
    onMouseLeave={() => { x.set(0); y.set(0); }} {...props}>{children}</motion.button>;
}

export function SpotlightCard({ children, className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`spotlight-card ${className}`} onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`); e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`); }} {...props}>{children}</div>;
}

export function Reveal({ children, className = "", delay = 0, y = 24 }: { children: ReactNode; className?: string; delay?: number; y?: number }) {
  const reduced = useReducedMotion();
  return <motion.div className={className} initial={reduced ? false : { opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: .65, delay, ease: [.22, 1, .36, 1] }}>{children}</motion.div>;
}

export type MenuItem = { label: string; description?: string; icon?: ReactNode; href?: string; onClick?: () => void };
export function DropdownMenu({ trigger, items, align = "left", className = "" }: { trigger: ReactNode; items: MenuItem[]; align?: "left" | "right"; className?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", key); };
  }, []);
  return <div className="relative" ref={ref}>
    <button aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} className={className || "flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-[#55584f] transition hover:bg-black/5 hover:text-[#191b18]"}>{trigger}<ChevronDown size={13} className={`transition-transform ${open ? "rotate-180" : ""}`} /></button>
    <AnimatePresence>{open && <motion.div role="menu" initial={{ opacity: 0, y: 8, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 5, scale: .98 }} transition={{ duration: .18 }} className={`absolute top-full z-50 mt-2 w-72 rounded-2xl border border-black/10 bg-[#fbfaf6] p-2 shadow-[0_20px_60px_rgba(20,22,18,.14)] ${align === "right" ? "right-0" : "left-0"}`}>
      {items.map((item) => <button key={item.label} role="menuitem" onClick={() => { setOpen(false); item.onClick?.(); if (item.href) window.location.href = item.href; }} className="group flex w-full items-start gap-3 rounded-xl p-3 text-left transition hover:bg-[#eeeee6]">
        {item.icon && <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg border border-black/10 bg-white text-[#33362e] transition group-hover:border-[#a4ce4b] group-hover:bg-[#e9f9c9]">{item.icon}</span>}
        <span><span className="block text-sm font-semibold">{item.label}</span>{item.description && <span className="mt-0.5 block text-xs leading-relaxed text-[#777a71]">{item.description}</span>}</span>
      </button>)}
    </motion.div>}</AnimatePresence>
  </div>;
}

export function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => { const onScroll = () => setShow(window.scrollY > 700); onScroll(); window.addEventListener("scroll", onScroll, { passive: true }); return () => window.removeEventListener("scroll", onScroll); }, []);
  return <AnimatePresence>{show && <motion.div initial={{ opacity: 0, scale: .8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: .8 }} className="fixed bottom-6 right-6 z-40"><MagneticButton aria-label="Back to top" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="grid size-12 place-items-center rounded-full border border-black/10 bg-[#fbfaf6] text-[#191b18] shadow-lg transition hover:bg-[#c8f36a]"><ArrowUp size={18} /></MagneticButton></motion.div>}</AnimatePresence>;
}

export function MotionToggle({ className = "" }: { className?: string }) {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReduced(document.documentElement.dataset.motion === "reduced"));
    return () => cancelAnimationFrame(frame);
  }, []);
  return <button aria-label="Toggle reduced motion" aria-pressed={reduced} onClick={() => { const next = !reduced; setReduced(next); document.documentElement.dataset.motion = next ? "reduced" : "full"; localStorage.setItem("dla-motion", next ? "reduced" : "full"); }} className={`inline-flex items-center gap-2 text-xs font-medium ${className}`}>{reduced && <Check size={13} />}{reduced ? "Reduced motion on" : "Reduce motion"}</button>;
}
