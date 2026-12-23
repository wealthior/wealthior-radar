import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import { Icon } from './icons';

const CONFIRMATION_MS = 2100;

/**
 * Copies text to the clipboard. Where the clipboard is not available, for
 * example on an insecure origin, it shows the text in a field to copy by hand.
 */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const { m } = useI18n();
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), CONFIRMATION_MS);
    } catch {
      setManual(true);
    }
  }

  return (
    <>
      <button type="button" className="button quiet" onClick={copy}>
        {copied ? <Icon name="check" /> : <Icon name="copy" />}
        {copied ? m.share.copied : label}
      </button>
      {manual && (
        <input
          className="field"
          aria-label={label}
          value={text}
          readOnly
          onFocus={(event) => event.target.select()}
        />
      )}
    </>
  );
}
