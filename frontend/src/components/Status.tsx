/** Loading and error states. Pass these real request flags once the API is wired up. */
export default function Status({ loading, error, onRetry, children }: { loading?: boolean; error?: string; onRetry?: () => void; children: React.ReactNode }) {
  if (loading)
    return (
      <div role="status" className="flex flex-1 items-center justify-center gap-3 p-16 text-body text-on-surface-muted">
        <span aria-hidden="true" className="size-5 animate-spin rounded-full border-2 border-outline border-t-primary motion-reduce:animate-none" />
        Loading
      </div>
    );
  if (error)
    return (
      <div role="alert" className="flex flex-1 flex-col items-center gap-3 p-16 text-body">
        <p className="text-danger">{error}</p>
        {onRetry && (
          <button type="button" onClick={onRetry} className="rounded-full border border-outline px-4 py-2 text-label">Try again</button>
        )}
      </div>
    );
  return children;
}