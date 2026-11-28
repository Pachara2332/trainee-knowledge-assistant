"use client";

import { useState } from "react";

export function PasswordField({
  autoComplete,
  className = "",
  minLength,
}: {
  autoComplete: "current-password" | "new-password";
  className?: string;
  minLength?: number;
}) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <label
      className={`flex flex-col gap-2 text-sm font-semibold text-ink ${className}`}
    >
      Password
      <span className="flex h-12 rounded-xl border border-line bg-surface transition focus-within:border-accent">
        <input
          className="min-w-0 flex-1 bg-transparent px-5 text-base text-ink outline-none"
          name="password"
          type={isVisible ? "text" : "password"}
          minLength={minLength}
          autoComplete={autoComplete}
          required
        />
        <button
          className="px-5 text-xs font-semibold text-muted transition hover:text-ink"
          type="button"
          aria-pressed={isVisible}
          aria-label={isVisible ? "Hide password" : "Show password"}
          onClick={() => setIsVisible((current) => !current)}
        >
          {isVisible ? "Hide" : "Show"}
        </button>
      </span>
    </label>
  );
}
