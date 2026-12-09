import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { formatPageTitle, usePageTitle } from './usePageTitle';

function Titled({ title }: { title: string | null }) {
  usePageTitle(title);
  return null;
}

describe('page titles (UI fix wave 2, WCAG 2.4.2)', () => {
  it('formats "Page · TraceX" and falls back to the app name', () => {
    expect(formatPageTitle('Batches')).toBe('Batches · TraceX');
    expect(formatPageTitle('  ')).toBe('TraceX');
    expect(formatPageTitle(null)).toBe('TraceX');
  });

  it('sets document.title and updates it when the page changes', () => {
    const { rerender } = render(<Titled title="Dispatch queue" />);
    expect(document.title).toBe('Dispatch queue · TraceX');
    rerender(<Titled title="TX-2026-12-013" />);
    expect(document.title).toBe('TX-2026-12-013 · TraceX');
  });
});
