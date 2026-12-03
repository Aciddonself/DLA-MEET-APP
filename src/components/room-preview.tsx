"use client";

import { ArrowUpRight, BookOpen, Captions, ChevronDown, Hand, LayoutGrid, Lock, MessageSquare, Mic, MicOff, MoreHorizontal, PenTool, PhoneOff, ScreenShare, Send, Settings2, Smile, Users, Video, Volume2 } from "lucide-react";
import Image from "next/image";
import { participants, slide } from "@/lib/demo-data";
import { Logo } from "@/components/logo";

export function RoomPreview({ onLaunch }: { onLaunch: () => void }) {
  return <div className="relative mx-auto mt-14 max-w-[1180px] sm:mt-16">
    <div className="float-card absolute -left-4 top-24 z-20 hidden rounded-2xl border border-black/10 bg-[#fbfaf6] px-4 py-3 shadow-xl md:block">
      <div className="flex items-center gap-3"><span className="grid size-8 place-items-center rounded-full bg-[#e9f9c9]"><Hand size={15} /></span><div><p className="text-xs font-bold">Noah raised a hand</p><p className="text-[10px] text-[#777a71]">Just now · CS 101</p></div></div>
    </div>
    <div className="absolute -right-5 top-[-22px] z-20 hidden rotate-3 items-center gap-2 rounded-full border border-black/10 bg-[#c8f36a] px-4 py-2 text-xs font-bold shadow-lg md:flex"><span className="size-1.5 rounded-full bg-[#191b18]" /> No links. Just embedded.</div>
    <button onClick={onLaunch} aria-label="Open interactive meeting demo" className="group relative block w-full overflow-hidden rounded-[22px] border border-white/10 bg-[#151714] p-2 text-left shadow-[0_35px_90px_-25px_rgba(25,27,24,.45)] transition duration-500 hover:-translate-y-1 hover:shadow-[0_45px_110px_-25px_rgba(25,27,24,.55)] sm:rounded-[28px] sm:p-3">
      <div className="overflow-hidden rounded-[16px] border border-white/10 sm:rounded-[20px]">
        <div className="flex h-12 items-center justify-between border-b border-white/10 px-3 sm:h-14 sm:px-5">
          <div className="flex items-center gap-3 sm:gap-5"><Logo light compact /><span className="hidden h-4 w-px bg-white/15 sm:block" /><span className="text-[11px] font-semibold text-white sm:text-xs">CS 101 <span className="mx-1 text-white/30">/</span> Week 3 Lab</span><span className="flex items-center gap-1.5 rounded-full bg-[#c8f36a]/10 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-[#c8f36a]"><span className="live-dot size-1.5 rounded-full bg-[#c8f36a]" /> Live</span></div>
          <div className="flex items-center gap-3 text-white/60"><span className="hidden text-[10px] sm:block">24:18</span><Lock size={12} /><Settings2 size={14} /></div>
        </div>
        <div className="flex h-[370px] sm:h-[450px]">
          <div className="flex min-w-0 flex-1 flex-col p-2.5 sm:p-4">
            <div className="mb-2.5 flex items-center justify-between px-1"><div className="flex gap-1 text-[10px] font-semibold"><span className="rounded-md bg-white/10 px-2.5 py-1.5 text-white">Room</span><span className="rounded-md px-2.5 py-1.5 text-white/40">Materials</span><span className="rounded-md px-2.5 py-1.5 text-white/40">Whiteboard</span></div><LayoutGrid size={13} className="text-white/50" /></div>
            <div className="flex min-h-0 flex-1 gap-2.5">
              <div className="relative min-w-0 flex-1 overflow-hidden rounded-xl bg-[#24231f]">
                <div className="absolute inset-0 opacity-30" style={{ backgroundImage: "radial-gradient(#c8f36a 0.7px, transparent .7px)", backgroundSize: "14px 14px" }} />
                <div className="relative flex h-full flex-col justify-between p-4 sm:p-7">
                  <div className="flex items-center justify-between"><span className="text-[7px] font-bold tracking-[.18em] text-[#c8f36a] sm:text-[9px]">{slide.eyebrow}</span><span className="rounded-full border border-white/15 px-2 py-1 text-[7px] text-white/50 sm:text-[8px]">12 / 18</span></div>
                  <div><h3 className="whitespace-pre-line text-[27px] font-extrabold leading-[.98] tracking-[-.055em] text-[#f8f7f0] sm:text-[44px]">{slide.title}</h3><p className="mt-2 text-[8px] text-white/50 sm:mt-3 sm:text-[10px]">{slide.subtitle}</p></div>
                  <div className="flex items-end justify-between"><div className="hidden gap-1.5 sm:flex">{slide.points.map((point, i) => <span key={point} className={`rounded-full px-2.5 py-1 text-[7px] ${i === 0 ? "bg-[#c8f36a] text-[#191b18]" : "border border-white/15 text-white/50"}`}>{point}</span>)}</div><div className="relative ml-auto h-16 w-20 overflow-hidden rounded-lg border-2 border-[#c8f36a] sm:h-24 sm:w-32"><Image src="/images/maya.jpg" alt="Maya presenting" fill className="object-cover" sizes="128px" /><span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 py-0.5 text-[6px] font-semibold text-white sm:text-[7px]">Maya · presenting</span></div></div>
                </div>
                <div className="absolute -right-8 top-1/3 size-32 rounded-full bg-[#8266ed]/50 blur-2xl" />
              </div>
              <div className="hidden w-[27%] shrink-0 flex-col gap-2.5 sm:flex">
                {participants.slice(1).map((person) => <div key={person.id} className="group/tile relative flex-1 overflow-hidden rounded-xl bg-[#30322d]">
                  <Image src={person.image} alt={person.name} fill className="object-cover transition duration-500 group-hover/tile:scale-105" sizes="150px" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                  <span className="absolute bottom-2 left-2 flex items-center gap-1.5 text-[8px] font-semibold text-white">{person.name.split(" ")[0]} {person.muted && <MicOff size={9} />}</span>
                  {person.hand && <span className="absolute right-2 top-2 grid size-5 place-items-center rounded-full bg-[#f6d56f] text-[9px]">✋</span>}
                </div>)}
              </div>
            </div>
          </div>
          <div className="hidden w-[250px] shrink-0 flex-col border-l border-black/10 bg-[#f8f7f1] text-[#191b18] md:flex">
            <div className="flex items-center justify-between border-b border-black/10 px-4 py-4"><span className="text-xs font-bold">In-room chat</span><MessageSquare size={14} className="text-[#777a71]" /></div>
            <div className="flex-1 space-y-4 overflow-hidden p-4">
              <div className="text-center text-[8px] font-medium text-[#999c92]">Today</div>
              {[{ name: "Noah", text: "The accessibility audit was such a useful exercise.", img: "noah", time: "10:24" }, { name: "Maya", text: "Right? Let’s build on that in today’s critique.", img: "maya", time: "10:25" }, { name: "Amara", text: "I added my interview notes to the materials ↗", img: "amara", time: "10:27" }].map((message) => <div key={message.name} className="flex gap-2.5"><Image src={`/images/${message.img}.jpg`} alt="" width={24} height={24} className="size-6 rounded-full object-cover" /><div><p className="text-[9px] font-bold">{message.name} <span className="ml-1 font-normal text-[#999c92]">{message.time}</span></p><p className="mt-1 text-[9px] leading-relaxed text-[#686b62]">{message.text}</p></div></div>)}
            </div>
            <div className="p-3"><div className="flex items-center justify-between rounded-lg border border-black/10 bg-white px-3 py-2.5 text-[9px] text-[#999c92]">Message everyone…<Send size={12} /></div></div>
          </div>
        </div>
        <div className="flex h-[62px] items-center justify-between border-t border-white/10 px-3 sm:h-[70px] sm:px-6">
          <div className="hidden items-center gap-2 text-[9px] text-white/45 sm:flex"><span className="size-1.5 rounded-full bg-[#76d99a]" /> Excellent connection</div>
          <div className="mx-auto flex items-center gap-1.5 sm:gap-2.5">
            <span className="grid size-8 place-items-center rounded-full bg-white/10 text-white sm:size-9"><Mic size={14} /></span>
            <span className="grid size-8 place-items-center rounded-full bg-white/10 text-white sm:size-9"><Video size={14} /></span>
            <span className="grid size-8 place-items-center rounded-full bg-white/10 text-white sm:size-9"><ScreenShare size={14} /></span>
            <span className="hidden size-8 place-items-center rounded-full bg-white/10 text-white sm:grid sm:size-9"><Hand size={14} /></span>
            <span className="hidden size-8 place-items-center rounded-full bg-white/10 text-white sm:grid sm:size-9"><Smile size={14} /></span>
            <span className="mx-1 grid size-9 place-items-center rounded-full bg-[#ed6a5d] text-white sm:size-10"><PhoneOff size={15} /></span>
          </div>
          <div className="hidden items-center gap-2 text-white/45 sm:flex"><Captions size={15} /><Users size={15} /><MoreHorizontal size={16} /></div>
        </div>
      </div>
      <span className="absolute inset-0 grid place-items-center bg-[#191b18]/0 opacity-0 transition duration-300 group-hover:bg-[#191b18]/20 group-hover:opacity-100"><span className="flex translate-y-3 items-center gap-2 rounded-full bg-[#c8f36a] px-6 py-3.5 text-sm font-bold text-[#191b18] shadow-xl transition duration-300 group-hover:translate-y-0">Step inside the room <ArrowUpRight size={16} /></span></span>
    </button>
    <div className="mx-auto mt-5 flex max-w-lg items-center justify-center gap-2 text-center text-xs text-[#777a71]"><Volume2 size={13} /><span>This is a live, interactive workspace. Make yourself at home.</span></div>
  </div>;
}
