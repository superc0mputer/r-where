import { FIRST_PLAYER_LINE } from '../../shared/crowd';
import { Pin, PinGradients } from './Pin';

/** The only loading, error and empty components (DESIGN.md: one each). */

export const Loading = ({ label }: { label: string }) => (
  <div className="screen center" role="status" aria-live="polite">
    <svg className="loading-pin" viewBox="-12 -34 24 36" aria-hidden="true">
      <defs>
        <PinGradients />
      </defs>
      <Pin at={{ x: 0, y: 0 }} u={1} tone="truth" />
    </svg>
    <span className="sky-pill">{label}</span>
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
    <div className="card state">
      <h2>{title}</h2>
      <p className="error small">{message}</p>
      {onRetry && <button onClick={onRetry}>Try again</button>}
    </div>
  </div>
);

/** Shown when nobody else has pinned this round yet. Plain text: it sits in
 * the map's crowd pill and takes the pill's colour. */
export const EmptyCrowd = () => <>{FIRST_PLAYER_LINE}</>;
