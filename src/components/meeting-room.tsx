"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowUpRight, BookOpen, Captions, Check, ChevronDown, CircleHelp, Copy, FileText, Hand, LayoutGrid, Lock, LockKeyhole, Maximize, MessageSquare, Mic, MicOff, MonitorUp, MoreHorizontal, PenTool, PhoneOff, Radio, ScreenShare, Search, Send, Settings2, ShieldCheck, Smile, Sparkles, SquarePen, Upload, Users, Video, Volume2, X } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/logo";
import { Whiteboard } from "@/components/whiteboard";
import { MaterialViewer } from "@/components/material-viewer";
import { participants as initialParticipants, demoMaterials, slide } from "@/lib/demo-data";
import type { StudyMaterial } from "@/db/schema";
import { Track } from "livekit-client";
import { useLiveKit } from "@/lib/use-livekit";
import { LiveParticipantTile } from "@/components/live-participant-tile";

type Tab = "room" | "materials" | "whiteboard" | "chat";
type ChatMessage = { id: string; name: string; body: string; time: string; self?: boolean };
type Person = typeof initialParticipants[number] & { removed?: boolean; spotlight?: boolean };

function postToEmbedHost(message: { type: string; detail: unknown }) {
  if (window.parent === window) return;
  let targetOrigin = "*";
  try { if (document.referrer) targetOrigin = new URL(document.referrer).origin; } catch {}
  window.parent.postMessage(message, targetOrigin);
}

