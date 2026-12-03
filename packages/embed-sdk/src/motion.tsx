"use client";

import { motion, useMotionValue, useSpring } from "framer-motion";
import { ButtonHTMLAttributes, HTMLAttributes, ReactNode, useRef } from "react";

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onDrag" | "onDragStart" | "onDragEnd" | "onAnimationStart"> & { strength?: number };
export function MagneticButton({ children, strength = .2, className, ...props }: Props) {
  const ref = useRef<HTMLButtonElement>(null); const x = useMotionValue(0), y = useMotionValue(0); const sx = useSpring(x, { stiffness: 260, damping: 17 }), sy = useSpring(y, { stiffness: 260, damping: 17 });
  return <motion.button ref={ref} style={{ x: sx, y: sy }} className={className} onMouseMove={(e) => { const r = ref.current!.getBoundingClientRect(); x.set((e.clientX - r.left - r.width / 2) * strength); y.set((e.clientY - r.top - r.height / 2) * strength); }} onMouseLeave={() => { x.set(0); y.set(0); }} {...props}>{children}</motion.button>;
}

export function SpotlightCard({ children, className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`spotlight-card ${className || ""}`} onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`); e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`); }} {...props}>{children}</div>;
}

export function DropdownMenu({ trigger, children }: { trigger: ReactNode; children: ReactNode }) {
  return <div className="relative group"><button aria-haspopup="menu">{trigger}</button><div role="menu" className="invisible absolute z-50 mt-2 w-56 rounded-xl border border-black/10 bg-white p-2 opacity-0 shadow-xl transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">{children}</div></div>;
}
