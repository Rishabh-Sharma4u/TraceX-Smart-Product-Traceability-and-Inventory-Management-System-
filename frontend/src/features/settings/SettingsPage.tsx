import coreStyles from '../core/core.module.css';
import { Checkbox, Field, PageHeader, Select } from '../../components/ui';
import { useTheme } from '../../hooks/useTheme';
import type { ThemeAccent, ThemePalette } from '../../lib/prefs';
import { STRINGS } from '../../strings/en';

/**
 * Settings (Phase 9): display preferences saved to the account (usePreferencesSync in AppShell
 * does the saving). Recent sign-ins moved to Profile in UI fix wave 6, next to Sign out everywhere.
 */
export function SettingsPage() {
  const { prefs, setMode, resetModeToSystem, setPalette, setAccent, setShowPageImages } = useTheme();

  const modeValue = prefs.modeSource === 'system' ? 'system' : prefs.mode;

  return (
    <div className={coreStyles.pageStack} data-testid="settings-page">
      <PageHeader
        title="Settings"
        subtitle="Display settings are saved to your account and follow you to any device you sign in on."
        backdropKey="settings"
        priority
      />

      <div className={coreStyles.formColumn}>
        <section className={coreStyles.sectionCard} data-testid="settings-display-card">
          <div className={coreStyles.sectionHeader}>
            <div>
              <h2 className={coreStyles.sectionTitle}>Display</h2>
              <p className={coreStyles.sectionSubtitle}>Changes apply straight away and save automatically.</p>
            </div>
          </div>

          <div className={coreStyles.pageStack}>
            <Field label="Theme">
              <Select
                value={modeValue}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === 'system') resetModeToSystem();
                  else setMode(v === 'dark' ? 'dark' : 'light');
                }}
                options={[
                  { value: 'system', label: 'Match my device' },
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'Dark' }
                ]}
                data-testid="settings-mode-select"
              />
            </Field>

            <Field label={STRINGS.theme.paletteLabel}>
              <Select
                value={prefs.palette}
                onChange={(e) => setPalette(e.target.value as ThemePalette)}
                options={[
                  { value: 'editorial', label: STRINGS.theme.palettes.editorial },
                  { value: 'obsidian', label: STRINGS.theme.palettes.obsidian },
                  { value: 'emerald', label: STRINGS.theme.palettes.emerald }
                ]}
                data-testid="settings-palette-select"
              />
            </Field>

            <Field label={STRINGS.theme.accentLabel}>
              <Select
                value={prefs.accent}
                onChange={(e) => setAccent(e.target.value as ThemeAccent)}
                options={[
                  { value: 'auto', label: 'Palette default' },
                  { value: 'cobalt', label: STRINGS.theme.accents.cobalt },
                  { value: 'emerald', label: STRINGS.theme.accents.emerald },
                  { value: 'amber', label: STRINGS.theme.accents.amber },
                  { value: 'rose', label: STRINGS.theme.accents.rose }
                ]}
                data-testid="settings-accent-select"
              />
            </Field>

            <Checkbox
              label="Show page photos"
              checked={prefs.showPageImages}
              onChange={(e) => setShowPageImages(e.target.checked)}
              data-testid="settings-page-images-checkbox"
            />
          </div>
        </section>
      </div>
    </div>
  );
}
