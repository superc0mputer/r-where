import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MAX_ROUND_SCORE, ROUNDS_PER_DAY } from '../../shared/constants';

const WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];

/** The rules, as short as they can be. The crowd dots are explained here, not on the map. */
const RULES = [
  'Read the post. Its community is hidden.',
  'Tap the map where you think it was posted, then lock your pin.',
  `The closer you land, the more you score: up to ${MAX_ROUND_SCORE.toLocaleString('en-US')} a round.`,
  'After each guess, small white dots show where other players pinned.',
  `${WORDS[ROUNDS_PER_DAY] ?? ROUNDS_PER_DAY} posts a day. A new map every day at 00:00 UTC.`,
];

/** A "?" in the map's corner that opens the rules. */
export const RulesButton = () => {
  const [open, setOpen] = useState(false);
  const help = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    // The dialog sits outside #root; making the page inert keeps Tab inside it.
    const page = document.getElementById('root');
    const opener = help.current;
    page?.setAttribute('inert', '');
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      page?.removeAttribute('inert');
      opener?.focus();
    };
  }, [open]);

  return (
    <>
      <button
        ref={help}
        className="help"
        aria-label="How to play"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        ?
      </button>
      {open &&
        createPortal(
          <div className="rules-backdrop" onClick={() => setOpen(false)}>
            <div
              className="card rules"
              role="dialog"
              aria-modal="true"
              aria-labelledby="rules-title"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 id="rules-title">How to play</h2>
              <ol>
                {RULES.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ol>
              <button ref={close} onClick={() => setOpen(false)}>
                Got it
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};
