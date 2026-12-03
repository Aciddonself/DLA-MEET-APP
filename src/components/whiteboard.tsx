"use client";

import { ArrowUpRight, Eraser, Hand, Minus, MousePointer2, Pencil, Redo2, RotateCcw, Square, Trash2, Type, Undo2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import * as Y from "yjs";

type Point = { x: number; y: number };
type Stroke = { id: string; type: "pen" | "rect" | "arrow" | "text"; color: string; points: Point[]; text?: string; width: number; author: string };
const W = 1000, H = 600;

function toBase64(bytes: Uint8Array) { let binary = ""; bytes.forEach((b) => { binary += String.fromCharCode(b); }); return btoa(binary); }
function fromBase64(value: string) { const binary = atob(value); return Uint8Array.from(binary, (c) => c.charCodeAt(0)); }

export function Whiteboard({ roomId, roomToken }: { roomId: string; roomToken: string | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const docRef = useRef<Y.Doc | null>(null);
  const mapRef = useRef<Y.Map<Stroke> | null>(null);
  const drawingRef = useRef<Stroke | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [tool, setTool] = useState<Stroke["type"] | "eraser">("pen");
  const [color, setColor] = useState("#8266ed");
  const [cursors, setCursors] = useState<Record<string, Point>>({});
  const [version, setVersion] = useState(0);
  const [saved, setSaved] = useState(true);

  const persist = useCallback(() => {
    if (!docRef.current || roomId === "demo") return;
    setSaved(false);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try { await fetch(`/api/rooms/${roomId}/whiteboard`, { method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${roomToken}` }, body: JSON.stringify({ state: toBase64(Y.encodeStateAsUpdate(docRef.current!)) }) }); setSaved(true); } catch { setSaved(false); }
    }, 450);
  }, [roomId]);

  useEffect(() => {
    const doc = new Y.Doc(); const map = doc.getMap<Stroke>("strokes"); docRef.current = doc; mapRef.current = map;
    map.observeDeep(() => { setVersion((v) => v + 1); persist(); });
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel(`dla-whiteboard-${roomId}`); channelRef.current = channel;
      channel.onmessage = (event) => { if (event.data?.type === "cursor") setCursors((prev) => ({ ...prev, [event.data.id]: event.data.point })); };
    }
    fetch(`/api/rooms/${roomId}/whiteboard`, { headers: { Authorization: `Bearer ${roomToken}` } }).then((r) => r.json()).then((data) => { if (data.state) { Y.applyUpdate(doc, fromBase64(data.state)); setVersion((v) => v + 1); } }).catch(() => {});
    const poll = setInterval(() => { fetch(`/api/rooms/${roomId}/whiteboard`, { headers: { Authorization: `Bearer ${roomToken}` } }).then((r) => r.json()).then((data) => { if (data.state) Y.applyUpdate(doc, fromBase64(data.state)); }).catch(() => {}); }, 4000);
    return () => { clearInterval(poll); if (saveTimer.current) clearTimeout(saveTimer.current); channelRef.current?.close(); doc.destroy(); };
  }, [roomId, roomToken, persist]);

  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas || !mapRef.current) return;
    const ratio = window.devicePixelRatio || 1; canvas.width = W * ratio; canvas.height = H * ratio;
    const ctx = canvas.getContext("2d"); if (!ctx) return; ctx.scale(ratio, ratio);
    ctx.fillStyle = "#fbfaf6"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#dedfd7"; for (let x = 0; x < W; x += 25) for (let y = 0; y < H; y += 25) { ctx.beginPath(); ctx.arc(x, y, .9, 0, Math.PI * 2); ctx.fill(); }
    for (const stroke of mapRef.current.values()) {
      if (!stroke.points.length) continue; ctx.strokeStyle = stroke.color; ctx.fillStyle = stroke.color; ctx.lineWidth = stroke.width; ctx.lineCap = "round"; ctx.lineJoin = "round";
      if (stroke.type === "text") { ctx.font = "500 22px DM Sans, sans-serif"; ctx.fillText(stroke.text || "", stroke.points[0].x, stroke.points[0].y); continue; }
      ctx.beginPath(); ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      if (stroke.type === "pen") stroke.points.slice(1).forEach((p) => ctx.lineTo(p.x, p.y));
      if (stroke.type === "rect") { const end = stroke.points[stroke.points.length - 1]; ctx.strokeRect(stroke.points[0].x, stroke.points[0].y, end.x - stroke.points[0].x, end.y - stroke.points[0].y); continue; }
      if (stroke.type === "arrow") { const end = stroke.points[stroke.points.length - 1]; ctx.lineTo(end.x, end.y); ctx.stroke(); const angle = Math.atan2(end.y - stroke.points[0].y, end.x - stroke.points[0].x); ctx.beginPath(); ctx.moveTo(end.x, end.y); ctx.lineTo(end.x - 14 * Math.cos(angle - .45), end.y - 14 * Math.sin(angle - .45)); ctx.moveTo(end.x, end.y); ctx.lineTo(end.x - 14 * Math.cos(angle + .45), end.y - 14 * Math.sin(angle + .45)); ctx.stroke(); continue; }
      ctx.stroke();
    }

  }, [version]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>): Point => { const rect = e.currentTarget.getBoundingClientRect(); return { x: Math.round((e.clientX - rect.left) / rect.width * W), y: Math.round((e.clientY - rect.top) / rect.height * H) }; };
  const start = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!mapRef.current) return; const p = point(e); e.currentTarget.setPointerCapture(e.pointerId);
    if (tool === "eraser") { let closest: string | null = null; let dist = 35; for (const s of mapRef.current.values()) { for (const q of s.points) { const d = Math.hypot(p.x - q.x, p.y - q.y); if (d < dist) { dist = d; closest = s.id; } } } if (closest) mapRef.current.delete(closest); return; }
    if (tool === "text") { const text = window.prompt("Add a note to the board"); if (!text) return; mapRef.current.set(crypto.randomUUID(), { id: crypto.randomUUID(), type: "text", color, points: [p], text, width: 2, author: "Maya" }); return; }
    const id = crypto.randomUUID(); drawingRef.current = { id, type: tool, color, points: [p], width: tool === "pen" ? 3 : 2, author: "Maya" }; mapRef.current.set(id, drawingRef.current);
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = point(e); channelRef.current?.postMessage({ type: "cursor", id: "self", point: p });
    const stroke = drawingRef.current; if (!stroke || !mapRef.current) return;
    if (stroke.type === "pen") stroke.points.push(p); else stroke.points = [stroke.points[0], p];
    mapRef.current.set(stroke.id, { ...stroke, points: [...stroke.points] });
  };
  const end = () => { drawingRef.current = null; };
  const undo = () => { const keys = [...(mapRef.current?.keys() || [])]; if (keys.length) mapRef.current?.delete(keys[keys.length - 1]); };
  const clear = () => mapRef.current?.clear();

  return <div className="flex h-full min-h-0 flex-col bg-[#fbfaf6] text-[#191b18]">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 px-3 py-2.5 sm:px-5">
      <div className="flex items-center gap-1">{([{ id: "pen", icon: Pencil, label: "Draw" }, { id: "rect", icon: Square, label: "Rectangle" }, { id: "arrow", icon: ArrowUpRight, label: "Arrow" }, { id: "text", icon: Type, label: "Text" }, { id: "eraser", icon: Eraser, label: "Eraser" }] as const).map((item) => <button key={item.id} onClick={() => setTool(item.id)} title={item.label} className={`grid size-8 place-items-center rounded-lg transition ${tool === item.id ? "bg-[#191b18] text-white" : "hover:bg-black/5"}`}><item.icon size={15} /></button>)}<span className="mx-2 h-5 w-px bg-black/10" />{["#8266ed", "#191b18", "#ee8465", "#79ad46"].map((c) => <button key={c} onClick={() => setColor(c)} aria-label={`Use ${c}`} className={`size-5 rounded-full border-2 border-white ring-1 transition ${color === c ? "ring-black" : "ring-transparent"}`} style={{ background: c }} />)}</div>
      <div className="flex items-center gap-1"><span className="mr-2 hidden text-[9px] text-[#8a8d83] sm:block">{saved ? "All changes saved" : "Saving…"}</span><button onClick={undo} title="Undo" className="grid size-8 place-items-center rounded-lg hover:bg-black/5"><Undo2 size={15} /></button><button onClick={clear} title="Clear board" className="grid size-8 place-items-center rounded-lg hover:bg-black/5"><Trash2 size={15} /></button></div>
    </div>
    <div className="relative min-h-0 flex-1 overflow-hidden">
      <canvas ref={canvasRef} onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} className="size-full touch-none cursor-crosshair" style={{ aspectRatio: `${W}/${H}` }} />
      <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-black/10 bg-white/90 px-3 py-1.5 text-[9px] shadow-sm"><span className="size-1.5 rounded-full bg-[#76b55a]" /> 4 collaborators <Hand size={11} /></div>
      <MousePointer2 className="pointer-events-none absolute right-[22%] top-[35%] text-[#ee8465]" size={18} fill="#ee8465" /><span className="pointer-events-none absolute right-[15%] top-[39%] rounded bg-[#ee8465] px-1.5 py-0.5 text-[8px] font-bold text-white">Amara</span>
    </div>
  </div>;
}
