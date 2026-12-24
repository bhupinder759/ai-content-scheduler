import type { DateTimeFieldProps } from './DateTimeField';
import { colors } from './ui';

/** Browsers have their own date and time pickers. */
export function DateTimeField({ label, mode, value, onChange }: DateTimeFieldProps) {
  return (
    <label style={{ flex: 1, minWidth: 140, display: 'grid', gap: 6, font: '600 14px system-ui', color: colors.navy }}>
      {label}
      <input
        type={mode}
        value={value}
        onChange={(event) => event.target.value && onChange(event.target.value)}
        style={{ minHeight: 48, boxSizing: 'border-box', border: `1px solid ${colors.border}`, borderRadius: 10, padding: '0 12px', font: '16px system-ui', color: colors.navy }}
      />
    </label>
  );
}
