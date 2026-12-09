/**
 * Error catalogue (UI fix wave 2, audit section 10). Server codes and field rules become plain sentences,
 * so "Validation failed", "must not be blank" and "Request failed with status 500" never reach the screen.
 * Server messages that are already written for people (e.g. "Expired: cannot be dispatched.") are kept.
 */
export const ERROR_STRINGS = {
  generic: 'Something went wrong. Try again.',
  network: 'Could not reach TraceX. Check your connection and try again.',
  /** Shown instead of a server message that is only a technical summary. */
  byCode: {
    VALIDATION_ERROR: 'Some details need fixing. Check the highlighted fields.',
    INTERNAL_ERROR: 'Something went wrong on our side. Try again in a moment.',
    NOT_FOUND: 'This record could not be found. It may have been archived or removed.',
    RBAC_INSUFFICIENT: 'Your role cannot do this. Ask an administrator if you need access.',
    CONFLICT: 'Someone changed this at the same time. Reload the page and try again.',
    METHOD_NOT_ALLOWED: 'This action is not available here.',
    RATE_LIMITED: 'Too many attempts. Wait a little and try again.',
    AUTH_INVALID_TOKEN: 'Your session has ended. Sign in again.',
    AUTH_NO_TOKEN: 'Sign in to continue.',
    AUTH_SESSION_REVOKED: 'You were signed out. Sign in again.',
    AI_UNAVAILABLE: 'The AI assistant is not available right now. You can fill this in yourself.'
  } as Record<string, string>,
  /** Server summaries that say nothing useful on their own; the code's sentence is shown instead. */
  technicalMessages: [
    'Validation failed',
    'An internal error occurred. Please contact support.',
    'Authentication failed',
    'Resource was modified concurrently. Please retry.'
  ] as readonly string[],
  field: {
    required: 'This field is required.',
    email: 'Enter a valid email address.',
    maxLength: (max: string) => `Use at most ${max} characters.`,
    lengthBetween: (min: string, max: string) => `Use between ${min} and ${max} characters.`,
    atLeast: (n: string) => `Enter ${n} or more.`,
    atMost: (n: string) => `Enter ${n} or less.`,
    moreThan: (n: string) => `Enter a number above ${n}.`,
    lessThan: (n: string) => `Enter a number below ${n}.`,
    option: 'Choose one of the listed options.',
    invalid: 'This value is not valid.',
    after: (a: string, b: string) => `The ${a} must be after the ${b}.`,
    onOrAfter: (a: string, b: string) => `The ${a} must be on or after the ${b}.`
  }
} as const;
