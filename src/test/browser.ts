/**
 * Browser features that jsdom does not implement. Imported by tests that
 * render components.
 */

import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub;

HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
  this.open = false;
};
globalThis.scrollTo = () => {};
// Asking for reduced motion keeps figures at their final value in tests.
globalThis.matchMedia = ((query: string) => ({ matches: true, media: query })) as typeof matchMedia;
// Fonts never finish loading and there is no canvas, so the share card stays blank.
Object.defineProperty(document, 'fonts', { value: { ready: new Promise<void>(() => {}) } });

afterEach(() => {
  cleanup();
  localStorage.clear();
  history.replaceState(null, '', '/');
});
