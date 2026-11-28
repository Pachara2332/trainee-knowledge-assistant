"use client";

import { useEffect, useState } from "react";

type AuthStatus = "logged-in" | "logged-out" | "login-error" | "register-error";

const statusCopy: Record<
  AuthStatus,
  { title: string; message: string; toneClass: string }
> = {
  "logged-in": {
    title: "Signed in",
    message: "Your workspace is ready.",
    toneClass: "border-line bg-surface text-ink",
  },
  "logged-out": {
    title: "Signed Out",
    message: "Your session has been closed.",
    toneClass: "border-line bg-canvas text-ink",
  },
  "login-error": {
    title: "Unable to sign in",
    message: "Invalid email or password. Please try again.",
    toneClass: "border-danger-line bg-danger-soft text-danger",
  },
  "register-error": {
    title: "Unable to create account",
    message: "Please check the form details and try again.",
    toneClass: "border-danger-line bg-danger-soft text-danger",
  },
};

export function AuthStatusModal({
  status,
  detail,
}: {
  status?: string;
  detail?: string;
}) {
  const copy = status && status in statusCopy ? statusCopy[status as AuthStatus] : null;
  const [isOpen, setIsOpen] = useState(Boolean(copy));

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.search) {
      const url = new URL(window.location.href);
      if (
        url.searchParams.has("status") ||
        url.searchParams.has("error") ||
        url.searchParams.has("detail")
      ) {
        url.searchParams.delete("status");
        url.searchParams.delete("error");
        url.searchParams.delete("detail");
        const nextUrl = url.pathname + url.search;
        window.history.replaceState({}, "", nextUrl);
      }
    }
  }, []);

  if (!copy || !isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[rgba(31,30,27,0.35)] px-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-status-title"
    >
      <div className="w-full max-w-sm rounded-3xl border border-line bg-surface p-5 text-ink shadow-[0_1px_2px_rgba(31,30,27,0.05),0_12px_32px_rgba(31,30,27,0.07)]">
        <div className={`mb-4 inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${copy.toneClass}`}>
          Status
        </div>
        <h2 id="auth-status-title" className="text-2xl font-semibold tracking-tight">
          {copy.title}
        </h2>
        <p className="mt-3 text-sm font-semibold leading-6 text-muted">
          {detail || copy.message}
        </p>
        <button
          className="mt-5 w-full rounded-full border border-line bg-accent px-4 py-3 text-sm font-semibold text-on-accent transition hover:bg-hover"
          type="button"
          onClick={() => setIsOpen(false)}
        >
          Close
        </button>
      </div>
    </div>
  );
}
