import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import styles from './console.module.css';
import { Button } from './Button';

export interface ActionMenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  /** Destructive actions (Start recall, Archive) show in red. */
  danger?: boolean;
  testId?: string;
}

export interface ActionMenuProps {
  /** Visible text of the trigger button, for example "More". */
  label: string;
  /** Accessible name of the trigger when the visible text alone is not enough. */
  ariaLabel?: string;
  items: ActionMenuItem[];
  testId?: string;
}

/**
 * A "More" menu of actions (UI fix wave 5, DESIGN.md §6.4), built on the popover panel styles.
 * Keyboard: Enter, Space or ArrowDown open it on the first item and ArrowUp on the last; ArrowUp and
 * ArrowDown move, Home and End jump, Escape closes and returns focus to the button, Tab closes. The menu
 * follows its button when the page scrolls.
 */
export function ActionMenu({ label, ariaLabel, items, testId }: ActionMenuProps) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const menuRef = useRef<HTMLUListElement | null>(null);
  // The menu is drawn in a layer on top of the page (a portal), so a page header with hidden overflow
  // cannot clip it. Its place comes from the button's position, and follows it when the page scrolls.
  const [place, setPlace] = useState<{ top: number; right: number } | null>(null);

  /** Where the menu goes under the button, or null when the button is off screen. */
  const measure = (): { top: number; right: number } | null => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect || rect.bottom < 0 || rect.top > window.innerHeight) return null;
    return { top: rect.bottom + 4, right: Math.max(8, window.innerWidth - rect.right) };
  };

  useEffect(() => {
    if (open) itemRefs.current[active]?.focus();
  }, [open, active]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!rootRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false);
    };
    // Scrolling or resizing moves the menu with its button; it closes once the button leaves the screen
    const onMove = () => {
      const next = measure();
      if (next) setPlace(next);
      else setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
  }, [open]);

  if (items.length === 0) return null;

  const openAt = (index: number) => {
    setPlace(measure());
    setActive(index);
    setOpen(true);
  };

  const closeToTrigger = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  const onTriggerKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openAt(0);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      openAt(items.length - 1);
    }
  };

  const onMenuKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    const last = items.length - 1;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (i >= last ? 0 : i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i <= 0 ? last : i - 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActive(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActive(last);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeToTrigger();
    } else if (e.key === 'Tab') {
      // The menu sits at the end of the page, so focus goes back to its button rather than off the page
      e.preventDefault();
      closeToTrigger();
    }
  };

  // Only CSS custom properties are set inline (SPEC §5.2 rule 2); the position rules live in CSS
  const menuStyle = { '--menu-top': `${place?.top ?? 0}px`, '--menu-right': `${place?.right ?? 8}px` } as CSSProperties;

  const select = (item: ActionMenuItem) => {
    // Focus goes back to the button first, so a dialog the action opens returns focus there when it closes
    closeToTrigger();
    item.onSelect();
  };

  return (
    <div className={styles.popoverRoot} ref={rootRef}>
      <Button
        ref={triggerRef}
        variant="secondary"
        size="sm"
        rightIcon={<ChevronDown size={15} aria-hidden="true" />}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={ariaLabel}
        onClick={() => (open ? setOpen(false) : openAt(0))}
        onKeyDown={onTriggerKeyDown}
        data-testid={testId}
      >
        {label}
      </Button>
      {open
        ? createPortal(
            <ul
              ref={menuRef}
              id={menuId}
              role="menu"
              aria-label={ariaLabel ?? label}
              className={`${styles.popoverPanel} ${styles.menuList} ${styles.actionMenu}`}
              style={menuStyle}
              onKeyDown={onMenuKeyDown}
            >
              {items.map((item, index) => (
                <li key={item.id} role="none">
                  <button
                    ref={(el) => {
                      itemRefs.current[index] = el;
                    }}
                    type="button"
                    role="menuitem"
                    tabIndex={index === active ? 0 : -1}
                    className={`${styles.menuItem} ${item.danger ? styles.menuItemDanger : ''}`}
                    onClick={() => select(item)}
                    onMouseEnter={() => setActive(index)}
                    data-testid={item.testId}
                  >
                    {item.icon ? (
                      <span className={styles.menuItemIcon} aria-hidden="true">
                        {item.icon}
                      </span>
                    ) : null}
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>,
            document.body
          )
        : null}
    </div>
  );
}
