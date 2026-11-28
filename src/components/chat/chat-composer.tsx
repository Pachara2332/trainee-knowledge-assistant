import { ChangeEvent, FormEvent, KeyboardEvent, RefObject } from "react";
import type { ClientAttachment } from "./types";

export function ChatComposer({
  input,
  attachedFile,
  isStreaming,
  isCentered = false,
  fileInputRef,
  onInputChange,
  onFileChange,
  onRemoveFile,
  onSubmit,
  onStop,
}: {
  input: string;
  attachedFile: ClientAttachment | null;
  isStreaming: boolean;
  isCentered?: boolean;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onInputChange: (value: string) => void;
  onFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onRemoveFile: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onStop: () => void;
}) {
  function handleTextareaKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key !== "Enter" ||
      event.shiftKey ||
      isStreaming ||
      event.nativeEvent.isComposing
    ) {
      return;
    }

    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  return (
    <form
      className={isCentered ? "w-full px-4 sm:px-8" : "px-4 pb-5 sm:px-8"}
      onSubmit={onSubmit}
    >
      <input
        ref={fileInputRef}
        className="hidden"
        type="file"
        accept=".pdf,.txt,application/pdf,text/plain"
        onChange={onFileChange}
      />

      {attachedFile ? (
        <div className="mx-auto mb-3 flex max-w-[760px] items-center gap-3 rounded-2xl border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink">
          <span className="truncate">{attachedFile.name}</span>
          <button
            className="ml-auto rounded-full px-3 py-1 text-muted transition hover:bg-hover hover:text-ink"
            type="button"
            onClick={onRemoveFile}
          >
            เอาออก
          </button>
        </div>
      ) : null}

      <div className="mx-auto flex max-w-[760px] flex-col gap-2 rounded-2xl border border-line bg-surface px-4 pb-3 pt-4 shadow-[0_1px_2px_rgba(31,30,27,0.05),0_12px_32px_rgba(31,30,27,0.07)] transition focus-within:border-line-strong">
        <textarea
          className="max-h-48 min-h-[52px] w-full resize-none bg-transparent text-[15px] leading-6 text-ink outline-none placeholder:text-muted"
          value={input}
          onChange={(event) => onInputChange(event.target.value)}
          onKeyDown={handleTextareaKeyDown}
          placeholder="ถามอะไรจากเอกสารของคุณก็ได้…"
          rows={2}
        />
        <div className="flex items-center gap-2">
          <button
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line text-lg leading-none text-muted transition hover:bg-hover hover:text-ink"
            type="button"
            title="Attach PDF or TXT"
            onClick={() => fileInputRef.current?.click()}
          >
            +
          </button>
          <span className="text-xs text-muted">PDF, TXT</span>
          {isStreaming ? (
            <button
              className="ml-auto grid h-8 shrink-0 place-items-center rounded-lg border border-line px-4 text-sm font-medium text-ink transition hover:bg-hover"
              type="button"
              onClick={onStop}
            >
              หยุด
            </button>
          ) : (
            <button
              className="ml-auto grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent text-base font-semibold text-on-accent transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
              disabled={!input.trim()}
              title="Send"
            >
              &uarr;
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
