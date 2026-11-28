import { redirect } from "next/navigation";
import { AuthStatusModal } from "../../components/auth/auth-status-modal";
import { auth } from "../../lib/auth";
import { ChatClient } from "./chat-client";

export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  const { status, q } = await searchParams;

  return (
    <main className="relative h-screen overflow-hidden bg-canvas text-ink">
      <AuthStatusModal status={status} />
      <ChatClient
        email={session.user.email}
        name={session.user.name}
        image={session.user.image}
        initialPrompt={q?.slice(0, 2000)}
      />
    </main>
  );
}
