import { Icon } from "./icons";
import { MarkdownMessage } from "./markdown-message";
import type { Message } from "./types";

export function MessageList({ messages }: { messages: Message[] }) {
  const isEmptyChat =
    messages.length === 0 ||
    (messages.length === 1 && messages[0].id === "welcome");

  if (isEmptyChat) {
    return <div className="relative flex min-h-0 flex-1" />;
  }

  const visibleMessages = messages.filter((message) => message.id !== "welcome");

  return (
    <div className="relative mx-auto min-h-0 w-full max-w-3xl flex-1 space-y-6 overflow-y-auto overscroll-contain px-4 py-6 sm:px-6">
      {visibleMessages.map((message, index) => {
        const previous = visibleMessages[index - 1];
        const hadAttachment = message.role === "assistant" && Boolean(previous?.attachmentName);

        return (
          <article
            key={message.id}
            className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`rounded-2xl border px-4 py-3 ${
                message.role === "user"
                  ? "max-w-[88%] border-transparent bg-hover text-foreground sm:max-w-[76%]"
                  : "w-full border-transparent bg-transparent px-1 text-foreground"
              }`}
            >
              {message.role === "assistant" ? (
                message.content ? (
                  <MarkdownMessage content={message.content} />
                ) : (
                  <p className="flex items-center gap-2 text-sm text-muted">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
                    {hadAttachment ? "กำลังอ่านเอกสารและค้นหาส่วนที่เกี่ยวข้อง…" : "กำลังคิด…"}
                  </p>
                )
              ) : (
                <>
                  {message.attachmentName ? (
                    <p className="mb-2 inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-muted">
                      <Icon name="file" className="h-3.5 w-3.5" />
                      {message.attachmentName}
                    </p>
                  ) : null}
                  <p className="whitespace-pre-wrap text-[15px] leading-7 text-foreground">
                    {message.content}
                  </p>
                </>
              )}

              {message.sources?.length ? (
                <div className="mt-4 grid gap-2">
                  <p className="text-xs font-medium text-muted">แหล่งอ้างอิงจากเอกสาร</p>
                  {message.sources.map((source) => (
                    <details
                      key={`${source.fileName}-${source.chunkIndex}`}
                      className="group rounded-xl border border-border bg-surface px-3 py-2 text-sm"
                    >
                      <summary className="flex cursor-pointer list-none items-center gap-2 text-ink">
                        <Icon name="file" className="h-3.5 w-3.5 text-accent" />
                        <span className="truncate">{source.fileName}</span>
                        <span className="text-xs text-muted">ส่วนที่ {source.chunkIndex + 1}</span>
                        <Icon name="chevronDown" className="ml-auto h-3.5 w-3.5 text-muted transition group-open:rotate-180" />
                      </summary>
                      <p className="mt-2 whitespace-pre-wrap border-t border-border pt-2 text-xs leading-5 text-muted">
                        {source.excerpt}
                      </p>
                    </details>
                  ))}
                </div>
              ) : null}

              {message.usage || message.provider ? (
                <p className="mt-3 text-xs text-muted">
                  {message.provider ? `${message.provider}` : ""}
                  {message.provider && message.usage ? " · " : ""}
                  {message.usage ? `${message.usage.totalTokens.toLocaleString()} tokens` : ""}
                </p>
              ) : null}
            </div>
          </article>
        );
      })}
    </div>
  );
}
