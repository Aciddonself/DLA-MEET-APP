"use client";

import { Track, type RemoteParticipant, type RemoteTrack } from "livekit-client";
import { Mic, MicOff } from "lucide-react";
import { useEffect, useRef } from "react";

export function LiveParticipantTile({ participant }: { participant: RemoteParticipant }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const publication = participant.getTrackPublication(Track.Source.Camera) || participant.getTrackPublication(Track.Source.ScreenShare);
  const track = publication?.track as RemoteTrack | undefined;
  const audioPublication = participant.getTrackPublication(Track.Source.Microphone);
  useEffect(() => {
    const element = videoRef.current; if (!element || !track) return;
    track.attach(element); return () => { track.detach(element); };
  }, [track]);
  return <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl border border-white/10 bg-[#292b26]">
    {track ? <video ref={videoRef} autoPlay playsInline className="size-full object-cover" /> : <div className="grid size-full place-items-center text-sm font-bold text-white/40">{participant.name?.slice(0, 2) || participant.identity.slice(0, 2)}</div>}
    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
    <span className="absolute bottom-2 left-2 flex items-center gap-1.5 text-[9px] font-semibold text-white">{participant.name || participant.identity}{audioPublication?.isMuted !== false && <MicOff size={10} />}{audioPublication?.isMuted === false && <Mic size={10} className="text-[#c8f36a]" />}</span>
  </div>;
}
