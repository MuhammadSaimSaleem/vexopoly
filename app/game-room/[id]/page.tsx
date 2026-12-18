// app/game/[id]/page.tsx  (server component)
import MonopolyBoard from "@/components/ui/custom/MonopolyBoard";
import { Suspense } from "react";


async function GameRoomInner({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return <MonopolyBoard roomId={id}/>
}

export default function GameRoom({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <div className="h-screen bg-accent-foreground px-4 py-12">
        <GameRoomInner params={params} />
      </div>
    </Suspense>
  );
}