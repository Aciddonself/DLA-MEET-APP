"use client";

import { Room, RoomEvent, Track, type RemoteParticipant } from "livekit-client";
import { useCallback, useEffect, useRef, useState } from "react";

export function useLiveKit({ url, token, iceServers, onActiveSpeakers }: { url?: string | null; token?: string | null; iceServers?: RTCIceServer[]; onActiveSpeakers?: (ids: string[]) => void }) {
  const roomRef = useRef<Room | null>(null);
  const callback = useRef(onActiveSpeakers);
  useEffect(() => { callback.current = onActiveSpeakers; }, [onActiveSpeakers]);
  const [participants, setParticipants] = useState<RemoteParticipant[]>([]);
  const [state, setState] = useState<"idle" | "connecting" | "connected" | "error">("idle");

  useEffect(() => {
    if (!url || !token) return;
    let cancelled = false;
    const room = new Room({ adaptiveStream: true, dynacast: true });
    roomRef.current = room;
    const connectingFrame = requestAnimationFrame(() => { if (!cancelled) setState("connecting"); });
    const refresh = () => setParticipants([...room.remoteParticipants.values()]);
    room.on(RoomEvent.ParticipantConnected, refresh);
    room.on(RoomEvent.ParticipantDisconnected, refresh);
    room.on(RoomEvent.TrackSubscribed, refresh);
    room.on(RoomEvent.TrackUnsubscribed, refresh);
    room.on(RoomEvent.TrackMuted, refresh);
    room.on(RoomEvent.TrackUnmuted, refresh);
    room.on(RoomEvent.ActiveSpeakersChanged, (speakers) => callback.current?.(speakers.map((p) => p.identity)));
    room.on(RoomEvent.Disconnected, () => setState("idle"));
    room.connect(url, token, iceServers?.length ? { rtcConfig: { iceServers } } : undefined).then(() => { if (!cancelled) { setState("connected"); refresh(); } }).catch((error) => { console.error("LiveKit connection failed", error); if (!cancelled) setState("error"); });
    return () => { cancelled = true; cancelAnimationFrame(connectingFrame); room.disconnect(); roomRef.current = null; };
  }, [url, token, iceServers]);

  const publishTrack = useCallback(async (track: MediaStreamTrack, source?: Track.Source) => {
    const room = roomRef.current; if (!room || room.state !== "connected") return;
    try { await room.localParticipant.publishTrack(track, source ? { source } : undefined); } catch (error) { console.error("Track publish failed", error); }
  }, []);
  const setTrackEnabled = useCallback(async (source: Track.Source, enabled: boolean) => {
    const room = roomRef.current; if (!room) return;
    try {
      if (source === Track.Source.Camera) await room.localParticipant.setTrackEnabled(Track.Source.Camera, enabled);
      else if (source === Track.Source.Microphone) await room.localParticipant.setTrackEnabled(Track.Source.Microphone, enabled);
      else if (source === Track.Source.ScreenShare) await room.localParticipant.setTrackEnabled(Track.Source.ScreenShare, enabled);
    } catch (error) { console.error("Track toggle failed", error); }
  }, []);
  return { participants, state, publishTrack, setTrackEnabled, room: roomRef };
}
