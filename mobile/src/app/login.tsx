import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, colors, ErrorText, Field, Muted, Screen } from '@/components/ui';
import { getServer, setServer } from '@/lib/api';
import { useSession } from '@/lib/session';

export default function Login() {
  const { signIn } = useSession();
  const [isNew, setIsNew] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [server, setServerText] = useState(getServer());
  const [showServer, setShowServer] = useState(false);

  const submit = useMutation({
    mutationFn: async () => {
      await setServer(server);
      const login = { email: email.trim(), password };
      if (!isNew) return signIn('/auth/login', login);
      const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
      return signIn('/auth/register', { ...login, name, timezone: timeZone });
    },
  });

  return (
    <SafeAreaView style={styles.page}>
      <Screen>
        <View style={styles.header}>
          <Text style={styles.title}>AI Content Scheduler</Text>
          <Muted>Write posts with AI, add an image, and publish them on time.</Muted>
        </View>

        {isNew && <Field label="Your name" value={name} onChangeText={setName} autoComplete="name" />}
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete={isNew ? 'new-password' : 'current-password'}
          hint={isNew ? 'At least 8 characters' : undefined}
          onSubmitEditing={() => submit.mutate()}
        />
        {showServer && (
          <Field
            label="Server address"
            value={server}
            onChangeText={setServerText}
            autoCapitalize="none"
            keyboardType="url"
            hint="Example: http://192.168.1.5:4000"
          />
        )}
        <ErrorText error={submit.error} />

        <Button
          title={isNew ? 'Create account' : 'Log in'}
          loading={submit.isPending}
          disabled={!email || !password || (isNew && !name)}
          onPress={() => submit.mutate()}
        />
        <Button
          title={isNew ? 'I already have an account' : 'Create a new account'}
          kind="light"
          onPress={() => {
            submit.reset();
            setIsNew(!isNew);
          }}
        />
        {!showServer && (
          <Text accessibilityRole="button" style={styles.link} onPress={() => setShowServer(true)}>
            Change server
          </Text>
        )}
      </Screen>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  header: { gap: 6, paddingTop: 48, paddingBottom: 12 },
  title: { fontSize: 28, fontWeight: '800', color: colors.navy },
  link: { padding: 12, textAlign: 'center', fontSize: 14, color: colors.muted },
});
