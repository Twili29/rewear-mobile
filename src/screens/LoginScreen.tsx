import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AlertCircle, ArrowLeft, ShieldCheck, ShoppingBag, Store, Tag } from 'lucide-react-native';
import { Button } from '../components/Button';
import { FONTS, PASTEL_ACCENTS, RADIUS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { DEMO_ACCOUNTS, isSupabaseConfigured } from '../lib/supabase';
import { RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { signIn, signUp } = useAuth();

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState<'buyer' | 'seller' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    setNotice(null);
    if (!email.trim() || !password) {
      setError('Enter both your email and password.');
      return;
    }
    if (mode === 'signup' && fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    const res =
      mode === 'login'
        ? await signIn(email, password)
        : await signUp({ email, password, fullName, city });
    setLoading(false);

    if (res.error) {
      setError(res.error);
      return;
    }
    if ('needsVerification' in res && res.needsVerification) {
      setNotice('Check your inbox to verify your email, then sign in.');
      setMode('login');
      return;
    }
    navigation.goBack();
  };

  const handleDemoLogin = async (role: 'buyer' | 'seller') => {
    setError(null);
    setNotice(null);
    setDemoLoading(role);
    const acct = DEMO_ACCOUNTS[role];
    const res = await signIn(acct.email, acct.password);
    setDemoLoading(null);
    if (res.error) {
      setError(`${res.error} (Run node scripts/seed-demo-users.mjs first if demo accounts are not created yet.)`);
      return;
    }
    navigation.goBack();
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topRow}>
            <Pressable
              onPress={() => navigation.goBack()}
              hitSlop={10}
              accessibilityLabel="Back"
              style={[styles.backBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <ArrowLeft size={20} color={colors.text} />
            </Pressable>
          </View>

          {/* Brand Header */}
          <View style={styles.hero}>
            <View style={styles.logoMark}>
              <Tag size={22} color={PASTEL_ACCENTS.onPastel} strokeWidth={2.2} />
            </View>
            <Text style={[styles.brandTitle, { color: colors.text }]}>ReWear</Text>
            <Text style={[styles.subtitle, { color: colors.secondary }]}>
              Pre-owned fashion made simple, honest, and protected with Demo Escrow.
            </Text>
          </View>

          {!isSupabaseConfigured ? (
            <View style={[styles.alertCard, { backgroundColor: PASTEL_ACCENTS.butter, borderColor: '#DEBE60' }]}>
              <AlertCircle size={18} color={PASTEL_ACCENTS.onPastel} />
              <Text style={styles.alertText}>
                Supabase environment keys are missing. Copy .env.example to .env and add your project URL and anon key.
              </Text>
            </View>
          ) : null}

          {/* Mode Tabs */}
          <View style={[styles.segmentWrap, { backgroundColor: colors.cardAlt, borderColor: colors.border }]}>
            <Pressable
              onPress={() => {
                setMode('login');
                setError(null);
              }}
              style={[
                styles.segmentBtn,
                mode === 'login' && { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 },
              ]}
            >
              <Text style={[styles.segmentText, { color: mode === 'login' ? colors.text : colors.secondary }]}>
                Log in
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setMode('signup');
                setError(null);
              }}
              style={[
                styles.segmentBtn,
                mode === 'signup' && { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 },
              ]}
            >
              <Text style={[styles.segmentText, { color: mode === 'signup' ? colors.text : colors.secondary }]}>
                Sign up
              </Text>
            </Pressable>
          </View>

          {/* Form Card */}
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {mode === 'signup' ? (
              <>
                <View style={styles.field}>
                  <Text style={[styles.label, { color: colors.text }]}>Full name</Text>
                  <TextInput
                    value={fullName}
                    onChangeText={setFullName}
                    placeholder="e.g. Priya Deshmukh"
                    placeholderTextColor={colors.secondary}
                    style={[
                      styles.input,
                      { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text },
                    ]}
                  />
                </View>
                <View style={styles.field}>
                  <Text style={[styles.label, { color: colors.text }]}>City</Text>
                  <TextInput
                    value={city}
                    onChangeText={setCity}
                    placeholder="Bengaluru"
                    placeholderTextColor={colors.secondary}
                    style={[
                      styles.input,
                      { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text },
                    ]}
                  />
                </View>
              </>
            ) : null}

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.text }]}>Email</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={colors.secondary}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                style={[
                  styles.input,
                  { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text },
                ]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.text }]}>Password</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="At least 6 characters"
                placeholderTextColor={colors.secondary}
                secureTextEntry
                autoCapitalize="none"
                style={[
                  styles.input,
                  { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text },
                ]}
              />
            </View>

            {error ? (
              <View style={[styles.msgBox, { backgroundColor: PASTEL_ACCENTS.rose }]}>
                <AlertCircle size={16} color={PASTEL_ACCENTS.onPastel} />
                <Text style={styles.msgText}>{error}</Text>
              </View>
            ) : null}

            {notice ? (
              <View style={[styles.msgBox, { backgroundColor: PASTEL_ACCENTS.mint }]}>
                <ShieldCheck size={16} color={PASTEL_ACCENTS.onPastel} />
                <Text style={styles.msgText}>{notice}</Text>
              </View>
            ) : null}

            <Button
              title={mode === 'login' ? 'Sign in' : 'Create account'}
              onPress={handleSubmit}
              loading={loading}
              disabled={demoLoading !== null}
            />
          </View>

          {/* The ONLY two demo buttons allowed by requirements */}
          <View style={styles.dividerRow}>
            <View style={[styles.line, { backgroundColor: colors.border }]} />
            <Text style={[styles.orText, { color: colors.secondary }]}>OR TRY INSTANTLY</Text>
            <View style={[styles.line, { backgroundColor: colors.border }]} />
          </View>

          <View style={styles.demoRow}>
            <Button
              title="Try as buyer"
              variant="secondary"
              loading={demoLoading === 'buyer'}
              disabled={loading || demoLoading === 'seller'}
              onPress={() => handleDemoLogin('buyer')}
              icon={<ShoppingBag size={17} color={colors.text} />}
              style={styles.flex}
            />
            <Button
              title="Try as seller"
              variant="mint"
              loading={demoLoading === 'seller'}
              disabled={loading || demoLoading === 'buyer'}
              onPress={() => handleDemoLogin('seller')}
              icon={<Store size={17} color={PASTEL_ACCENTS.onPastel} />}
              style={styles.flex}
            />
          </View>
          <Text style={[styles.demoHint, { color: colors.secondary }]}>
            Buyer: Ananya Sharma · Seller: Riya Mehta (manual chat replies)
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: {
    padding: 20,
    gap: 16,
    paddingBottom: 40,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  logoMark: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: PASTEL_ACCENTS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontFamily: FONTS.headingBold,
    fontSize: 30,
  },
  subtitle: {
    fontFamily: FONTS.body,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 300,
  },
  alertCard: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    borderRadius: RADIUS.input,
    borderWidth: 1,
    alignItems: 'flex-start',
  },
  alertText: {
    flex: 1,
    fontFamily: FONTS.bodyMedium,
    fontSize: 13,
    lineHeight: 18,
    color: PASTEL_ACCENTS.onPastel,
  },
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: RADIUS.input,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
  },
  segmentText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 14,
  },
  card: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  field: {
    gap: 6,
  },
  label: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13,
  },
  input: {
    minHeight: 46,
    borderRadius: RADIUS.input,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: FONTS.body,
    fontSize: 15,
  },
  msgBox: {
    flexDirection: 'row',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    alignItems: 'flex-start',
  },
  msgText: {
    flex: 1,
    fontFamily: FONTS.bodyMedium,
    fontSize: 13,
    color: PASTEL_ACCENTS.onPastel,
    lineHeight: 18,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },
  line: { flex: 1, height: 1 },
  orText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
    letterSpacing: 0.4,
  },
  demoRow: {
    flexDirection: 'row',
    gap: 12,
  },
  demoHint: {
    fontFamily: FONTS.body,
    fontSize: 12,
    textAlign: 'center',
  },
});
