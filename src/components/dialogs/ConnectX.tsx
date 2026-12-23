import { useState } from 'react';
import { xSearchUrl } from '../../domain/links';
import type { MeasuredProject, XCounts } from '../../domain/metrics';
import { repositoryOf } from '../../domain/project';
import { importedWeek, parseXCounts } from '../../domain/xCounts';
import { useI18n } from '../../i18n';
import { CopyButton } from '../ui/CopyButton';
import { Icon, XLogo } from '../ui/icons';

/** Limits of x-client/radar_x.py, which this dialog prepares a command for. */
const MAX_REPOSITORIES = 12;
const USD_PER_REQUEST = 0.01;
const MAX_CSV_BYTES = 210_000;
const PRICING_URL = 'https://docs.x.com/x-api/getting-started/pricing';

interface ConnectXProps {
  project: MeasuredProject;
  /** Projects that counts can be imported for, in the order to offer them. */
  projects: readonly MeasuredProject[];
  counts: XCounts;
  onChange: (counts: XCounts) => void;
}

/**
 * X has no free API for counting posts. Instead of proxying requests through
 * a server that would have to hold someone's key, the visitor runs a small
 * script with their own token and imports the resulting numbers here.
 */
export function ConnectX({ project, projects, counts, onChange }: ConnectXProps) {
  const { m } = useI18n();
  const [selected, setSelected] = useState([project.name]);
  const [pasted, setPasted] = useState('');
  const [failed, setFailed] = useState(false);
  const command = `python3 radar_x.py ${selected.join(' ')}`;
  const full = selected.length >= MAX_REPOSITORIES;

  function toggle(name: string) {
    setSelected((names) =>
      names.includes(name) ? names.filter((other) => other !== name) : [...names, name],
    );
  }

  function importCsv(csv: string) {
    try {
      const imported = parseXCounts(
        csv,
        projects.map((item) => item.name),
      );
      // Counts from different weeks cannot be ranked against each other.
      const sameWeek =
        importedWeek(counts) === undefined || importedWeek(counts) === importedWeek(imported);
      if (!sameWeek && !confirm(m.x.replaceWeek)) return;
      onChange(sameWeek ? { ...counts, ...imported } : imported);
    } catch {
      setFailed(true);
    }
  }

  async function importFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_CSV_BYTES || !file.name.toLowerCase().endsWith('.csv'))
      return setFailed(true);
    importCsv(await file.text());
  }

  return (
    <>
      <div>
        <h3>{m.x.readTitle}</h3>
        <p>{m.x.readText}</p>
      </div>
      <a className="button quiet" href={xSearchUrl(project)} target="_blank" rel="noreferrer">
        <XLogo />
        {m.x.findPosts(repositoryOf(project))}
        <Icon name="external" />
      </a>
      <hr />
      <div>
        <h3>
          <Icon name="lock" />
          {m.x.privateTitle}
        </h3>
        <p>{m.x.privateText}</p>
      </div>
      <details open>
        <summary>{m.x.pick(selected.length, MAX_REPOSITORIES)}</summary>
        <div className="xlist">
          {[project, ...projects.filter((item) => item.name !== project.name)].map((item) => {
            const checked = selected.includes(item.name);
            return (
              <label key={item.name}>
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={full && !checked}
                  onChange={() => toggle(item.name)}
                />
                {item.name}
              </label>
            );
          })}
        </div>
        <small>
          {m.x.estimated} <b>USD {(selected.length * USD_PER_REQUEST).toFixed(2)}</b> ·{' '}
          {m.x.costNote}{' '}
          <a className="textlink" href={PRICING_URL} target="_blank" rel="noreferrer">
            {m.x.checkPricing}
            <Icon name="external" size={14} />
          </a>
        </small>
      </details>
      <div>
        <h3>{m.x.runTitle}</h3>
        <p>{m.x.runText}</p>
      </div>
      <div className="actions">
        <a className="button quiet" href="./radar_x.py" download="radar_x.py">
          <Icon name="download" />
          radar_x.py
        </a>
        <a className="textlink" href="./radar_x.txt" target="_blank" rel="noreferrer">
          <Icon name="code" />
          {m.x.viewSource}
        </a>
      </div>
      {selected.length > 0 && (
        <div className="terminal">
          <code>{command}</code>
          <CopyButton text={command} label={m.x.copyCommand} />
        </div>
      )}
      <div>
        <h3>{m.x.importTitle}</h3>
        <p>{m.x.importText}</p>
      </div>
      <label className="button file">
        <Icon name="upload" />
        {m.x.importCsv}
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={(event) => {
            importFile(event.target.files?.[0]);
            // Allow choosing the same file again after fixing it.
            event.target.value = '';
          }}
        />
      </label>
      <details className="paste">
        <summary>{m.x.pasteInstead}</summary>
        <p>{m.x.pasteWarning}</p>
        <textarea
          className="field"
          aria-label="CSV"
          placeholder="repo,date,posts"
          rows={4}
          autoComplete="off"
          spellCheck={false}
          maxLength={MAX_CSV_BYTES}
          value={pasted}
          onChange={(event) => setPasted(event.target.value)}
        />
        <button
          type="button"
          className="button quiet"
          disabled={!pasted.trim()}
          onClick={() => importCsv(pasted)}
        >
          {m.x.checkAndImport}
        </button>
      </details>
      {failed && <p role="alert">{m.x.invalidCsv}</p>}
      {Object.keys(counts).length > 0 && (
        <button type="button" className="textlink" onClick={() => onChange({})}>
          {m.x.clear}
        </button>
      )}
    </>
  );
}
