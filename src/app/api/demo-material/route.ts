import { NextResponse } from "next/server";

export async function GET() {
  return new Response(`<!doctype html><html><body style="margin:0;background:#faf9f4;font-family:system-ui;display:grid;place-items:center;height:100vh"><div style="width:700px;height:460px;background:#181a17;color:white;padding:64px;border-radius:24px"><p style="color:#c7f36b;letter-spacing:.15em;font-size:12px">CS 101 · DESIGN THINKING</p><h1 style="font-size:64px;line-height:1;letter-spacing:-.05em">Designing for<br>everyone.</h1><p style="color:#b9bcb5">Good design includes. Great design belongs.</p></div></body></html>`, { headers: { "Content-Type": "text/html" } });
}
