import styles from './ui.module.css';
import { STATUS_BADGE_MAP, type StatusBadgeValue } from './statusMap';
import { STATUS_HINTS } from '../../strings/status';

export type { StatusBadgeValue };

export interface StatusBadgeProps {
  status: StatusBadgeValue;
  labelOverride?: string;
}

export function StatusBadge({ status, labelOverride }: StatusBadgeProps) {
  const cfg = STATUS_BADGE_MAP[status] ?? STATUS_BADGE_MAP.EXCEPTION;
  const Icon = cfg.Icon;
  const text = labelOverride ?? cfg.label;
  // What the status means, on hover; not used when the caller replaced the label
  const hint = labelOverride ? undefined : STATUS_HINTS[status as keyof typeof STATUS_HINTS];

  return (
    <span className={`${styles.badge} ${cfg.toneClass}`} data-status={status} title={hint}>
      <Icon size={14} aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}
