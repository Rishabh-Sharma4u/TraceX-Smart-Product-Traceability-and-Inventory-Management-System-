/** First-run setup and invitation copy (pick-list #5). */
export const SETUP_STRINGS = {
  title: 'Set up TraceX',
  subtitle: 'Create the owner account. This page works once, on a new install, and then locks.',
  loading: 'Checking setup',
  codeLabel: 'Setup code',
  codeHint: 'The TRACEX_SETUP_CODE value set on the server by whoever deployed TraceX.',
  nameLabel: 'Full name',
  usernameLabel: 'Username',
  usernameHint: '3 to 30 lowercase letters, numbers, dots, dashes or underscores.',
  emailLabel: 'Email',
  passwordLabel: 'Password',
  passwordHint: 'At least 12 characters. This account can manage everyone else.',
  confirmLabel: 'Confirm password',
  submit: 'Create owner account',
  doneTitle: 'TraceX is already set up',
  doneBody: 'An owner account exists. Sign in, or ask your administrator for an invitation.',
  offTitle: 'Setup is turned off',
  offBody: 'Set TRACEX_SETUP_CODE on the server and restart it to create the owner account.',
  goToLogin: 'Go to sign in',
  failed: 'Could not create the owner account. Try again.',
  createdBanner: 'Owner account created. Sign in with your new username and password.',
  loginNotice: 'This is a new install with no owner account yet.',
  loginNoticeLink: 'Set up TraceX'
} as const;

export const INVITE_STRINGS = {
  open: 'Invite member',
  title: 'Invite a team member',
  description: 'They get an email with a link valid for 48 hours, set a password, and confirm with a code sent to the same email.',
  name: 'Full name',
  email: 'Work email',
  role: 'Role',
  rolePlaceholder: 'Choose a role',
  send: 'Send invitation',
  cancel: 'Cancel',
  sentTitle: 'Invitation sent',
  sentBody: (email: string) => `${email} can now activate their account from the email.`,
  failed: 'Could not send the invitation.',
  invitedTag: 'Invited'
} as const;
