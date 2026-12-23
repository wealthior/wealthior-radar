/** Marks that are not part of the icon set. */

export function XLogo() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.9 2h3.5l-7.7 8.8L23.7 22h-7l-5.5-7.2L4.9 22H1.4l8.2-9.4L.9 2h7.2l5 6.5L18.9 2Zm-1.3 18h1.9L7.1 3.9H5.2Z" />
    </svg>
  );
}

export const BRAND_MARK_PATH = 'M1 3h8l6 16 6-16h8L19 29h-8zm22 18 4-10 3 8 6-16h8L34 29h-8z';

export function BrandMark() {
  return (
    <svg width="36" height="29" viewBox="0 0 44 32" fill="currentColor" aria-hidden="true">
      <path d={BRAND_MARK_PATH} />
    </svg>
  );
}
