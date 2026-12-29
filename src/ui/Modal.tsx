import { type ReactNode, useEffect, useRef } from 'react';
import { Close } from './icons';

export function Modal(props: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape closes a dialog natively
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      onClose={props.onClose}
      onClick={(e) => {
        if (e.target === ref.current) ref.current.close();
      }}
    >
      <div className="modal">
        <header>
          <h2 id="modal-title">{props.title}</h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Close"
            onClick={() => ref.current?.close()}
          >
            <Close />
          </button>
        </header>
        {props.children}
      </div>
    </dialog>
  );
}
