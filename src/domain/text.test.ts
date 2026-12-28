import { describe, expect, it } from 'vitest';
import { plainText } from './text';

describe('plainText', () => {
  it('keeps ordinary text, emoji and other scripts as they are', () => {
    expect(plainText('A fast CLI 🚀 für Entwickler · 命令行工具', 80)).toBe(
      'A fast CLI 🚀 für Entwickler · 命令行工具',
    );
  });

  it('removes characters that reorder a line or cannot be seen', () => {
    // "exe.txt" written so that it displays as "txt.exe"
    expect(plainText('report\u202Etxt.exe', 80)).toBe('report txt.exe');
    expect(plainText('a\u0000b\u0007c\u2066d\u2069\uFEFF', 80)).toBe('a b c d');
  });

  it('folds line breaks and runs of spaces into one space', () => {
    expect(plainText('  one\r\n\ttwo   three\u2028four ', 80)).toBe('one two three four');
  });

  it('cuts by characters, not in the middle of one', () => {
    expect(plainText('🚀🚀🚀🚀', 2)).toBe('🚀🚀');
    expect(plainText('ab   ', 80)).toBe('ab');
  });

  it('answers anything but a string with an empty one', () => {
    expect(plainText(undefined, 10)).toBe('');
    expect(plainText({ toString: () => 'x' }, 10)).toBe('');
  });
});
