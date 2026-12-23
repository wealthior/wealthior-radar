import { type ReactNode, useEffect, useRef } from 'react';
import { useI18n } from '../../i18n';
import { Icon } from './icons';

interface ModalProps {
  title: string;
  /**
   * A panel slides in from the side, on paper, and keeps the page in view.
   * A palette drops from the top, for search.
   */
  variant: 'panel' | 'palette';
  onClose: () => void;
  /** Shown when the content was reached from another dialog. */
  onBack?: () => void;
  children: ReactNode;
}

/** A native modal dialog. The browser handles the focus trap, Escape and the backdrop. */
export function Modal({ title, variant, onClose, onBack, children }: ModalProps) {
  const { m } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    // The browser focuses the first control, which is the close button.
    // Content that exists to be typed into marks its field instead.
    element?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => element?.close();
  }, []);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the click only closes on the backdrop; Escape is handled by onCancel
    <dialog
      ref={dialog}
      className={variant === 'panel' ? 'panel paper' : 'palette'}
      aria-label={title}
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === dialog.current) onClose();
      }}
    >
      <div className="dialogHead">
        {onBack && (
          <button type="button" className="iconButton" aria-label={m.back} onClick={onBack}>
            <Icon name="back" />
          </button>
        )}
        <h2>{title}</h2>
        <button type="button" className="iconButton" aria-label={m.close} onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      <div className="dialogBody">{children}</div>
    </dialog>
  );
}
