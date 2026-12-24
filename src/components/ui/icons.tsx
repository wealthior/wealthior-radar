/**
 * The icon set. Drawn for this app on a 20 px grid with a 1.75 px stroke, so
 * the app carries no icon dependency and every icon shares one weight.
 */

const PATHS = {
  search: 'M9 15.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM14 14l4 4',
  close: 'M5 5l10 10M15 5 5 15',
  back: 'M9 4 3 10l6 6M3.5 10H17',
  forward: 'M11 4l6 6-6 6M16.5 10H3',
  external: 'M7 5h8v8M15 5 5 15',
  previous: 'M12.5 4 6.5 10l6 6',
  next: 'M7.5 4l6 6-6 6',
  ascending: 'M10 16V4M5 9l5-5 5 5',
  descending: 'M10 4v12M5 11l5 5 5-5',
  bookmark: 'M5.5 3h9v14.5L10 14l-4.5 3.5Z',
  share: 'M10 12.5V2.5M6 6l4-4 4 4M4 10v7h12v-7',
  download: 'M10 3v10M6 9.5l4 4 4-4M4 17h12',
  upload: 'M10 13.5V3.5M6 7l4-4 4 4M4 17h12',
  sun: 'M10 13.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM10 1.5v2M10 16.5v2M1.5 10h2M16.5 10h2M4 4l1.4 1.4M14.6 14.6 16 16M4 16l1.4-1.4M14.6 5.4 16 4',
  moon: 'M16.5 12A7 7 0 0 1 8 3.5a7 7 0 1 0 8.5 8.5Z',
  compare: 'M4 17V8M10 17V3M16 17v-6',
  refresh:
    'M16.5 4v4.5H12M3.5 16v-4.5H8M15.8 8.5A6.5 6.5 0 0 0 4.4 7M4.2 11.5A6.5 6.5 0 0 0 15.6 13',
  info: 'M10 17.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15ZM10 9v5M10 6.2v.1',
  expand: 'M12 3h5v5M8 17H3v-5M17 3l-6 6M3 17l6-6',
  shrink: 'M17 8h-5V3M3 12h5v5M12 8l5-5M8 12l-5 5',
  copy: 'M7 7V3h10v10h-4M3 7h10v10H3Z',
  check: 'M4 10.5 8 14.5l8-9',
  lock: 'M5 9h10v8H5ZM7 9V6.5a3 3 0 0 1 6 0V9',
  code: 'M7 6 3 10l4 4M13 6l4 4-4 4',
  clock: 'M10 17.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15ZM10 5.5V10l3 2',
  filter: 'M3 5.5h14M6 10h8M8.5 14.5h3',
  plus: 'M10 4v12M4 10h12',
  peaks: 'M1.5 16.5 7.5 5l3.5 6 2.5-3.5 5 9Z',
  radar: 'M10 17.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15ZM10 13.5a3.5 3.5 0 1 0 0-7M10 10l5-5',
  gem: 'M6 3.5h8l3.5 4.5L10 17 2.5 8ZM2.5 8h15M7.5 8 10 17l2.5-9',
  spark:
    'M10 2.5c.6 4.2 3.3 6.9 7.5 7.5-4.2.6-6.9 3.3-7.5 7.5-.6-4.2-3.3-6.9-7.5-7.5 4.2-.6 6.9-3.3 7.5-7.5Z',
  feed: 'M4 4a12 12 0 0 1 12 12M4 9a7 7 0 0 1 7 7M5 15.7a.7.7 0 1 0 0-1.4.7.7 0 0 0 0 1.4Z',
  discussion: 'M3 4h14v10h-6l-4 3.5V14H3Z',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

export function XLogo() {
  return (
    <svg
      className="icon"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M18.9 2h3.5l-7.7 8.8L23.7 22h-7l-5.5-7.2L4.9 22H1.4l8.2-9.4L.9 2h7.2l5 6.5L18.9 2Zm-1.3 18h1.9L7.1 3.9H5.2Z" />
    </svg>
  );
}

/** A five-pointed star on the 20 px grid, filled. */
export const STAR_PATH = 'M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8Z';

/**
 * The Wealthior Labs mark: a chip in a circle, redrawn from the brand's
 * master file. Ink on a white disc, so it reads on any ground.
 */
export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg className="brandMark" width={size} height={size} viewBox="0 0 384 384" aria-hidden="true">
      <g fill="none" stroke="#0A1020" strokeLinecap="round">
        <circle cx="192" cy="192" r="179.5" fill="#fff" strokeWidth="15" />
        <path
          strokeWidth="12"
          d="M142 119V83M192 119V83M242 119V83M142 265v36M192 265v36M242 265v36M119 164H83M119 220H83M265 164h36M265 220h36"
        />
        <rect x="119" y="119" width="146" height="146" rx="13" strokeWidth="15" fill="#fff" />
        <rect x="151" y="151" width="82" height="82" rx="6" strokeWidth="15" />
        <g strokeWidth="12">
          <circle cx="142" cy="68" r="12" />
          <circle cx="242" cy="68" r="12" />
          <circle cx="142" cy="316" r="12" />
          <circle cx="242" cy="316" r="12" />
          <circle cx="68" cy="220" r="12" />
          <circle cx="316" cy="220" r="12" />
        </g>
      </g>
      <g fill="#0A1020">
        <circle cx="192" cy="68" r="16" />
        <circle cx="192" cy="316" r="16" />
        <circle cx="68" cy="164" r="16" />
        <circle cx="316" cy="164" r="16" />
      </g>
    </svg>
  );
}
