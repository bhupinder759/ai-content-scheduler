import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, PropsWithChildren, ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewProps,
  type TextInputProps,
} from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import type { Status } from '@/lib/types';

export const colors = {
  primary: '#1F6BFF',
  navy: '#0B1537',
  muted: '#5B6785',
  background: '#FFFFFF',
  panel: '#EDF3FE',
  border: '#D5DFF2',
  green: '#11845B',
  red: '#D13B40',
  grey: '#55617F',
};

export const statusColor: Record<Status, string> = {
  draft: colors.grey,
  scheduled: colors.primary,
  published: colors.green,
  failed: colors.red,
};

export type IconName = ComponentProps<typeof Ionicons>['name'];

/**
 * A scrolling page that stays readable on tablets and in the browser.
 * When the keyboard opens, it scrolls so the box being typed in stays above it.
 */
export function Screen({ children, refreshControl }: PropsWithChildren<Pick<ScrollViewProps, 'refreshControl'>>) {
  return (
    <KeyboardAwareScrollView
      style={styles.fill}
      contentContainerStyle={styles.screen}
      bottomOffset={110} // room for the rest of a tall box, or for the button below a small one
      keyboardShouldPersistTaps="handled"
      refreshControl={refreshControl}>
      {children}
    </KeyboardAwareScrollView>
  );
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  icon,
  loading = false,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'light' | 'danger';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
}) {
  const color = kind === 'primary' ? '#FFFFFF' : kind === 'danger' ? colors.red : colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        kind === 'primary' && styles.buttonPrimary,
        (pressed || disabled || loading) && styles.faded,
      ]}>
      {loading ? <ActivityIndicator color={color} size="small" /> : icon && <Ionicons name={icon} size={18} color={color} />}
      <Text style={[styles.buttonText, { color }]}>{title}</Text>
    </Pressable>
  );
}

export function Field({ label, hint, ...input }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#8C97B2"
        {...input}
        style={[styles.input, input.multiline && styles.multiline]}
      />
      {hint && <Text style={styles.hint}>{hint}</Text>}
    </View>
  );
}

/** Pick one of a few options. */
export function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label?: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.field}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={styles.chips}>
        {options.map((option) => (
          <Chip key={option.value} title={option.label} selected={option.value === value} onPress={() => onChange(option.value)} />
        ))}
      </View>
    </View>
  );
}

export function Chip({ title, selected, onPress }: { title: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}>
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{title}</Text>
    </Pressable>
  );
}

export const Card = ({ children }: PropsWithChildren) => <View style={styles.card}>{children}</View>;
export const Heading = ({ children }: PropsWithChildren) => <Text style={styles.heading}>{children}</Text>;
export const Muted = ({ children }: PropsWithChildren) => <Text style={styles.muted}>{children}</Text>;
export const Row = ({ children }: PropsWithChildren) => <View style={styles.row}>{children}</View>;

export function StatusBadge({ status }: { status: Status }) {
  return (
    <View style={[styles.badge, { backgroundColor: statusColor[status] }]}>
      <Text style={styles.badgeText}>{status[0]!.toUpperCase() + status.slice(1)}</Text>
    </View>
  );
}

export function ErrorText({ error }: { error: Error | null | undefined }) {
  if (!error) return null;
  return (
    <Text accessibilityRole="alert" style={styles.error}>
      {error.message}
    </Text>
  );
}

/** What to show while data loads, when loading failed, or when there is nothing yet. */
export function Placeholder({ error, onRetry, children }: { error?: Error | null; onRetry?: () => void; children?: ReactNode }) {
  if (error) {
    return (
      <View style={styles.placeholder}>
        <ErrorText error={error} />
        {onRetry && <Button title="Try again" kind="light" onPress={onRetry} />}
      </View>
    );
  }
  return (
    <View style={styles.placeholder}>
      {children ? <Muted>{children}</Muted> : <ActivityIndicator color={colors.primary} />}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  screen: { padding: 16, gap: 16, width: '100%', maxWidth: 640, alignSelf: 'center' },
  button: {
    minHeight: 48,
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 16,
    backgroundColor: colors.background,
  },
  buttonPrimary: { borderColor: colors.primary, backgroundColor: colors.primary },
  faded: { opacity: 0.6 },
  buttonText: { fontSize: 16, fontWeight: '600' },
  field: { gap: 6 },
  label: { fontSize: 14, fontWeight: '600', color: colors.navy },
  hint: { fontSize: 13, color: colors.muted },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.navy,
    backgroundColor: colors.background,
  },
  multiline: { minHeight: 132, lineHeight: 22, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 40, justifyContent: 'center', borderRadius: 10, paddingHorizontal: 14, backgroundColor: colors.panel },
  chipSelected: { backgroundColor: colors.primary },
  chipText: { fontSize: 15, fontWeight: '500', color: colors.primary },
  chipTextSelected: { color: '#FFFFFF' },
  card: { gap: 8, borderRadius: 12, padding: 16, backgroundColor: colors.panel },
  heading: { fontSize: 18, fontWeight: '700', color: colors.navy },
  muted: { fontSize: 14, lineHeight: 20, color: colors.muted },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  badge: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  error: { fontSize: 14, lineHeight: 20, color: colors.red },
  placeholder: { padding: 32, gap: 12, alignItems: 'center' },
});
