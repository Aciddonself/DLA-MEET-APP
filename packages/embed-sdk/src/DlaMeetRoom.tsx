"use client";

import { createElement, useEffect, useState } from "react";

export type DlaMeetRoomProps = {
  serverUrl: string;
  token: string;
  theme?: "light" | "dark";
  className?: string;
  style?: React.CSSProperties;
  onParticipantJoined?: (event: CustomEvent) => void;
  onMaterialUploaded?: (event: CustomEvent) => void;
  onSessionEnded?: (event: CustomEvent) => void;
};

declare global {
  interface HTMLElementTagNameMap { "dla-meet-room": HTMLElement }
  namespace JSX { interface IntrinsicElements { "dla-meet-room": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> } }
}

export function DlaMeetRoom({ serverUrl, token, theme = "dark", className, style, onParticipantJoined, onMaterialUploaded, onSessionEnded }: DlaMeetRoomProps) {
  const [element, setElement] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!document.querySelector('script[data-dla-sdk]')) {
      const script = document.createElement("script"); script.src = `${serverUrl}/dla-meet.js`; script.dataset.dlaSdk = "true"; document.head.appendChild(script);
    }
    if (!element) return;
    element.setAttribute("server-url", serverUrl); element.setAttribute("token", token); element.setAttribute("theme", theme);
    const joined = (e: Event) => onParticipantJoined?.(e as CustomEvent);
    const uploaded = (e: Event) => onMaterialUploaded?.(e as CustomEvent);
    const ended = (e: Event) => onSessionEnded?.(e as CustomEvent);
    element.addEventListener("dla:participant-joined", joined); element.addEventListener("dla:material-uploaded", uploaded); element.addEventListener("dla:session-ended", ended);
    return () => { element.removeEventListener("dla:participant-joined", joined); element.removeEventListener("dla:material-uploaded", uploaded); element.removeEventListener("dla:session-ended", ended); };
  }, [element, serverUrl, token, theme, onParticipantJoined, onMaterialUploaded, onSessionEnded]);
  return createElement("dla-meet-room", { ref: setElement, className, style: { width: "100%", height: "100%", minHeight: 480, ...style } });
}
