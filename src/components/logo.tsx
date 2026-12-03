export function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return <span className="inline-flex items-center gap-2.5">
    <span className="relative grid size-8 place-items-center overflow-hidden rounded-[10px] bg-[#191b18]">
      <span className="absolute -left-1 top-1.5 size-4 rounded-full border-[3px] border-[#c8f36a]" />
      <span className="absolute -right-1 bottom-1.5 size-4 rounded-full border-[3px] border-[#c8f36a]" />
    </span>
    {!compact && <span className={`display text-[19px] font-extrabold tracking-[-.055em] ${light ? "text-white" : "text-[#191b18]"}`}>DLA<span className="align-top text-[10px] font-semibold tracking-normal">®</span></span>}
  </span>;
}
