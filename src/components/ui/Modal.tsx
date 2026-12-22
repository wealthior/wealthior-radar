import { X } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';
import { useI18n } from '../../i18n';

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** A native modal dialog. The browser handles the focus trap, Escape and the backdrop. */
export function Modal({ title, onClose, children }: ModalProps) {
  const { m } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the click only closes on the backdrop; Escape is handled by onCancel
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === dialog.current) onClose();
      }}
    >
      <div className="paper">
        <div className="dialogtitle between">
          <h2>{title}</h2>
          <button type="button" className="icon" aria-label={m.close} onClick={onClose}>
            <X />
          </button>
        </div>
        <div className="content">{children}</div>
      </div>
    </dialog>
  );
}
