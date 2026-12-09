import { useEffect } from 'react';
import { STRINGS } from '../strings/en';

/** Formats a browser tab title such as "Batches · TraceX" (WCAG 2.4.2, audit P1). */
export function formatPageTitle(title?: string | null): string {
  const trimmed = title?.trim();
  return trimmed ? `${trimmed} · ${STRINGS.app.name}` : STRINGS.app.name;
}

/** Sets the browser tab title for the page on screen. PageHeader and AuthLayout call it for every page. */
export function usePageTitle(title?: string | null): void {
  const full = formatPageTitle(title);
  useEffect(() => {
    document.title = full;
  }, [full]);
}
