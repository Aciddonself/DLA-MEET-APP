import { MeetingRoom } from "@/components/meeting-room";

export default async function EmbeddedRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MeetingRoom embedded />;
}
