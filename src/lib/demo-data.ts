export const DEMO_API_KEY = "dla_demo_org_key_change_me";
export const DEMO_ORG_SLUG = "northstar-academy";
export const DEMO_ROOM_CONTEXT = "cs101-week3-lab";

export const participants = [
  { id: "maya", name: "Maya Chen", role: "Host", image: "/images/maya.jpg", muted: false, hand: false, color: "#d8c7ff", speaking: true },
  { id: "noah", name: "Noah Williams", role: "Student", image: "/images/noah.jpg", muted: true, hand: true, color: "#ffd7b5", speaking: false },
  { id: "amara", name: "Amara Okafor", role: "Student", image: "/images/amara.jpg", muted: true, hand: false, color: "#bfe7d0", speaking: false },
  { id: "ethan", name: "Ethan Park", role: "Student", image: "/images/ethan.jpg", muted: false, hand: false, color: "#c5dcff", speaking: false },
];

export const demoMaterials = [
  { id: "material-1", name: "Human-centered design.pdf", type: "PDF", size: "2.4 MB", pages: 12, pinned: true, url: "" },
  { id: "material-2", name: "Research synthesis.key", type: "Slides", size: "8.1 MB", pages: 18, pinned: false, url: "" },
  { id: "material-3", name: "Lab instructions.docx", type: "Doc", size: "184 KB", pages: 4, pinned: false, url: "" },
];

export const demoMessages = [
  { id: "m1", name: "Noah Williams", body: "The accessibility audit was such a useful exercise.", time: "10:24 AM", self: false },
  { id: "m2", name: "Maya Chen", body: "Right? Let’s build on that in today’s critique.", time: "10:25 AM", self: true },
  { id: "m3", name: "Amara Okafor", body: "I added my interview notes to the materials ↗", time: "10:27 AM", self: false },
];

export const slide = {
  eyebrow: "CS 101 · DESIGN THINKING",
  title: "Designing for\neveryone.",
  subtitle: "Good design includes. Great design belongs.",
  points: ["Observe before you assume", "Build with, not just for", "Test the edges, not the average"],
};

export function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