export function MeetingRoom({ onClose, embedded = false }: { onClose?: () => void; embedded?: boolean }) {
  const [tab, setTab] = useState<Tab>("room");
  const [roomId, setRoomId] = useState("demo");
  const [identity, setIdentity] = useState({ id: "maya", name: "Maya Chen", role: "host" });
  const [roomToken, setRoomToken] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [elapsed, setElapsed] = useState(24 * 60 + 18);
  const [micOn, setMicOn] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareLocked, setShareLocked] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [people, setPeople] = useState<Person[]>(initialParticipants);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [message, setMessage] = useState("");
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [activeMaterial, setActiveMaterial] = useState<StudyMaterial | undefined>();
  const [showSettings, setShowSettings] = useState(false);
  const [showHostMenu, setShowHostMenu] = useState(false);
  const [showPeople, setShowPeople] = useState(false);
  const [showReactions, setShowReactions] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [audioInput, setAudioInput] = useState("");
  const [videoInput, setVideoInput] = useState("");
  const [toast, setToast] = useState("");
  const [reaction, setReaction] = useState("");
  const [ended, setEnded] = useState(false);
  const [chatSearch, setChatSearch] = useState("");
  const [unread, setUnread] = useState(2);
  const [mediaConfig, setMediaConfig] = useState<{ url: string | null; token: string | null; iceServers: RTCIceServer[] }>({ url: null, token: null, iceServers: [] });
  const localVideo = useRef<HTMLVideoElement>(null);
  const localStream = useRef<MediaStream | null>(null);
  const shareStream = useRef<MediaStream | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const chatEnd = useRef<HTMLDivElement>(null);
  const audioContext = useRef<AudioContext | null>(null);
  const { participants: remoteParticipants, state: mediaState, publishTrack, setTrackEnabled, room: liveKitRoom } = useLiveKit({
    ...mediaConfig,
    onActiveSpeakers: (ids) => setPeople((prev) => prev.map((person) => ({ ...person, speaking: ids.includes(person.id) }))),
  });

  const notify = useCallback((text: string) => { setToast(text); setTimeout(() => setToast(""), 2800); }, []);

  useEffect(() => {
    const controller = new AbortController();
    const joinToken = embedded ? new URLSearchParams(window.location.hash.slice(1)).get("token") : null;
    if (joinToken) setRoomToken(joinToken);
    const endpoint = joinToken ? "/api/v1/rooms/join" : "/api/demo/room-token";
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (joinToken) headers.Authorization = `Bearer ${joinToken}`;
    fetch(endpoint, { method: "POST", headers, body: JSON.stringify({ external_context_id: "cs101-week3-lab", room_title: "CS 101 · Week 3 Lab", user: { external_user_id: "maya", display_name: "Maya Chen", role: "host" } }), signal: controller.signal })
      .then((r) => r.json()).then((data) => {
        if (!data.room_id) return;
        setRoomId(data.room_id); setConnected(true);
        if (data.join_token) setRoomToken(data.join_token);
        if (data.livekit_url && data.livekit_token) setMediaConfig({ url: data.livekit_url, token: data.livekit_token, iceServers: data.ice_servers || [] });
        const currentUser = { id: data.user?.id || "maya", name: data.user?.name || "Maya Chen", role: data.user?.role || "host" };
        setIdentity(currentUser);
        setPeople((previous) => previous.map((person) => person.id === "maya" ? { ...person, name: currentUser.name } : person));
        const detail = { roomId: data.room_id, externalUserId: currentUser.id, displayName: currentUser.name, role: currentUser.role };
        window.dispatchEvent(new CustomEvent("dla:participant-joined", { detail }));
        postToEmbedHost({ type: "dla:participant-joined", detail });
      }).catch(() => {});
    document.body.style.overflow = "hidden";
    return () => { controller.abort(); document.body.style.overflow = ""; localStream.current?.getTracks().forEach((t) => t.stop()); shareStream.current?.getTracks().forEach((t) => t.stop()); audioContext.current?.close(); };
  }, [embedded]);

  useEffect(() => { const timer = setInterval(() => setElapsed((e) => e + 1), 1000); return () => clearInterval(timer); }, []);
  useEffect(() => { if (localVideo.current && localStream.current) localVideo.current.srcObject = localStream.current; }, [camOn]);
  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, tab]);

  useEffect(() => {
    if (roomId === "demo") return;
    const loadMessages = () => fetch(`/api/rooms/${roomId}/messages`, { headers: { Authorization: `Bearer ${roomToken}` } }).then((r) => r.json()).then((data) => { if (data.messages?.length) setMessages(data.messages.map((m: { id: string; displayName: string; body: string; createdAt: string; externalUserId: string }) => ({ id: m.id, name: m.displayName, body: m.body, time: new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), self: m.externalUserId === identity.id }))); }).catch(() => {});
    loadMessages(); const poll = setInterval(loadMessages, 4000); return () => clearInterval(poll);
  }, [roomId, roomToken, identity.id]);

  useEffect(() => {
    if (roomId === "demo") return;
    fetch(`/api/rooms/${roomId}/materials`, { headers: { Authorization: `Bearer ${roomToken}` } }).then((r) => r.json()).then((data) => { if (data.materials) { setMaterials(data.materials); setActiveMaterial(data.materials[0]); } }).catch(() => {});
  }, [roomId, roomToken]);

  useEffect(() => {
    if (!micOn || !localStream.current) { setSpeaking(false); return; }
    const context = new AudioContext(); audioContext.current = context;
    const analyser = context.createAnalyser(); analyser.fftSize = 256; context.createMediaStreamSource(localStream.current).connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount); let frame = 0;
    const check = () => { analyser.getByteFrequencyData(data); setSpeaking(data.reduce((a, b) => a + b, 0) / data.length > 18); frame = requestAnimationFrame(check); }; check();
    return () => { cancelAnimationFrame(frame); context.close(); };
  }, [micOn]);

  const toggleMic = async () => {
    if (micOn) {
      localStream.current?.getAudioTracks().forEach((t) => { t.enabled = false; });
      await setTrackEnabled(Track.Source.Microphone, false); setMicOn(false); return;
    }
    try {
      let acquired = false;
      if (!localStream.current || !localStream.current.getAudioTracks().length) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: audioInput ? { deviceId: { exact: audioInput } } : true, video: camOn ? (videoInput ? { deviceId: { exact: videoInput } } : true) : false });
        localStream.current = localStream.current ? new MediaStream([...localStream.current.getTracks(), ...stream.getTracks()]) : stream; acquired = true;
      } else localStream.current.getAudioTracks().forEach((t) => { t.enabled = true; });
      if (acquired) await publishTrack(localStream.current.getAudioTracks()[0], Track.Source.Microphone);
      else await setTrackEnabled(Track.Source.Microphone, true);
      setMicOn(true); notify("Microphone on");
    } catch { notify("Microphone access was blocked. Check your browser permissions."); }
  };
  const toggleCam = async () => {
    if (camOn) {
      localStream.current?.getVideoTracks().forEach((t) => { t.enabled = false; });
      await setTrackEnabled(Track.Source.Camera, false); setCamOn(false); return;
    }
    try {
      let acquired = false;
      if (!localStream.current || !localStream.current.getVideoTracks().length) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: micOn ? (audioInput ? { deviceId: { exact: audioInput } } : true) : false, video: videoInput ? { deviceId: { exact: videoInput } } : true });
        localStream.current = localStream.current ? new MediaStream([...localStream.current.getTracks(), ...stream.getTracks()]) : stream; acquired = true;
      } else localStream.current.getVideoTracks().forEach((t) => { t.enabled = true; });
      if (acquired) await publishTrack(localStream.current.getVideoTracks()[0], Track.Source.Camera);
      else await setTrackEnabled(Track.Source.Camera, true);
      setCamOn(true); notify("Camera on");
    } catch { notify("Camera access was blocked. Check your browser permissions."); }
  };
  const toggleShare = async () => {
    if (sharing) {
      shareStream.current?.getTracks().forEach((t) => t.stop()); shareStream.current = null;
      await setTrackEnabled(Track.Source.ScreenShare, false); setSharing(false); notify("Screen sharing stopped"); return;
    }
    if (shareLocked) { notify("The host has locked screen sharing"); return; }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      shareStream.current = stream; setSharing(true); await publishTrack(stream.getVideoTracks()[0], Track.Source.ScreenShare);
      stream.getVideoTracks()[0].onended = () => { setSharing(false); shareStream.current = null; };
      notify("You’re sharing your screen");
    } catch { notify("Screen sharing cancelled"); }
  };
  const openSettings = async () => { setShowSettings(!showSettings); setShowHostMenu(false); try { setDevices((await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput" || d.kind === "videoinput")); } catch {} };
  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault(); if (!message.trim()) return;
    const optimistic: ChatMessage = { id: crypto.randomUUID(), name: identity.name, body: message, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), self: true };
    setMessages((prev) => [...prev, optimistic]); setMessage("");
    if (roomId !== "demo" && roomToken) await fetch(`/api/rooms/${roomId}/messages`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${roomToken}` }, body: JSON.stringify({ body: optimistic.body }) }).catch(() => {});
  };
  const upload = async (file?: File) => {
    if (!file || roomId === "demo") { if (file) notify("Join the room connection before uploading"); return; }
    try {
      if (!roomToken) throw new Error("Room authorization is not ready");
      const auth = { Authorization: `Bearer ${roomToken}` };
      const presignResponse = await fetch(`/api/rooms/${roomId}/materials/presign`, {
        method: "POST", headers: { ...auth, "Content-Type": "application/json" },
        body: JSON.stringify({ file_name: file.name, mime_type: file.type, file_size_bytes: file.size }),
      });
      const upload = await presignResponse.json();
      if (!presignResponse.ok) throw new Error(upload.error || "Could not prepare the upload");
      let response: Response;
      if (upload.mode === "s3") {
        response = await fetch(upload.upload_url, { method: upload.method, headers: upload.headers, body: file });
        if (!response.ok) throw new Error("The object storage upload failed");
        response = await fetch(`/api/rooms/${roomId}/materials`, {
          method: "POST", headers: { ...auth, "Content-Type": "application/json" },
          body: JSON.stringify({ storage_key: upload.storage_key, upload_token: upload.upload_token, file_name: file.name.slice(0, 180), mime_type: upload.headers["Content-Type"], file_size_bytes: file.size }),
        });
      } else {
        const form = new FormData(); form.append("file", file);
        response = await fetch(upload.upload_url, { method: upload.method, headers: auth, body: form });
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The material could not be saved");
      setMaterials((prev) => [data.material, ...prev]); setActiveMaterial(data.material); setTab("materials");
      notify(`${file.name} shared with the room`);
      window.dispatchEvent(new CustomEvent("dla:material-uploaded", { detail: data.material }));
      postToEmbedHost({ type: "dla:material-uploaded", detail: data.material });
    } catch (error) { notify(error instanceof Error ? error.message : "Upload failed"); }
  };
  const leave = useCallback(async () => {
    if (roomId !== "demo" && roomToken) await fetch(`/api/rooms/${roomId}/leave`, { method: "POST", headers: { Authorization: `Bearer ${roomToken}` } }).catch(() => {});
    localStream.current?.getTracks().forEach((t) => t.stop()); shareStream.current?.getTracks().forEach((t) => t.stop()); liveKitRoom.current?.disconnect(); setEnded(true);
    const detail = { roomId, externalContextId: "cs101-week3-lab", participantMinutes: Math.round(elapsed / 60) };
    window.dispatchEvent(new CustomEvent("dla:session-ended", { detail }));
    postToEmbedHost({ type: "dla:session-ended", detail });
  }, [roomId, roomToken, liveKitRoom, elapsed]);
  useEffect(() => {
    if (!embedded) return;
    const onHostMessage = (event: MessageEvent) => {
      if (event.source !== window.parent || event.data?.type !== "dla:leave") return;
      try { if (document.referrer && event.origin !== new URL(document.referrer).origin) return; } catch { return; }
      void leave();
    };
    window.addEventListener("message", onHostMessage);
    return () => window.removeEventListener("message", onHostMessage);
  }, [embedded, leave]);
  const showReaction = (emoji: string) => { setReaction(emoji); setShowReactions(false); setTimeout(() => setReaction(""), 2200); };
  const time = `${String(Math.floor(elapsed / 3600)).padStart(2, "0")}:${String(Math.floor(elapsed % 3600 / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;

  if (ended) return <div className="fixed inset-0 z-[110] grid place-items-center bg-[#191b18] p-6 text-white"><div className="max-w-md text-center"><span className="mx-auto grid size-16 place-items-center rounded-2xl bg-[#c8f36a] text-[#191b18]"><Check size={28} /></span><h2 className="mt-6 text-3xl font-extrabold tracking-[-.05em]">That’s a wrap.</h2><p className="mt-3 text-sm leading-relaxed text-white/50">You left CS 101 · Week 3 Lab. Your materials and whiteboard are saved, and this session’s usage has been metered.</p><div className="mt-7 flex justify-center gap-3"><button onClick={() => window.location.reload()} className="rounded-full bg-[#c8f36a] px-5 py-3 text-sm font-bold text-[#191b18]">Rejoin room</button>{onClose && <button onClick={onClose} className="rounded-full border border-white/20 px-5 py-3 text-sm font-semibold">Back to DLA-Meet</button>}</div></div></div>;

  return <motion.div initial={embedded ? false : { opacity: 0, scale: .98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: .98 }} transition={{ duration: .3 }} className={`${embedded ? "fixed inset-0" : "fixed inset-0 z-[100]"} flex flex-col overflow-hidden bg-[#11130f] text-white`}>
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-3 sm:h-16 sm:px-5"><div className="flex min-w-0 items-center gap-3"><Logo light compact /><span className="hidden h-4 w-px bg-white/15 sm:block" /><div className="min-w-0"><div className="flex items-center gap-2"><h1 className="truncate text-xs font-semibold sm:text-sm">CS 101 <span className="text-white/30">/</span> Week 3 Lab</h1><span className="hidden rounded bg-[#c8f36a]/10 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-[#c8f36a] sm:block">Live</span></div><p className="mt-0.5 flex items-center gap-1.5 text-[9px] text-white/35"><span className={`size-1 rounded-full ${connected ? "bg-[#76d99a]" : "bg-[#f2cb62]"}`} />{mediaState === "connected" ? "LiveKit SFU connected · encrypted" : connected ? "Connected · end-to-end encrypted" : "Connecting to demo room…"} <span className="mx-1">·</span> {time}</p></div></div><div className="flex items-center gap-1 sm:gap-2"><button onClick={() => { navigator.clipboard?.writeText(window.location.href); notify("Embedded room URL copied"); }} title="Copy room URL" className="hidden size-8 place-items-center rounded-full text-white/45 hover:bg-white/10 hover:text-white sm:grid"><Copy size={14} /></button><button onClick={() => setShowPeople(!showPeople)} className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[10px] text-white/60 hover:bg-white/10"><Users size={14} /> {people.filter((p) => !p.removed).length + 1}</button><button onClick={() => setShowHostMenu(!showHostMenu)} title="Host controls" className="grid size-8 place-items-center rounded-full text-white/45 hover:bg-white/10 hover:text-white"><MoreHorizontal size={17} /></button><button onClick={leave} className="ml-1 rounded-full bg-[#e7685b] px-3 py-2 text-[10px] font-bold text-white transition hover:bg-[#f0796d] sm:px-4">Leave</button></div></header>

    <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-3 sm:px-5"><nav className="flex gap-1" aria-label="Room tools">{([{ id: "room", label: "Room", icon: LayoutGrid }, { id: "materials", label: "Materials", icon: BookOpen }, { id: "whiteboard", label: "Whiteboard", icon: PenTool }, { id: "chat", label: "Chat", icon: MessageSquare }] as const).map((item) => <button key={item.id} onClick={() => { setTab(item.id); if (item.id === "chat") setUnread(0); }} className={`relative flex items-center gap-1.5 px-3 py-3 text-[10px] font-semibold transition sm:px-4 sm:text-[11px] ${tab === item.id ? "text-[#c8f36a]" : "text-white/40 hover:text-white"}`}><item.icon size={13} />{item.label}{item.id === "chat" && unread > 0 && <span className="grid size-4 place-items-center rounded-full bg-[#c8f36a] text-[8px] font-bold text-[#191b18]">{unread}</span>}{tab === item.id && <motion.span layoutId="room-tab" className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[#c8f36a]" />}</button>)}</nav><div className="hidden items-center gap-2 text-[9px] text-white/30 sm:flex"><ShieldCheck size={12} /> Host controls active</div></div>

    <div className="relative flex min-h-0 flex-1">
      {tab === "room" && <div className="flex min-w-0 flex-1 gap-2.5 p-2.5 sm:gap-4 sm:p-4"><div className="relative min-w-0 flex-1 overflow-hidden rounded-xl border border-white/10 bg-[#24231f]">
        {sharing ? <div className="relative size-full"><video ref={(node) => { if (node && shareStream.current) node.srcObject = shareStream.current; }} autoPlay muted playsInline className="size-full object-contain" /><span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-[#c8f36a] px-2.5 py-1 text-[9px] font-bold text-[#191b18]"><MonitorUp size={11} /> You’re presenting</span></div> : <><div className="paper-grid absolute inset-0 opacity-20" /><div className="absolute -right-16 top-1/4 size-64 rounded-full bg-[#8266ed]/25 blur-3xl" /><div className="relative flex h-full flex-col justify-between p-5 sm:p-8 lg:p-10"><div className="flex items-center justify-between"><span className="text-[8px] font-bold tracking-[.17em] text-[#c8f36a] sm:text-[10px]">{slide.eyebrow}</span><span className="rounded-full border border-white/15 px-2 py-1 text-[8px] text-white/40">Slide 4 of 12</span></div><div><h2 className="whitespace-pre-line text-[clamp(2rem,5vw,4.8rem)] font-extrabold leading-[.94] tracking-[-.065em]">{slide.title}</h2><p className="mt-3 text-[10px] text-white/45 sm:text-sm">{slide.subtitle}</p></div><div className="flex items-end justify-between gap-3"><div className="hidden flex-wrap gap-1.5 sm:flex">{slide.points.map((point) => <span key={point} className="rounded-full border border-white/15 px-2.5 py-1 text-[8px] text-white/45">{point}</span>)}</div><div className={`relative ml-auto h-20 w-28 shrink-0 overflow-hidden rounded-xl border-2 sm:h-32 sm:w-44 ${speaking ? "border-[#c8f36a]" : "border-white/20"}`}>{camOn ? <video ref={localVideo} autoPlay muted playsInline className="size-full -scale-x-100 object-cover" /> : <Image src="/images/maya.svg" alt={identity.name} fill className="object-cover" sizes="176px" />}<span className="absolute bottom-1.5 left-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[8px] font-semibold">You {speaking && "· speaking"}</span></div></div></div></>}
      </div><div className="hidden w-[160px] shrink-0 flex-col gap-2.5 sm:flex lg:w-[200px]">{remoteParticipants.map((participant) => <LiveParticipantTile key={participant.identity} participant={participant} />)}{people.filter((p) => !p.removed).slice(1).map((person) => <button key={person.id} onClick={() => { setPeople((prev) => prev.map((p) => p.id === person.id ? { ...p, spotlight: !p.spotlight } : p)); notify(person.spotlight ? `${person.name} removed from spotlight` : `${person.name} spotlighted for everyone`); }} className={`group relative min-h-0 flex-1 overflow-hidden rounded-xl border-2 bg-[#292b26] text-left transition hover:-translate-y-0.5 ${person.spotlight ? "border-[#c8f36a]" : "border-transparent"}`}><Image src={person.image} alt={person.name} fill className="object-cover transition duration-500 group-hover:scale-105" sizes="200px" /><div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" /><span className="absolute bottom-2 left-2 flex items-center gap-1.5 text-[9px] font-semibold">{person.name.split(" ")[0]}{person.muted ? <MicOff size={10} /> : <Mic size={10} className="text-[#c8f36a]" />}</span>{person.hand && <span className="absolute right-2 top-2 grid size-5 place-items-center rounded-full bg-[#f2d277] text-[10px]">✋</span>}{person.spotlight && <Sparkles size={12} className="absolute right-2 top-2 text-[#c8f36a]" />}</button>)}</div></div>}

      {tab === "materials" && <div className="flex min-h-0 w-full"><aside className="hidden w-[260px] shrink-0 flex-col border-r border-white/10 bg-[#171915] sm:flex"><div className="flex items-center justify-between p-4"><div><h2 className="text-xs font-bold">Study materials</h2><p className="mt-1 text-[9px] text-white/35">Shared with everyone in the room</p></div><button onClick={() => fileInput.current?.click()} className="grid size-8 place-items-center rounded-lg bg-[#c8f36a] text-[#191b18]"><Upload size={14} /></button></div><div className="meeting-scroll flex-1 space-y-1.5 overflow-y-auto p-2">{materials.map((material) => <button key={material.id} onClick={() => setActiveMaterial(material)} className={`flex w-full items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${activeMaterial?.id === material.id ? "border-[#c8f36a]/40 bg-[#c8f36a]/10" : "border-transparent hover:bg-white/5"}`}><span className={`grid size-9 shrink-0 place-items-center rounded-lg ${material.isPinned ? "bg-[#c8f36a] text-[#191b18]" : "bg-white/10 text-white/60"}`}><FileText size={15} /></span><span className="min-w-0"><span className="block truncate text-[10px] font-semibold">{material.fileName}</span><span className="mt-1 block text-[8px] text-white/35">{(material.fileSizeBytes / 1024 / 1024).toFixed(1)} MB {material.isPinned && "· Pinned"}</span></span></button>)}{!materials.length && demoMaterials.map((m) => <div key={m.id} className="flex items-center gap-2.5 rounded-xl p-2.5 text-white/50"><FileText size={16} /><span className="text-[10px]">{m.name}</span></div>)}</div><div className="border-t border-white/10 p-3"><button onClick={() => fileInput.current?.click()} className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/20 py-3 text-[10px] font-semibold text-white/50 transition hover:border-[#c8f36a] hover:text-[#c8f36a]"><Upload size={13} /> Upload a file</button><p className="mt-2 text-center text-[8px] text-white/25">PDF, slides, or docs · up to 50 MB</p></div></aside><div className="min-w-0 flex-1"><MaterialViewer material={activeMaterial} materials={materials} onSelect={setActiveMaterial} roomToken={roomToken} /></div><button onClick={() => fileInput.current?.click()} className="absolute bottom-20 right-4 grid size-10 place-items-center rounded-full bg-[#c8f36a] text-[#191b18] shadow-lg sm:hidden"><Upload size={17} /></button></div>}

      {tab === "whiteboard" && <div className="min-h-0 w-full p-2 sm:p-4"><div className="h-full overflow-hidden rounded-xl"><Whiteboard roomId={roomId} roomToken={roomToken} /></div></div>}

      {tab === "chat" && <div className="flex min-h-0 w-full"><div className="hidden flex-1 grid-cols-2 grid-rows-2 gap-2.5 p-3 md:grid">{people.slice(0, 4).map((person) => <div key={person.id} className="relative overflow-hidden rounded-xl bg-[#292b26]"><Image src={person.image} alt={person.name} fill className="object-cover" sizes="300px" /><span className="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-1 text-[9px]">{person.name}</span></div>)}</div><aside className="flex w-full flex-col border-l border-white/10 bg-[#181a16] md:w-[350px]"><div className="border-b border-white/10 p-4"><div className="flex items-center justify-between"><h2 className="text-sm font-bold">Room chat</h2><span className="rounded-full bg-white/5 px-2 py-1 text-[8px] text-white/40">Everyone</span></div><label className="mt-3 flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2"><Search size={12} className="text-white/30" /><input value={chatSearch} onChange={(e) => setChatSearch(e.target.value)} placeholder="Search messages" className="w-full bg-transparent text-[10px] outline-none placeholder:text-white/25" /></label></div><div className="meeting-scroll flex-1 space-y-5 overflow-y-auto p-4">{messages.filter((m) => m.body.toLowerCase().includes(chatSearch.toLowerCase())).map((m) => <div key={m.id} className={`flex gap-2.5 ${m.self ? "flex-row-reverse" : ""}`}><Image src={m.self ? "/images/maya.svg" : people.find((p) => p.name === m.name)?.image || "/images/noah.svg"} alt="" width={28} height={28} className="size-7 rounded-full object-cover" /><div className={`max-w-[80%] ${m.self ? "text-right" : ""}`}><p className="text-[9px] font-semibold">{m.name} <span className="ml-1 font-normal text-white/25">{m.time}</span></p><p className={`mt-1.5 inline-block rounded-xl px-3 py-2 text-left text-[11px] leading-relaxed ${m.self ? "bg-[#c8f36a] text-[#191b18]" : "bg-white/[.07] text-white/75"}`}>{m.body}</p></div></div>)}<div ref={chatEnd} /></div><form onSubmit={sendMessage} className="border-t border-white/10 p-3"><div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 focus-within:border-[#c8f36a]/50"><input value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Message everyone…" className="min-w-0 flex-1 bg-transparent text-[11px] outline-none placeholder:text-white/25" /><button type="submit" className="text-[#c8f36a]"><Send size={14} /></button></div></form></aside></div>}

      <AnimatePresence>{showPeople && <motion.aside initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="absolute bottom-0 right-0 top-0 z-20 w-[290px] border-l border-white/10 bg-[#1b1d18] p-4 shadow-2xl"><div className="flex items-center justify-between"><h2 className="text-sm font-bold">In this room <span className="ml-1 text-white/30">{people.filter((p) => !p.removed).length + 1}</span></h2><button onClick={() => setShowPeople(false)}><X size={16} /></button></div><p className="mt-1 text-[9px] text-white/35">{identity.role === "host" ? "You’re hosting this session" : `You’re joining as ${identity.role}`}</p><div className="mt-5 space-y-1.5">{[{ id: "you", name: `${identity.name} (you)`, role: identity.role.charAt(0).toUpperCase() + identity.role.slice(1), image: "/images/maya.svg" }, ...people.filter((p) => !p.removed)].map((person) => <div key={person.id} className="flex items-center gap-2.5 rounded-xl p-2 hover:bg-white/5"><Image src={person.image} alt="" width={32} height={32} className="size-8 rounded-full object-cover" /><div className="flex-1"><p className="text-[10px] font-semibold">{person.name}</p><p className="text-[8px] text-white/35">{person.role}</p></div>{"hand" in person && person.hand && <Hand size={12} className="text-[#f2d277]" />}{person.id !== "you" && <button title={`Remove ${person.name}`} onClick={() => { setPeople((prev) => prev.map((p) => p.id === person.id ? { ...p, removed: true } : p)); notify(`${person.name} removed from the room`); }} className="text-white/25 hover:text-[#ee8465]"><X size={12} /></button>}</div>)}</div><button onClick={() => { setPeople((prev) => prev.map((p) => ({ ...p, muted: true }))); notify("Everyone is muted"); }} className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 py-2.5 text-[10px] font-semibold hover:bg-white/5"><MicOff size={13} /> Mute everyone</button></motion.aside>}</AnimatePresence>

      <AnimatePresence>{showHostMenu && <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="absolute right-3 top-2 z-30 w-64 rounded-2xl border border-white/10 bg-[#252820] p-2 shadow-2xl"><p className="px-3 py-2 text-[9px] font-bold uppercase tracking-wider text-white/35">Host controls</p>{[{ icon: MicOff, label: "Mute all participants", action: () => { setPeople((prev) => prev.map((p) => ({ ...p, muted: true }))); notify("All participants muted"); } }, { icon: Sparkles, label: "Spotlight active speaker", action: () => { setPeople((prev) => prev.map((p) => ({ ...p, spotlight: p.id === "noah" }))); notify("Noah is now spotlighted"); } }, { icon: shareLocked ? LockKeyhole : ScreenShare, label: shareLocked ? "Unlock screen sharing" : "Lock screen sharing", action: () => { setShareLocked(!shareLocked); notify(shareLocked ? "Screen sharing unlocked" : "Only hosts can share now"); } }, { icon: Users, label: "Manage participants", action: () => setShowPeople(true) }].map((item) => <button key={item.label} onClick={() => { item.action(); setShowHostMenu(false); }} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[10px] text-white/70 hover:bg-white/10 hover:text-white"><item.icon size={14} />{item.label}</button>)}</motion.div>}</AnimatePresence>

      <AnimatePresence>{showSettings && <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="absolute bottom-3 right-3 z-30 w-[290px] rounded-2xl border border-white/10 bg-[#252820] p-4 shadow-2xl"><div className="flex items-center justify-between"><h3 className="text-xs font-bold">Audio & video</h3><button onClick={() => setShowSettings(false)}><X size={14} /></button></div><label className="mt-4 block text-[9px] font-semibold text-white/45">Microphone<select value={audioInput} onChange={(e) => setAudioInput(e.target.value)} className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#191b18] px-2.5 py-2 text-[10px] text-white outline-none"><option value="">System default</option>{devices.filter((d) => d.kind === "audioinput").map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Microphone ${i + 1}`}</option>)}</select></label><label className="mt-3 block text-[9px] font-semibold text-white/45">Camera<select value={videoInput} onChange={(e) => setVideoInput(e.target.value)} className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#191b18] px-2.5 py-2 text-[10px] text-white outline-none"><option value="">System default</option>{devices.filter((d) => d.kind === "videoinput").map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Camera ${i + 1}`}</option>)}</select></label><button onClick={() => notify("Playing a short test sound")} className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-white/10 py-2 text-[10px] font-semibold"><Volume2 size={13} /> Test speaker</button></motion.div>}</AnimatePresence>
    </div>

    <div className="relative flex h-[76px] shrink-0 items-center justify-between border-t border-white/10 bg-[#151713] px-3 sm:h-[84px] sm:px-6"><div className="hidden w-40 items-center gap-2 text-[9px] text-white/35 sm:flex"><span className="size-1.5 rounded-full bg-[#76d99a]" /> Excellent connection</div><div className="mx-auto flex items-center gap-1.5 sm:gap-2.5"><ControlButton label={micOn ? "Mute microphone" : "Unmute microphone"} active={micOn} onClick={toggleMic} icon={micOn ? Mic : MicOff} /><ControlButton label={camOn ? "Turn camera off" : "Turn camera on"} active={camOn} onClick={toggleCam} icon={Video} /><ControlButton label={sharing ? "Stop sharing" : "Share screen"} active={sharing} onClick={toggleShare} icon={ScreenShare} /><ControlButton label="Raise hand" active={handRaised} onClick={() => { setHandRaised(!handRaised); notify(handRaised ? "Hand lowered" : "Your hand is raised"); }} icon={Hand} /><div className="relative"><ControlButton label="Send a reaction" onClick={() => setShowReactions(!showReactions)} icon={Smile} /><AnimatePresence>{showReactions && <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="absolute bottom-full left-1/2 mb-3 flex -translate-x-1/2 gap-1 rounded-full border border-white/10 bg-[#292c25] p-2 shadow-xl">{["👏", "❤️", "😂", "🎉", "👍", "💡"].map((emoji) => <button key={emoji} onClick={() => showReaction(emoji)} className="grid size-8 place-items-center rounded-full text-lg transition hover:scale-125 hover:bg-white/10">{emoji}</button>)}</motion.div>}</AnimatePresence></div><ControlButton label="Device settings" onClick={openSettings} icon={Settings2} /><button onClick={leave} aria-label="Leave meeting" className="mx-1 grid size-10 place-items-center rounded-full bg-[#e7685b] text-white transition hover:bg-[#f0796d] sm:size-12"><PhoneOff size={17} /></button></div><div className="hidden w-40 items-center justify-end gap-2 text-[9px] text-white/35 sm:flex"><Captions size={15} /><button title="Toggle captions" onClick={() => notify("Live captions are ready — audio will appear here")}><Captions size={15} /></button><button title="Full screen" onClick={() => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()}><Maximize size={14} /></button></div></div>

    <AnimatePresence>{reaction && <motion.div initial={{ opacity: 0, y: 30, scale: .6 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -80, scale: 1.3 }} transition={{ duration: .5 }} className="pointer-events-none absolute bottom-28 left-1/2 z-40 -translate-x-1/2 text-6xl drop-shadow-2xl">{reaction}</motion.div>}{toast && <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="pointer-events-none absolute bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-white/10 bg-[#30342a] px-4 py-2.5 text-[10px] font-medium text-white shadow-xl"><Check size={12} className="text-[#c8f36a]" />{toast}</motion.div>}</AnimatePresence>
    <input ref={fileInput} type="file" accept=".pdf,.ppt,.pptx,.key,.doc,.docx,.txt" className="hidden" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
  </motion.div>;
}

function ControlButton({ label, icon: Icon, active = false, onClick }: { label: string; icon: typeof Mic; active?: boolean; onClick: () => void }) {
  return <button title={label} aria-label={label} onClick={onClick} className={`grid size-9 place-items-center rounded-full border transition duration-200 sm:size-11 ${active ? "border-[#c8f36a]/40 bg-[#c8f36a] text-[#191b18]" : "border-white/10 bg-white/[.06] text-white/70 hover:bg-white/15 hover:text-white"}`}><Icon size={16} /></button>;
}
