/** The only loading, error and empty components (DESIGN.md: one each). */

export const Loading = ({ label }: { label: string }) => (
  <div className="screen center muted" role="status" aria-live="polite">
    {label}
  </div>
);

export const ErrorState = ({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) => (
  <div className="screen center" role="alert">
    <h2>The map didn’t load</h2>
    <p className="error small">{message}</p>
    <button onClick={onRetry}>Try again</button>
  </div>
);

export const FIRST_PLAYER_LINE = 'You’re the first cartographer today';

/** Shown when nobody else has pinned this round yet. */
export const EmptyCrowd = () => (
  <div className="small muted">{FIRST_PLAYER_LINE}</div>
);
