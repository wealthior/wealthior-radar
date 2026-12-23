import { useEffect, useRef, useState } from 'react';
import type { MeasuredProject } from '../../domain/metrics';
import { repositoryOf } from '../../domain/project';
import { useI18n } from '../../i18n';
import { download } from '../../services/download';
import { type CardFormat, drawShareCard, shareText } from '../share/shareCard';
import { CopyButton } from '../ui/CopyButton';
import { Icon } from '../ui/icons';

interface ShareProjectProps {
  project: MeasuredProject;
  /** Set to share a comparison instead of a single project. */
  other?: MeasuredProject;
  /** A link back to this view, when the view can be linked to. */
  link?: string;
}

export function ShareProject({ project, other, link }: ShareProjectProps) {
  const i18n = useI18n();
  const { m } = i18n;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [format, setFormat] = useState<CardFormat>('landscape');
  const [text, setText] = useState(() => shareText(project, other, i18n));

  useEffect(() => {
    let current = true;
    // The card uses the web fonts. Drawing before they load would bake in a fallback font.
    document.fonts.ready.then(() => {
      if (current && canvas.current) drawShareCard(canvas.current, project, other, format, i18n);
    });
    return () => {
      current = false;
    };
  }, [project, other, format, i18n]);

  function downloadImage() {
    const names = other ? [project, other] : [project];
    canvas.current?.toBlob((blob) => {
      if (blob) download(blob, `Radar-${names.map(repositoryOf).join('-')}.png`);
    });
  }

  return (
    <>
      <div className="segment">
        {(['landscape', 'portrait'] as const).map((option) => (
          <button
            type="button"
            key={option}
            className={option === format ? 'chosen' : ''}
            aria-pressed={option === format}
            onClick={() => setFormat(option)}
          >
            {m.share[option]}
          </button>
        ))}
      </div>
      <canvas ref={canvas} className="shareArt" />
      <textarea
        className="field"
        aria-label={m.share.post}
        rows={4}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <div className="actions">
        <button type="button" className="button" onClick={downloadImage}>
          <Icon name="download" />
          PNG
        </button>
        <CopyButton text={text} label={m.share.copyText} />
        {link && <CopyButton text={link} label={m.share.copyLink} />}
      </div>
      <small>{m.share.note}</small>
    </>
  );
}
