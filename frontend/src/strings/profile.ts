/** Sign-in history on the Profile page (moved from Settings in UI fix wave 6). */
export const PROFILE_SIGN_IN_STRINGS = {
  heading: 'Recent sign-ins',
  subtitle:
    'Your sign-ins from the last 30 days. If one is not yours, change your password above and sign out everywhere.',
  columns: { when: 'Signed in', browser: 'Browser', os: 'Operating system', device: 'Device' },
  unknownBrowser: 'Unknown browser',
  unknownSystem: 'Unknown system',
  empty: 'No sign-ins in the last 30 days',
  loading: 'Loading sign-in history',
  errorTitle: 'Could not load sign-in history',
  errorBody: 'Please try again.'
} as const;
