export function TokenUsageBadge({ totalTokens }: { totalTokens: number }) {
  return (
    <div className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink">
      {totalTokens} tokens
    </div>
  );
}
