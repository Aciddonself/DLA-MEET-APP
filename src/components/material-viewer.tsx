"use client";

import { ChevronLeft, ChevronRight, Download, FileText, Maximize2, Presentation } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { StudyMaterial } from "@/db/schema";
import type { PDFDocumentProxy, PDFDocumentLoadingTask, RenderTask } from "pdfjs-dist";
import { slide } from "@/lib/demo-data";

export function MaterialViewer({ material, materials, onSelect, roomToken }: { material?: StudyMaterial; materials: StudyMaterial[]; onSelect: (material: StudyMaterial) => void; roomToken: string | null }) {
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(!material || material.storageKey.startsWith("demo/") ? 12 : 8);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isPdf = material?.mimeType === "application/pdf";
  const isDemo = !material || material.storageKey.startsWith("demo/");
  const isSlides = material?.fileName.match(/\.(key|ppt|pptx)$/i);
  const isDoc = material?.fileName.match(/\.(doc|docx|txt)$/i);

  const materialId = material?.id;
  useEffect(() => {
    if (!isPdf || !materialId || isDemo) return;
    let cancelled = false; let pdf: PDFDocumentProxy | null = null; let loadingTask: PDFDocumentLoadingTask | null = null; let task: RenderTask | null = null;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
        loadingTask = pdfjs.getDocument({ url: `/api/materials/${materialId}`, httpHeaders: roomToken ? { Authorization: `Bearer ${roomToken}` } : undefined });
        pdf = await loadingTask.promise;
        if (cancelled) return; setPages(pdf.numPages);
        const pdfPage = await pdf.getPage(page); const viewport = pdfPage.getViewport({ scale: 1.4 });
        const canvas = canvasRef.current; if (!canvas) return; canvas.width = viewport.width; canvas.height = viewport.height;
        task = pdfPage.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport });
        await task.promise;
      } catch (error) { console.error("PDF render failed", error); }
    })();
    return () => { cancelled = true; task?.cancel(); loadingTask?.destroy().catch(() => {}); };
  }, [materialId, page, isPdf, isDemo, roomToken]);

  return <div className="flex h-full min-h-0 flex-col bg-[#1a1c18]">
    <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 text-white"><div className="flex min-w-0 items-center gap-2"><FileText size={14} className="shrink-0 text-[#c8f36a]" /><span className="truncate text-[11px] font-semibold">{material?.fileName || "Human-centered design.pdf"}</span></div><div className="flex items-center gap-3 text-white/45"><button title="Download" onClick={async () => { if (!material || !roomToken) return; const response = await fetch(`/api/materials/${material.id}`, { headers: { Authorization: `Bearer ${roomToken}` } }); if (response.ok) { const url = URL.createObjectURL(await response.blob()); const link = document.createElement("a"); link.href = url; link.download = material.fileName; link.click(); URL.revokeObjectURL(url); } }} className="hover:text-white"><Download size={14} /></button><Maximize2 size={13} /></div></div>
    <div className="min-h-0 flex-1 overflow-auto p-3 sm:p-6">
      <div className="mx-auto flex min-h-full max-w-4xl items-center justify-center">
        {isPdf && !isDemo ? <canvas ref={canvasRef} className="max-w-full rounded-lg bg-white shadow-xl" /> : isSlides ? <div className="w-full rounded-2xl bg-[#24231f] p-8 text-white sm:p-14"><span className="text-[9px] font-bold tracking-[.16em] text-[#c8f36a]">RESEARCH SYNTHESIS</span><h3 className="mt-6 text-3xl font-extrabold tracking-[-.05em] sm:text-5xl">Listen first.<br />Design second.</h3><div className="mt-12 grid grid-cols-3 gap-3">{[["12", "Interviews"], ["38", "Insights"], ["4", "Themes"]].map(([n, label]) => <div key={label} className="rounded-xl border border-white/10 p-4"><p className="text-2xl font-bold">{n}</p><p className="mt-1 text-[9px] text-white/40">{label}</p></div>)}</div></div> : isDoc ? <div className="w-full max-w-2xl rounded-xl bg-[#fbfaf6] p-8 text-[#191b18] sm:p-12"><Presentation size={24} className="text-[#8266ed]" /><h3 className="mt-6 text-2xl font-bold tracking-tight">Week 3 · Design lab</h3><p className="mt-4 text-sm leading-7 text-[#666a60]">In this lab, you’ll practice turning observations into human-centered design decisions. Work in your group to complete the accessibility audit, then share one insight with the room.</p><h4 className="mt-7 text-sm font-bold">Your deliverables</h4><ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-[#666a60]"><li>Complete the five-question accessibility audit.</li><li>Map your top three interview insights.</li><li>Present one design opportunity to your group.</li></ol></div> : <div className="paper-grid relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-[#24231f] p-6 text-white shadow-2xl sm:p-10"><div className="absolute -right-10 top-1/3 size-48 rounded-full bg-[#8266ed]/30 blur-3xl" /><span className="text-[8px] font-bold tracking-[.18em] text-[#c8f36a] sm:text-[10px]">{slide.eyebrow}</span><div className="flex h-full flex-col justify-between"><h3 className="mt-6 whitespace-pre-line text-4xl font-extrabold leading-[.95] tracking-[-.06em] sm:text-6xl">{slide.title}</h3><div><p className="text-[10px] text-white/50 sm:text-xs">{slide.subtitle}</p><div className="mt-4 flex flex-wrap gap-1.5">{slide.points.map((point, i) => <span key={point} className={`rounded-full px-2.5 py-1 text-[7px] sm:text-[9px] ${i === page % 3 ? "bg-[#c8f36a] text-[#191b18]" : "border border-white/15 text-white/45"}`}>{point}</span>)}</div></div></div></div>}
      </div>
    </div>
    <div className="flex items-center justify-center gap-4 border-t border-white/10 py-2.5 text-white"><button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded p-1 hover:bg-white/10 disabled:opacity-25"><ChevronLeft size={16} /></button><span className="text-[10px] tabular-nums text-white/55">{page} <span className="mx-1 text-white/20">/</span> {pages}</span><button disabled={page >= pages} onClick={() => setPage(page + 1)} className="rounded p-1 hover:bg-white/10 disabled:opacity-25"><ChevronRight size={16} /></button></div>
    {materials.length > 1 && <div className="no-scrollbar flex gap-2 overflow-x-auto border-t border-white/10 p-2">{materials.map((m) => <button key={m.id} onClick={() => onSelect(m)} className={`shrink-0 rounded-lg border px-3 py-2 text-left text-[9px] transition ${material?.id === m.id ? "border-[#c8f36a] bg-[#c8f36a]/10 text-[#c8f36a]" : "border-white/10 text-white/45 hover:bg-white/5"}`}>{m.fileName}</button>)}</div>}
  </div>;
}
