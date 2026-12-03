import Image from "next/image";

export function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return <span className="inline-flex items-center gap-2.5">
    <Image src="/brand/dla-meet-mark.webp" alt="" width={36} height={36} priority className="size-8 rounded-[10px] object-cover" />
    {!compact && <span className={`display text-[19px] font-extrabold tracking-[-.055em] ${light ? "text-white" : "text-[#191b18]"}`}>DLA<span className="align-top text-[10px] font-semibold tracking-normal">®</span><span className={`ml-1 text-[11px] font-semibold tracking-[-.02em] ${light ? "text-white/70" : "text-[#6b6e65]"}`}>Meet</span></span>}
  </span>;
}
