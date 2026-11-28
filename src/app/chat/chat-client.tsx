"use client";

import { Icon } from "../../components/chat/icons";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import {
  ChangeEvent,
  DragEvent,
  FormEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { logOut } from "../actions";
import { ChatComposer } from "../../components/chat/chat-composer";
import { toClientAttachment } from "../../components/chat/file-attachment";
import { MessageList } from "../../components/chat/message-list";
import type { ClientAttachment, Message, MessageSource, TokenUsage } from "../../components/chat/types";
import { parseSseEvents } from "./sse-events";
import { useChatConversations } from "./use-chat-conversations";

const promptSuggestions = [
  "สรุปประเด็นสำคัญของเอกสารนี้",
  "อธิบายขั้นตอนการทำงานตามเอกสารทีละข้อ",
  "เอกสารนี้มีข้อควรระวังอะไรบ้าง",
  "ทำคำถามทบทวน 5 ข้อจากเนื้อหานี้",
];

function friendlyError(message: string) {
  const text = message.toLowerCase();
  if (text.includes("too large") || text.includes("size") || text.includes("ใหญ่")) {
    return "ไฟล์ใหญ่เกินกำหนด ลองแบ่งเป็นไฟล์เล็กลงแล้วอัปโหลดใหม่";
  }
  if (text.includes("unsupported") || text.includes("type") || text.includes("pdf or txt")) {
    return "รองรับเฉพาะไฟล์ PDF และ TXT";
  }
  if (text.includes("429") || text.includes("quota") || text.includes("rate")) {
    return "ระบบ AI ถูกใช้งานหนักอยู่ รอสักครู่แล้วลองส่งใหม่";
  }
  if (text.includes("network") || text.includes("fetch")) {
    return "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่";
  }
  if (text.includes("delete")) {
    return "ลบแชทไม่สำเร็จ ลองใหม่อีกครั้ง";
  }
  return message ? `เกิดข้อผิดพลาด: ${message}` : "เกิดข้อผิดพลาด ลองใหม่อีกครั้ง";
}

type Theme = "dark" | "light";

type Project = {
  id: string;
  name: string;
  instructions: string;
  files: ClientAttachment[];
};

type Workspace = {
  id: string;
  name: string;
  role: "owner" | "admin" | "member";
};

function displayTitle(title: string) {
  return title || "New chat";
}

function displayName(name?: string | null, email?: string | null) {
  if (name?.trim()) {
    return name.trim();
  }

  return email?.split("@")[0] || "Trainee";
}

function isEmptyChat(messages: Message[]) {
  return (
    messages.length === 0 ||
    (messages.length === 1 && messages[0].id === "welcome")
  );
}

function Avatar({ label, image, compact = false }: { label: string; image?: string | null; compact?: boolean }) {
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        src={image}
        alt={label}
        className={`shrink-0 rounded-full object-cover ${
          compact ? "h-8 w-8" : "h-9 w-9"
        }`}
        referrerPolicy="no-referrer"
      />
    );
  }
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full bg-hover text-sm font-bold text-on-accent ${
        compact ? "h-8 w-8" : "h-9 w-9"
      }`}
    >
      {label.slice(0, 1).toUpperCase()}
    </span>
  );
}

function NavLabel({ children, show }: { children: React.ReactNode; show: boolean }) {
  return (
    <AnimatePresence initial={false}>
      {show ? (
        <motion.span
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -8 }}
          transition={{ duration: 0.16 }}
          className="truncate"
        >
          {children}
        </motion.span>
      ) : null}
    </AnimatePresence>
  );
}

function SettingsDialog({
  email,
  name,
  image,
  theme,
  onThemeChange,
  onClose,
}: {
  email?: string | null;
  name?: string | null;
  image?: string | null;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  onClose: () => void;
}) {
  const accountName = displayName(name, email);
  const isLight = theme === "light";
  const panelClass = "border-line bg-surface text-ink";
  const mutedTextClass = "text-muted";

  return (
    <motion.div
      className="fixed inset-0 z-50 grid place-items-center bg-[rgba(31,30,27,0.35)] px-4 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.section
        className={`w-full max-w-[760px] rounded-3xl border p-4 shadow-2xl sm:p-6 ${panelClass}`}
        initial={{ opacity: 0, scale: 0.96, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 18 }}
        transition={{ duration: 0.2 }}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-serif text-xl font-normal tracking-tight">ตั้งค่า</h2>
          <button
            className="grid h-9 w-9 place-items-center rounded-full text-muted transition hover:bg-hover hover:text-ink"
            type="button"
            onClick={onClose}
            aria-label="Close settings"
          >
            <Icon name="x" />
          </button>
        </div>

        <div className="grid gap-5">
          <div className="min-w-0">
            <div className={`flex items-center gap-4 border-b pb-5 border-line`}>
              <Avatar label={accountName} image={image} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{accountName}</p>
                <p className={`truncate text-sm ${mutedTextClass}`}>{email}</p>
              </div>
            </div>

            <div className={`divide-y text-sm divide-line`}>
              <div className="flex items-center justify-between gap-4 py-5">
                <div>
                  <p className="font-semibold">ธีม</p>
                  <p className={`mt-1 ${mutedTextClass}`}>
                    {isLight ? "สว่าง" : "มืด"}
                  </p>
                </div>
                <button
                  className="rounded-xl border border-line px-4 py-2 font-semibold transition hover:border-line-strong"
                  type="button"
                  onClick={() => onThemeChange(isLight ? "dark" : "light")}
                >
                  {isLight ? "ใช้ธีมมืด" : "ใช้ธีมสว่าง"}
                </button>
              </div>
              <div className="flex items-center justify-between gap-4 py-5">
                <div>
                  <p className="font-semibold">เอกสารของโปรเจกต์</p>
                  <p className={`mt-1 ${mutedTextClass}`}>เพิ่มไฟล์ PDF และ TXT ได้จากเมนูโปรเจกต์ใหม่</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.section>
    </motion.div>
  );
}

function ProjectDialog({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (project: Project) => void;
}) {
  const [step, setStep] = useState<"details" | "sources">("details");
  const [name, setName] = useState("");
  const [instructions, setInstructions] = useState("");
  const [files, setFiles] = useState<ClientAttachment[]>([]);
  const [error, setError] = useState("");
  const projectFileInputRef = useRef<HTMLInputElement | null>(null);

  async function addFiles(fileList: FileList | File[]) {
    const nextFiles = Array.from(fileList);

    try {
      const attachments = await Promise.all(nextFiles.map((file) => toClientAttachment(file)));
      setFiles((current) => [...current, ...attachments]);
      setError("");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to add source files.");
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    addFiles(event.dataTransfer.files);
  }

  function createProject() {
    const trimmedName = name.trim();

    if (!trimmedName) {
      setError("Project name is required.");
      setStep("details");
      return;
    }

    onCreate({
      id: crypto.randomUUID(),
      name: trimmedName,
      instructions: instructions.trim(),
      files,
    });
  }

  return (
    <motion.div
      className="fixed inset-0 z-50 grid place-items-center bg-[rgba(31,30,27,0.35)] px-4 backdrop-blur-md"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.section
        className="w-full max-w-[672px] rounded-[22px] border border-line bg-surface p-5 text-ink shadow-2xl"
        initial={{ opacity: 0, scale: 0.96, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 18 }}
        transition={{ duration: 0.2 }}
      >
        {step === "details" ? (
          <>
            <div className="mb-6 flex items-center gap-3">
              <span className="text-xl text-muted">o</span>
              <input
                className="min-w-0 flex-1 bg-transparent text-xl font-semibold text-ink outline-none placeholder:text-muted"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Project name"
                autoFocus
              />
              <button
                className="grid h-8 w-8 place-items-center rounded-full text-muted transition hover:bg-hover hover:text-ink"
                type="button"
                onClick={onClose}
                aria-label="Close project dialog"
              >
                <Icon name="x" />
              </button>
            </div>

            <label className="grid gap-3 text-sm font-semibold">
              Project Instructions
              <textarea
                className="min-h-[132px] resize-none rounded-xl border border-line bg-surface px-3 py-3 text-sm font-medium text-ink outline-none placeholder:text-muted focus:border-line-strong"
                value={instructions}
                onChange={(event) => setInstructions(event.target.value)}
                placeholder="Add instructions about the tone, style, and persona you want the assistant to adopt."
              />
            </label>

            {error ? <p className="mt-3 text-sm font-semibold text-danger">{error}</p> : null}

            <div className="mt-4 flex justify-end gap-2">
              <button
                className="rounded-xl border border-line px-4 py-2 text-sm font-semibold transition hover:border-line-strong"
                type="button"
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition hover:bg-hover"
                type="button"
                onClick={() => {
                  if (!name.trim()) {
                    setError("Project name is required.");
                    return;
                  }
                  setError("");
                  setStep("sources");
                }}
              >
                Next
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-xl font-semibold tracking-tight">Project Sources</h2>
              <button
                className="grid h-8 w-8 place-items-center rounded-full text-muted transition hover:bg-hover hover:text-ink"
                type="button"
                onClick={onClose}
                aria-label="Close project sources"
              >
                <Icon name="x" />
              </button>
            </div>
            <p className="mb-6 text-sm text-muted">
              Provide context for your project so the assistant can use it to answer questions.
            </p>

            <input
              ref={projectFileInputRef}
              className="hidden"
              type="file"
              accept=".pdf,.txt,application/pdf,text/plain"
              multiple
              onChange={(event) => {
                if (event.target.files) {
                  addFiles(event.target.files);
                }
              }}
            />

            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <span>Files</span>
                <span className="text-muted">({files.length})</span>
              </div>
              <button
                className="grid h-9 w-9 place-items-center rounded-xl border border-line text-xl leading-none transition hover:border-line-strong hover:bg-hover"
                type="button"
                onClick={() => projectFileInputRef.current?.click()}
                title="Add files"
              >
                <Icon name="plus" className="h-5 w-5" />
              </button>
            </div>

            <div
              className="grid min-h-[160px] place-items-center rounded-xl border border-dashed border-line bg-surface px-4 py-6 text-center"
              onDragOver={(event) => event.preventDefault()}
              onDrop={handleDrop}
            >
              {files.length ? (
                <div className="grid w-full gap-2 text-left">
                  {files.map((file, index) => (
                    <div
                      key={`${file.name}-${index}`}
                      className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3 py-2 text-sm"
                    >
                      <span className="truncate font-semibold">{file.name}</span>
                      <button
                        className="text-muted transition hover:text-ink"
                        type="button"
                        onClick={() =>
                          setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))
                        }
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div>
                  <p className="font-semibold">Drag & drop files here</p>
                  <p className="mt-1 text-sm text-muted">or use the button above</p>
                </div>
              )}
            </div>

            {error ? <p className="mt-3 text-sm font-semibold text-danger">{error}</p> : null}

            <div className="mt-6 flex items-center justify-between gap-3">
              <button
                className="text-sm font-semibold text-muted transition hover:text-ink"
                type="button"
                onClick={createProject}
              >
                Add sources later
              </button>
              <button
                className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition hover:bg-hover"
                type="button"
                onClick={createProject}
              >
                Create
              </button>
            </div>
          </>
        )}
      </motion.section>
    </motion.div>
  );
}

export function ChatClient({
  email,
  name,
  image,
  initialPrompt,
}: {
  email?: string | null;
  name?: string | null;
  image?: string | null;
  initialPrompt?: string;
}) {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [currentWorkspaceId, setCurrentWorkspaceId] = useState<string | null>(null);
  const [workspaceError, setWorkspaceError] = useState("");
  const {
    activeConversation,
    conversations,
    messages,
    createNewConversation,
    deleteConversation,
    ensureConversationPersisted,
    historyError,
    isHistoryLoading,
    selectConversation,
    updateConversationMessages,
    updateDraftTitle,
  } = useChatConversations(currentWorkspaceId);
  const [input, setInput] = useState(initialPrompt ?? "");
  const [error, setError] = useState("");
  const [attachedFile, setAttachedFile] = useState<ClientAttachment | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isProjectDialogOpen, setIsProjectDialogOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("knowledge-assistant-theme");
    if (savedTheme === "light" || savedTheme === "dark") {
      setTimeout(() => {
        setTheme(savedTheme);
      }, 0);
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.remove("dark", "light");
    document.documentElement.classList.add(theme);
    window.localStorage.setItem("knowledge-assistant-theme", theme);
  }, [theme]);

  useEffect(() => {
    let cancelled = false;

    async function loadWorkspaces() {
      try {
        const response = await fetch("/api/workspaces");

        if (!response.ok) {
          const body = await response.json().catch(() => null);
          throw new Error(body?.error ?? "Unable to load workspaces.");
        }

        const data = (await response.json()) as { workspaces: Workspace[] };

        if (cancelled) {
          return;
        }

        setWorkspaces(data.workspaces);
        setCurrentWorkspaceId((current) => current ?? data.workspaces[0]?.id ?? null);
        setWorkspaceError("");
      } catch (error) {
        if (!cancelled) {
          setWorkspaceError(
            error instanceof Error ? error.message : "Unable to load workspaces.",
          );
        }
      }
    }

    loadWorkspaces();

    return () => {
      cancelled = true;
    };
  }, []);

  const [projects, setProjects] = useState<Project[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const hydratedLandingPromptRef = useRef(false);
  const accountName = displayName(name, email);
  const emptyChat = isEmptyChat(messages);

  useEffect(() => {
    if (!initialPrompt) {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    params.delete("q");
    const query = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
  }, [initialPrompt]);

  const conversationDocuments = Array.from(
    new Set(messages.map((message) => message.attachmentName).filter((name): name is string => Boolean(name))),
  );
  const lastMessage = messages[messages.length - 1];
  const isProcessingDocument =
    isStreaming && lastMessage?.role === "assistant" && !lastMessage.content && Boolean(messages[messages.length - 2]?.attachmentName);
  const sourceCount = messages.reduce((total, message) => total + (message.sources?.length ?? 0), 0);

  useEffect(() => {
    if (hydratedLandingPromptRef.current) {
      return;
    }

    const landingPrompt = window.sessionStorage.getItem("landingPrompt");

    if (!landingPrompt) {
      return;
    }

    hydratedLandingPromptRef.current = true;
    window.sessionStorage.removeItem("landingPrompt");

    const timer = window.setTimeout(() => {
      setInput(landingPrompt);
      updateDraftTitle(landingPrompt);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [updateDraftTitle]);

  function resetComposer() {
    setInput("");
    setError("");
    setAttachedFile(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleNewChat() {
    setIsMobileNavOpen(false);
    createNewConversation();
    resetComposer();
  }

  function handleSelectConversation(conversationId: string) {
    setIsMobileNavOpen(false);
    selectConversation(conversationId);
    resetComposer();
  }

  function handleDeleteConversation(conversationId: string, title: string) {
    if (!window.confirm(`ลบแชท "${title}" ใช่ไหม? ลบแล้วกู้คืนไม่ได้`)) {
      return;
    }
    deleteConversation(conversationId).catch((error) => {
      setError(friendlyError(error instanceof Error ? error.message : ""));
    });
    resetComposer();
  }

  function handleInputChange(value: string) {
    setInput(value);
    updateDraftTitle(value);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const text = input.trim();

    if (!text || isStreaming || isHistoryLoading) {
      return;
    }

    setError("");
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const userMessage: Message = {
        id: crypto.randomUUID(),
        role: "user",
        content: text,
        attachmentName: attachedFile?.name,
      };
      const assistantId = crypto.randomUUID();
      const assistantMessage: Message = {
        id: assistantId,
        role: "assistant",
        content: "",
      };
      const conversationId = await ensureConversationPersisted(
        activeConversation.id,
        text,
      );
      const requestMessages = [...messages, userMessage]
        .filter((message) => message.id !== "welcome")
        .map((message) => ({
          role: message.role,
          content: message.content,
        }));

      updateConversationMessages(conversationId, (current) => [
        ...current,
        userMessage,
        assistantMessage,
      ]);
      setInput("");
      setAttachedFile(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      const response = await fetch("/api/chat", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: requestMessages,
          attachment: attachedFile,
          conversationId,
          workspaceId: currentWorkspaceId,
        }),
      });

      if (!response.ok || !response.body) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? "Unable to send message.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const parsed = parseSseEvents(buffer);
        buffer = parsed.rest;

        for (const event of parsed.events) {
          const data = event.data ? JSON.parse(event.data) : {};

          if (event.name === "token") {
            updateConversationMessages(conversationId, (current) =>
              current.map((message) =>
                message.id === assistantId
                  ? { ...message, content: message.content + data.text }
                  : message,
              ),
            );
          }

          if (event.name === "usage") {
            updateConversationMessages(conversationId, (current) =>
              current.map((message) =>
                message.id === assistantId
                  ? { ...message, usage: data as TokenUsage }
                  : message,
              ),
            );
          }

          if (event.name === "sources") {
            updateConversationMessages(conversationId, (current) =>
              current.map((message) =>
                message.id === assistantId
                  ? { ...message, sources: (data.sources ?? []) as MessageSource[] }
                  : message,
              ),
            );
          }

          if (event.name === "provider") {
            updateConversationMessages(conversationId, (current) =>
              current.map((message) =>
                message.id === assistantId
                  ? { ...message, provider: String(data.provider ?? "AI") }
                  : message,
              ),
            );
          }

          if (event.name === "error") {
            throw new Error(data.message ?? "Unable to generate a response.");
          }
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setError("หยุดการตอบแล้ว");
      } else {
        setError(friendlyError(error instanceof Error ? error.message : ""));
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;

    if (!file) {
      setAttachedFile(null);
      return;
    }

    try {
      setAttachedFile(await toClientAttachment(file));
      setError("");
    } catch (error) {
      setAttachedFile(null);
      setError(friendlyError(error instanceof Error ? error.message : ""));
      event.target.value = "";
    }
  }

  function removeFile() {
    setAttachedFile(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function addProject(project: Project) {
    setProjects((current) => [project, ...current]);
    setIsProjectDialogOpen(false);
  }

  function sidebarItemClass(active = false) {
    return `flex h-10 items-center rounded-xl text-sm font-semibold transition ${
      isSidebarCollapsed ? "justify-center px-0" : "gap-3 px-3"
    } ${
      active
        ? "bg-hover text-ink"
        : "text-muted hover:bg-hover hover:text-ink"
    }`;
  }

  return (
    <div
      className={`relative z-10 flex h-screen min-h-0 bg-canvas text-ink ${
        theme === "dark" ? "dark" : ""
      }`}
    >
      {isMobileNavOpen ? (
        <button
          className="fixed inset-0 z-30 bg-[rgba(31,30,27,0.3)] lg:hidden"
          type="button"
          aria-label="ปิดเมนู"
          onClick={() => setIsMobileNavOpen(false)}
        />
      ) : null}

      <motion.aside
        className={`${isMobileNavOpen ? "fixed inset-y-0 left-0 z-40 flex flex-col shadow-xl" : "hidden"} min-h-0 shrink-0 border-r border-line bg-sidebar px-2 py-4 lg:static lg:z-auto lg:flex lg:flex-col lg:shadow-none`}
        animate={{ width: isSidebarCollapsed && !isMobileNavOpen ? 64 : 252 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
      >
        <div className={`mb-6 flex items-center ${isSidebarCollapsed ? "justify-center" : "justify-between px-1"}`}>
          <Link
            href="/chat"
            className="grid h-8 w-8 place-items-center rounded-lg bg-accent font-serif text-base text-on-accent"
            aria-label="Knowledge home"
          >
            K
          </Link>
          {!isSidebarCollapsed ? (
            <button
              className="grid h-9 w-9 place-items-center rounded-xl text-muted transition hover:bg-hover hover:text-ink"
              type="button"
              aria-label="Collapse sidebar"
              title="ย่อแถบด้านข้าง"
              onClick={() => setIsSidebarCollapsed(true)}
            >
              <Icon name="chevronLeft" />
            </button>
          ) : null}
        </div>

        <nav className="grid gap-1">
          <button
            className={sidebarItemClass(true)}
            type="button"
            disabled={isStreaming || isHistoryLoading}
            onClick={handleNewChat}
            title="แชทใหม่"
          >
            <span className="grid w-5 place-items-center"><Icon name="plus" /></span>
            <NavLabel show={!isSidebarCollapsed}>แชทใหม่</NavLabel>
          </button>
        </nav>

        <div className="mt-7 grid gap-3 text-sm">
          {!isSidebarCollapsed ? (
            <label className="grid gap-2 px-3 text-xs font-semibold text-muted">
              Workspace
              <select
                className="h-10 rounded-md border border-line bg-surface px-2 text-sm font-semibold text-ink outline-none"
                value={currentWorkspaceId ?? ""}
                onChange={(event) => {
                  setCurrentWorkspaceId(event.target.value || null);
                  createNewConversation();
                }}
              >
                {workspaces.map((workspace) => (
                  <option key={workspace.id} value={workspace.id}>
                    {workspace.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <div>
            {!isSidebarCollapsed ? (
              <div className="mb-2 flex items-center gap-2 px-3 text-xs font-semibold text-ink">
                <span>โปรเจกต์</span>
                
              </div>
            ) : null}
            <button
              className={sidebarItemClass()}
              type="button"
              onClick={() => setIsProjectDialogOpen(true)}
              title="โปรเจกต์ใหม่"
            >
              <span className="grid w-5 place-items-center"><Icon name="folder" /></span>
              <NavLabel show={!isSidebarCollapsed}>โปรเจกต์ใหม่</NavLabel>
            </button>
            {!isSidebarCollapsed && projects.length ? (
              <div className="mt-1 grid gap-1">
                {projects.map((project) => (
                  <button
                    key={project.id}
                    className="min-w-0 truncate rounded-xl px-3 py-2 text-left text-sm font-semibold text-ink transition hover:bg-hover hover:text-ink"
                    type="button"
                    title={`${project.name} (${project.files.length} files)`}
                  >
                    {project.name}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="min-h-0">
            {!isSidebarCollapsed ? (
              <div className="mb-2 flex items-center gap-2 px-3 text-xs font-semibold text-ink">
                <span>ประวัติแชท</span>
                
              </div>
            ) : null}
            <div className="grid max-h-[42vh] gap-1 overflow-y-auto pr-1">
              {isSidebarCollapsed ? (
                <button
                  className={sidebarItemClass()}
                  type="button"
                  title="ประวัติแชท"
                >
                  <span className="grid w-5 place-items-center"><Icon name="history" /></span>
                </button>
              ) : conversations.length ? (
                conversations.map((conversation) => (
                  <motion.div
                    layout
                    key={conversation.id}
                    className={`group flex min-w-0 items-center rounded-xl ${
                      conversation.id === activeConversation.id
                        ? "bg-hover text-ink"
                        : "text-ink hover:bg-hover hover:text-ink"
                    }`}
                  >
                    <button
                      className="min-w-0 flex-1 truncate px-3 py-2 text-left text-sm font-semibold disabled:cursor-not-allowed"
                      type="button"
                      disabled={isStreaming || isHistoryLoading}
                      title={displayTitle(conversation.title)}
                      onClick={() => handleSelectConversation(conversation.id)}
                    >
                      {displayTitle(conversation.title)}
                    </button>
                    <button
                      className="px-3 text-xs font-semibold text-muted opacity-0 transition hover:text-ink group-hover:opacity-100 disabled:cursor-not-allowed disabled:opacity-30"
                      type="button"
                      disabled={isStreaming || isHistoryLoading}
                      title={`Delete ${displayTitle(conversation.title)}`}
                      onClick={() => handleDeleteConversation(conversation.id, displayTitle(conversation.title))}
                    >
                      <Icon name="x" />
                    </button>
                  </motion.div>
                ))
              ) : (
                <p className="px-3 py-2 text-xs leading-5 text-muted">
                  แชทของคุณจะแสดงที่นี่
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="relative mt-auto pt-4">
          {isSidebarCollapsed ? (
            <button
              className="mb-4 grid h-10 w-full place-items-center rounded-xl text-muted transition hover:bg-hover hover:text-ink"
              type="button"
              aria-label="Expand sidebar"
              title="ขยายแถบด้านข้าง"
              onClick={() => setIsSidebarCollapsed(false)}
            >
              <Icon name="chevronRight" />
            </button>
          ) : null}

          <AnimatePresence>
            {isProfileOpen && !isSidebarCollapsed ? (
              <motion.div
                className="absolute bottom-[64px] left-0 right-0 rounded-2xl border border-line bg-surface p-2 shadow-2xl"
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98 }}
              >
                <button
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-ink transition hover:bg-hover"
                  type="button"
                  onClick={() => {
                    setIsSettingsOpen(true);
                    setIsProfileOpen(false);
                  }}
                >
                  <Icon name="settings" />
                  <span>ตั้งค่า</span>
                </button>
                <form action={logOut}>
                  <button className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-ink transition hover:bg-hover">
                    <Icon name="logout" />
                    <span>ออกจากระบบ</span>
                  </button>
                </form>
              </motion.div>
            ) : null}
          </AnimatePresence>

          <button
            className={`flex w-full min-w-0 items-center rounded-xl py-2 text-left transition hover:bg-hover ${
              isSidebarCollapsed ? "justify-center px-0" : "gap-3 px-2"
            }`}
            type="button"
            onClick={() => setIsProfileOpen((current) => !current)}
            title={accountName}
          >
            <Avatar label={accountName} image={image} compact={isSidebarCollapsed} />
            <NavLabel show={!isSidebarCollapsed}>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{accountName}</span>
                <span className="block truncate text-xs text-muted">{email}</span>
              </span>
            </NavLabel>
          </button>
        </div>
      </motion.aside>

      <section className="relative flex h-screen min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div className="flex h-14 shrink-0 items-center justify-between px-4 text-sm font-semibold sm:px-8">
          <button
            className="grid h-9 w-9 place-items-center rounded-lg text-muted transition hover:bg-hover hover:text-ink lg:hidden"
            type="button"
            aria-label="เปิดเมนู"
            onClick={() => setIsMobileNavOpen(true)}
          >
            <Icon name="menu" className="h-5 w-5" />
          </button>
          <p className="ml-3 truncate font-serif text-base font-normal text-ink">
            {emptyChat ? "" : displayTitle(activeConversation.title)}
          </p>
          <div className="ml-auto" />
        </div>

        {emptyChat ? (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-4 pb-20">
            <motion.div
              className="mb-8 flex items-center gap-3"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24 }}
            >
              <span className="text-3xl leading-none text-accent" aria-hidden="true">
                &#10045;
              </span>
              <h1 className="font-serif text-4xl font-normal tracking-tight text-ink sm:text-[2.75rem]">
                สวัสดี, {accountName}
              </h1>
            </motion.div>
            <ChatComposer
              input={input}
              attachedFile={attachedFile}
              isStreaming={isStreaming || isHistoryLoading}
              isCentered
              fileInputRef={fileInputRef}
              onInputChange={handleInputChange}
              onFileChange={handleFileChange}
              onRemoveFile={removeFile}
              onSubmit={handleSubmit}
              onStop={() => abortRef.current?.abort()}
            />
            <div className="mt-5 flex max-w-[760px] flex-wrap justify-center gap-2 px-4">
              {promptSuggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-muted transition hover:border-line-strong hover:text-ink"
                  type="button"
                  onClick={() => handleInputChange(suggestion)}
                >
                  {suggestion}
                </button>
              ))}
            </div>
            <p className="mt-4 text-xs text-muted">แนบไฟล์ PDF หรือ TXT ด้วยปุ่ม + แล้วถามจากเนื้อหาได้เลย</p>
          </div>
        ) : (
          <>
            <MessageList messages={messages} />
            <ChatComposer
              input={input}
              attachedFile={attachedFile}
              isStreaming={isStreaming || isHistoryLoading}
              fileInputRef={fileInputRef}
              onInputChange={handleInputChange}
              onFileChange={handleFileChange}
              onRemoveFile={removeFile}
              onSubmit={handleSubmit}
              onStop={() => abortRef.current?.abort()}
            />
          </>
        )}

        {workspaceError || historyError || error ? (
          <div className="mx-auto mb-3 w-[min(100%-2rem,800px)] rounded-2xl border border-danger-line bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
            {workspaceError || historyError || error}
          </div>
        ) : null}
      </section>

      <aside className="hidden w-72 shrink-0 flex-col gap-5 border-l border-line bg-sidebar px-4 py-5 xl:flex">
        <div>
          <p className="font-serif text-base text-ink">เอกสารในแชทนี้</p>
          <p className="mt-1 text-xs text-muted">ไฟล์ที่แนบและสถานะการประมวลผล</p>
        </div>

        <div className="grid gap-2">
          {attachedFile ? (
            <div className="flex items-center gap-2 rounded-xl border border-dashed border-line-strong bg-surface px-3 py-2.5 text-sm">
              <Icon name="file" className="h-4 w-4 shrink-0 text-muted" />
              <span className="min-w-0 flex-1 truncate">{attachedFile.name}</span>
              <span className="shrink-0 text-xs text-muted">รอส่ง</span>
            </div>
          ) : null}
          {conversationDocuments.map((documentName, index) => {
            const processing = isProcessingDocument && index === conversationDocuments.length - 1;
            return (
              <div
                key={documentName}
                className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2.5 text-sm"
              >
                <Icon name="file" className="h-4 w-4 shrink-0 text-accent" />
                <span className="min-w-0 flex-1 truncate">{documentName}</span>
                <span className={`flex shrink-0 items-center gap-1.5 text-xs ${processing ? "text-accent" : "text-muted"}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${processing ? "animate-pulse bg-accent" : "bg-[#5f9b6b]"}`} />
                  {processing ? "กำลังประมวลผล" : "พร้อมใช้"}
                </span>
              </div>
            );
          })}
          {!attachedFile && conversationDocuments.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-xs leading-5 text-muted">
              ยังไม่มีเอกสาร
              <br />
              กด + ในช่องพิมพ์เพื่อแนบ PDF หรือ TXT
            </p>
          ) : null}
        </div>

        {sourceCount > 0 ? (
          <div className="rounded-xl border border-line bg-surface px-3 py-3 text-sm">
            <p className="text-ink">อ้างอิงแล้ว {sourceCount} ส่วน</p>
            <p className="mt-1 text-xs leading-5 text-muted">กดที่แหล่งอ้างอิงใต้คำตอบเพื่อดูข้อความต้นฉบับ</p>
          </div>
        ) : null}
      </aside>

      <AnimatePresence>
        {isSettingsOpen ? (
          <SettingsDialog
            email={email}
            name={name}
            image={image}
            theme={theme}
            onThemeChange={setTheme}
            onClose={() => setIsSettingsOpen(false)}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {isProjectDialogOpen ? (
          <ProjectDialog
            onClose={() => setIsProjectDialogOpen(false)}
            onCreate={addProject}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}
