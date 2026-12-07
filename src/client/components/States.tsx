import { FIRST_PLAYER_LINE } from '../../shared/crowd';

/** The only loading, error and empty components (DESIGN.md: one each). */

export const Loading = ({ label }: { label: string }) => (
  <div className="screen center muted" role="status" aria-live="polite">
    {label}
  </div>
);

export const ErrorState = ({
  title = 'Something went wrong',
  message,
  onRetry,
}: {
  title?: string | undefined;
  message: string;
  onRetry?: () => void;
}) => (
  <div className="screen center" role="alert">
    <h2>{title}</h2>
    <p className="error small">{message}</p>
    {onRetry && <button onClick={onRetry}>Try again</button>}
  </div>
);

/** Shown when nobody else has pinned this round yet. Plain text: it sits in
 * the map's crowd pill and takes the pill's colour. */
export const EmptyCrowd = () => <>{FIRST_PLAYER_LINE}</>;
