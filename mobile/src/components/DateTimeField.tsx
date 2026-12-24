import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { toDateText, toTimeText } from '@/lib/format';
import { colors } from './ui';

export interface DateTimeFieldProps {
  label: string;
  mode: 'date' | 'time';
  /** "2026-12-26" or "10:00" */
  value: string;
  onChange: (value: string) => void;
}

export function DateTimeField({ label, mode, value, onChange }: DateTimeFieldProps) {
  const [open, setOpen] = useState(false);
  const date = new Date(mode === 'date' ? `${value}T12:00:00` : `2026-01-01T${value}:00`);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} style={styles.box} onPress={() => setOpen(true)}>
        <Text style={styles.value}>{value}</Text>
      </Pressable>
      {open && (
        <DateTimePicker
          value={date}
          mode={mode}
          onChange={(event, picked) => {
            if (Platform.OS === 'android') setOpen(false); // on iOS the picker stays inside the page
            if (event.type === 'set' && picked) onChange(mode === 'date' ? toDateText(picked) : toTimeText(picked));
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flex: 1, minWidth: 140, gap: 6 },
  label: { fontSize: 14, fontWeight: '600', color: colors.navy },
  box: { minHeight: 48, justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12 },
  value: { fontSize: 16, color: colors.navy },
});
