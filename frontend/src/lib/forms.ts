/**
 * Moves keyboard focus to the first field marked invalid inside a form,
 * once React has rendered the new errors.
 */
export function focusFirstInvalid(formId: string): void {
  window.requestAnimationFrame(() => {
    const form = document.getElementById(formId);
    const first = form?.querySelector<HTMLElement>('[aria-invalid="true"]');
    first?.focus();
  });
}
