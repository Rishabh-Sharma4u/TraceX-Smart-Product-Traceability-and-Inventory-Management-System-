import { Suspense } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as PublicPages from './index';
import * as AppPages from './appPages';
import { ThemeProvider } from '../hooks/useTheme';
import { ToastProvider } from '../components/ui';
import * as AuthCtx from '../auth/AuthContext';
import type { UserSummaryDto } from '../api/types';

const MANAGER: UserSummaryDto = { id: 'u-m', username: 'mgr', name: 'Manager', role: 'manager', superAdmin: false, active: true };

describe('Lazy-loaded signed-in pages (UI fix wave 6)', () => {
  it('keeps signed-in pages out of the eager public pages module', () => {
    // A static export here would pull the page back into the main file and undo the split
    const publicNames = Object.keys(PublicPages);
    for (const name of Object.keys(AppPages)) {
      expect(publicNames).not.toContain(name);
    }
    expect(publicNames).toEqual(expect.arrayContaining(['HomePage', 'LoginPage', 'PublicTracePage']));
  });

  it('shows the loading state, then the page, when a signed-in route opens for the first time', async () => {
    vi.spyOn(AuthCtx, 'useAuth').mockReturnValue({ user: MANAGER } as unknown as ReturnType<typeof AuthCtx.useAuth>);
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <ToastProvider>
            <MemoryRouter initialEntries={['/settings']}>
              <Suspense fallback={<p>Loading page</p>}>
                <Routes>
                  <Route path="/settings" element={<AppPages.SettingsPage />} />
                </Routes>
              </Suspense>
            </MemoryRouter>
          </ToastProvider>
        </ThemeProvider>
      </QueryClientProvider>
    );

    expect(screen.getByText('Loading page')).toBeInTheDocument();
    expect(await screen.findByTestId('settings-display-card', {}, { timeout: 5000 })).toBeInTheDocument();
  });
});
