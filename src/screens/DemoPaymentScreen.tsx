import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  Landmark,
  Lock,
  QrCode,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react-native';
import { Button } from '../components/Button';
import { DemoQrCode } from '../components/DemoQrCode';
import { FONTS, PASTEL_ACCENTS, RADIUS } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { formatINR } from '../lib/format';
import { supabase } from '../lib/supabase';
import { Order, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'DemoPayment'>;

type PaymentMethod = 'upi' | 'card' | 'netbanking';
type Phase = 'select' | 'processing' | 'success' | 'failed';

const DEMO_BANKS = ['Demo Bank A', 'Demo Bank B', 'Demo Bank C'] as const;
const QR_DURATION_SECONDS = 300; // 5 minutes

export function DemoPaymentScreen({ route, navigation }: Props) {
  const {
    productId,
    offerId,
    totalAmount,
    productBrand,
    productName,
    addressSnapshot,
  } = route.params;
  const { colors } = useTheme();

  const [phase, setPhase] = useState<Phase>('select');
  const [method, setMethod] = useState<PaymentMethod>('upi');

  // UPI state
  const [upiMode, setUpiMode] = useState<'qr' | 'id'>('qr');
  const [secondsLeft, setSecondsLeft] = useState(QR_DURATION_SECONDS);
  const [qrNonce, setQrNonce] = useState(() => Math.random().toString(36).slice(2, 7).toUpperCase());

  // Card state (strictly locked & prefilled)
  const [cardStep, setCardStep] = useState<'details' | 'otp'>('details');

  // Netbanking state (strictly made-up banks, NO login/password fields)
  const [selectedBank, setSelectedBank] = useState<(typeof DEMO_BANKS)[number]>('Demo Bank A');
  const [netStep, setNetStep] = useState<'pick' | 'confirm'>('pick');

  // Result state
  const [resultOrder, setResultOrder] = useState<Order | null>(null);
  const [resultPaymentId, setResultPaymentId] = useState('');
  const [resultMethodLabel, setResultMethodLabel] = useState('');
  const [resultAmount, setResultAmount] = useState(totalAmount);
  const [resultDate, setResultDate] = useState('');
  const [failureReason, setFailureReason] = useState('');

  // Processing pulse animation
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (phase !== 'processing') return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [phase, pulse]);

  // 5-minute countdown for UPI QR
  useEffect(() => {
    if (phase !== 'select' || method !== 'upi' || upiMode !== 'qr') return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [phase, method, upiMode]);

  const countdownLabel = useMemo(() => {
    const m = Math.floor(secondsLeft / 60);
    const s = secondsLeft % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }, [secondsLeft]);

  // Strictly plain demo text — NEVER a upi:// payment link
  const qrPayload = useMemo(
    () =>
      `REWEAR DEMO PAYMENT | AMOUNT: INR ${totalAmount} | ITEM: ${productBrand} ${productName} | REF: ${qrNonce} | NO REAL MONEY`,
    [totalAmount, productBrand, productName, qrNonce],
  );

  const handleRefreshQr = () => {
    setSecondsLeft(QR_DURATION_SECONDS);
    setQrNonce(Math.random().toString(36).slice(2, 7).toUpperCase());
  };

  const runDemoPayment = async (outcome: 'success' | 'failed') => {
    setPhase('processing');
    setFailureReason('');

    const startedAt = Date.now();

    const { data, error } = await supabase.functions.invoke('process-demo-payment', {
      body: {
        product_id: productId,
        offer_id: offerId || null,
        address_snapshot: addressSnapshot,
        payment_method: method,
        demo_bank_name: method === 'netbanking' ? selectedBank : undefined,
        outcome,
      },
    });

    // Keep processing animation visible briefly (~900ms min) for clear feedback
    const elapsed = Date.now() - startedAt;
    if (elapsed < 900) {
      await new Promise((resolve) => setTimeout(resolve, 900 - elapsed));
    }

    if (error || !data) {
      setFailureReason(
        error?.message || 'Could not reach payment service. Please ensure the process-demo-payment Edge Function is deployed.',
      );
      setPhase('failed');
      return;
    }

    const paidDate = new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(data.paid_at ? new Date(data.paid_at) : new Date());

    setResultPaymentId(data.payment_id || '');
    setResultMethodLabel(
      data.method_label ||
        (method === 'upi' ? 'UPI · Demo' : method === 'card' ? 'Card · Demo' : `Netbanking · ${selectedBank}`),
    );
    setResultAmount(data.amount ?? totalAmount);
    setResultDate(paidDate);

    if (outcome === 'failed' || data.status !== 'success' || !data.order) {
      setFailureReason(data.error || 'Demo payment was declined. No order was placed.');
      setPhase('failed');
      return;
    }

    setResultOrder(data.order as Order);
    setPhase('success');
  };

  const resetToRetry = () => {
    setFailureReason('');
    setPhase('select');
  };

  const switchMethod = (next: PaymentMethod) => {
    setMethod(next);
    if (next === 'card') setCardStep('details');
    if (next === 'netbanking') setNetStep('pick');
  };

  const pulseScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.12],
  });

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        {phase === 'select' ? (
          <Pressable
            onPress={() => navigation.goBack()}
            hitSlop={10}
            accessibilityLabel="Back to order summary"
          >
            <ArrowLeft size={22} color={colors.text} />
          </Pressable>
        ) : (
          <View style={{ width: 22 }} />
        )}
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Payment</Text>
          <Text style={[styles.headerSub, { color: colors.secondary }]}>
            Total payable: {formatINR(totalAmount)}
          </Text>
        </View>
      </View>

      {/* Mandatory prominent banner */}
      <View style={styles.demoBanner}>
        <AlertTriangle size={16} color={PASTEL_ACCENTS.onPastel} strokeWidth={2.2} />
        <Text style={styles.demoBannerText}>Demo payment - no real money</Text>
      </View>

      {/* PROCESSING STATE */}
      {phase === 'processing' ? (
        <View style={styles.centerState}>
          <Animated.View
            style={[
              styles.processingCircle,
              {
                transform: [{ scale: pulseScale }],
              },
            ]}
          >
            <ActivityIndicator size="large" color={PASTEL_ACCENTS.onPastel} />
          </Animated.View>
          <Text style={[styles.stateTitle, { color: colors.text }]}>Processing demo payment</Text>
          <Text style={[styles.stateDesc, { color: colors.secondary }]}>
            Calculating total on server and reserving your item...
          </Text>
        </View>
      ) : null}

      {/* SUCCESS STATE */}
      {phase === 'success' ? (
        <ScrollView contentContainerStyle={styles.resultScroll} showsVerticalScrollIndicator={false}>
          <View style={styles.successCircle}>
            <CheckCircle2 size={42} color={PASTEL_ACCENTS.onPastel} strokeWidth={2.2} />
          </View>
          <Text style={[styles.stateTitle, { color: colors.text }]}>Payment successful</Text>
          <Text style={[styles.stateDesc, { color: colors.secondary }]}>
            Your demo payment is secured in Demo Escrow until you confirm delivery.
          </Text>

          <View style={[styles.receiptCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.receiptRow}>
              <Text style={[styles.receiptKey, { color: colors.secondary }]}>Payment ID</Text>
              <Text style={[styles.receiptVal, { color: colors.text }]} selectable>
                {resultPaymentId}
              </Text>
            </View>
            <View style={styles.receiptRow}>
              <Text style={[styles.receiptKey, { color: colors.secondary }]}>Amount</Text>
              <Text style={[styles.receiptVal, { color: colors.text }]}>
                {formatINR(resultAmount)}
              </Text>
            </View>
            <View style={styles.receiptRow}>
              <Text style={[styles.receiptKey, { color: colors.secondary }]}>Method</Text>
              <Text style={[styles.receiptVal, { color: colors.text }]}>{resultMethodLabel}</Text>
            </View>
            <View style={styles.receiptRow}>
              <Text style={[styles.receiptKey, { color: colors.secondary }]}>Date</Text>
              <Text style={[styles.receiptVal, { color: colors.text }]}>{resultDate}</Text>
            </View>
            {resultOrder ? (
              <View style={styles.receiptRow}>
                <Text style={[styles.receiptKey, { color: colors.secondary }]}>Order number</Text>
                <Text style={[styles.receiptVal, { color: colors.text }]}>
                  {resultOrder.order_number}
                </Text>
              </View>
            ) : null}
          </View>

          <Button
            title="Track order"
            variant="mint"
            onPress={() => {
              if (resultOrder) {
                navigation.replace('OrderTracking', { orderId: resultOrder.id });
              }
            }}
            style={styles.fullBtn}
          />
        </ScrollView>
      ) : null}

      {/* FAILURE STATE */}
      {phase === 'failed' ? (
        <View style={styles.centerState}>
          <View style={styles.failCircle}>
            <XCircle size={42} color={PASTEL_ACCENTS.onPastel} strokeWidth={2.2} />
          </View>
          <Text style={[styles.stateTitle, { color: colors.text }]}>Payment failed</Text>
          <Text style={[styles.stateDesc, { color: colors.secondary }]}>
            {failureReason || 'The demo payment was declined. No item was purchased.'}
          </Text>
          <View style={styles.failActions}>
            <Button title="Try again" variant="primary" onPress={resetToRetry} />
            <Button
              title="Back to checkout"
              variant="outline"
              onPress={() => navigation.goBack()}
            />
          </View>
        </View>
      ) : null}

      {/* SELECT & PAY FLOW */}
      {phase === 'select' ? (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Order mini summary */}
          <View style={[styles.summaryBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.summaryBrand, { color: colors.primaryText }]}>{productBrand}</Text>
              <Text style={[styles.summaryName, { color: colors.text }]} numberOfLines={1}>
                {productName}
              </Text>
            </View>
            <Text style={[styles.summaryAmount, { color: colors.text }]}>
              {formatINR(totalAmount)}
            </Text>
          </View>

          {/* Method selector pills */}
          <View style={[styles.methodTabs, { backgroundColor: colors.cardAlt, borderColor: colors.border }]}>
            {([
              { id: 'upi', label: 'UPI', Icon: QrCode },
              { id: 'card', label: 'Card', Icon: CreditCard },
              { id: 'netbanking', label: 'Netbanking', Icon: Landmark },
            ] as const).map(({ id, label, Icon }) => {
              const active = method === id;
              return (
                <Pressable
                  key={id}
                  onPress={() => switchMethod(id)}
                  style={[
                    styles.methodTab,
                    active && { backgroundColor: PASTEL_ACCENTS.primary },
                  ]}
                >
                  <Icon
                    size={16}
                    color={active ? PASTEL_ACCENTS.onPastel : colors.secondary}
                    strokeWidth={2.2}
                  />
                  <Text
                    style={[
                      styles.methodTabText,
                      { color: active ? PASTEL_ACCENTS.onPastel : colors.text },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* ================== 1. UPI ================== */}
          {method === 'upi' ? (
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.upiToggleRow}>
                <Pressable
                  onPress={() => setUpiMode('qr')}
                  style={[
                    styles.miniChip,
                    {
                      backgroundColor: upiMode === 'qr' ? PASTEL_ACCENTS.lavender : colors.cardAlt,
                      borderColor: upiMode === 'qr' ? PASTEL_ACCENTS.onPastel : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.miniChipText,
                      { color: upiMode === 'qr' ? PASTEL_ACCENTS.onPastel : colors.text },
                    ]}
                  >
                    Demo QR Code
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setUpiMode('id')}
                  style={[
                    styles.miniChip,
                    {
                      backgroundColor: upiMode === 'id' ? PASTEL_ACCENTS.lavender : colors.cardAlt,
                      borderColor: upiMode === 'id' ? PASTEL_ACCENTS.onPastel : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.miniChipText,
                      { color: upiMode === 'id' ? PASTEL_ACCENTS.onPastel : colors.text },
                    ]}
                  >
                    UPI ID
                  </Text>
                </Pressable>
              </View>

              {upiMode === 'qr' ? (
                <View style={styles.qrSection}>
                  <DemoQrCode value={qrPayload} size={184} />
                  <Text style={[styles.qrAmount, { color: colors.text }]}>
                    {formatINR(totalAmount)}
                  </Text>
                  <View style={styles.timerPill}>
                    <Clock size={14} color={PASTEL_ACCENTS.onPastel} strokeWidth={2.2} />
                    <Text style={styles.timerText}>
                      {secondsLeft > 0 ? `Expires in ${countdownLabel}` : 'QR expired'}
                    </Text>
                  </View>
                  {secondsLeft === 0 ? (
                    <Button
                      title="Refresh QR"
                      variant="outline"
                      compact
                      icon={<RefreshCw size={15} color={colors.text} />}
                      onPress={handleRefreshQr}
                    />
                  ) : null}
                  <Text style={[styles.qrCaption, { color: colors.secondary }]}>
                    Contains plain demo text only — never a real upi:// payment link.
                  </Text>
                </View>
              ) : (
                <View style={styles.fieldGroup}>
                  <View style={styles.lockHeader}>
                    <Text style={[styles.label, { color: colors.text }]}>Demo UPI ID</Text>
                    <View style={styles.lockedBadge}>
                      <Lock size={12} color={PASTEL_ACCENTS.onPastel} />
                      <Text style={styles.lockedBadgeText}>Prefilled & locked</Text>
                    </View>
                  </View>
                  <TextInput
                    value="demo@rewear"
                    editable={false}
                    style={[
                      styles.inputLocked,
                      { backgroundColor: colors.cardAlt, borderColor: colors.border, color: colors.text },
                    ]}
                  />
                  <Text style={[styles.hintText, { color: colors.secondary }]}>
                    Real UPI IDs and PINs are never requested or stored.
                  </Text>
                </View>
              )}

              <View style={styles.outcomeStack}>
                <Button
                  title="Pay successfully"
                  variant="mint"
                  disabled={upiMode === 'qr' && secondsLeft === 0}
                  onPress={() => runDemoPayment('success')}
                />
                <Button
                  title="Fail payment"
                  variant="rose"
                  onPress={() => runDemoPayment('failed')}
                />
              </View>
            </View>
          ) : null}

          {/* ================== 2. CARD ================== */}
          {method === 'card' ? (
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {cardStep === 'details' ? (
                <>
                  <View style={styles.lockHeader}>
                    <Text style={[styles.cardTitle, { color: colors.text }]}>Demo card details</Text>
                    <View style={styles.lockedBadge}>
                      <Lock size={12} color={PASTEL_ACCENTS.onPastel} />
                      <Text style={styles.lockedBadgeText}>Locked</Text>
                    </View>
                  </View>

                  <View style={styles.field}>
                    <Text style={[styles.label, { color: colors.secondary }]}>Card number</Text>
                    <TextInput
                      value="4111 1111 1111 1111"
                      editable={false}
                      style={[
                        styles.inputLocked,
                        { backgroundColor: colors.cardAlt, borderColor: colors.border, color: colors.text },
                      ]}
                    />
                  </View>

                  <View style={styles.field}>
                    <Text style={[styles.label, { color: colors.secondary }]}>Name on card</Text>
                    <TextInput
                      value="Demo User"
                      editable={false}
                      style={[
                        styles.inputLocked,
                        { backgroundColor: colors.cardAlt, borderColor: colors.border, color: colors.text },
                      ]}
                    />
                  </View>

                  <View style={styles.row2}>
                    <View style={[styles.field, { flex: 1 }]}>
                      <Text style={[styles.label, { color: colors.secondary }]}>Expiry</Text>
                      <TextInput
                        value="12/30"
                        editable={false}
                        style={[
                          styles.inputLocked,
                          { backgroundColor: colors.cardAlt, borderColor: colors.border, color: colors.text },
                        ]}
                      />
                    </View>
                    <View style={[styles.field, { flex: 1 }]}>
                      <Text style={[styles.label, { color: colors.secondary }]}>CVV</Text>
                      <TextInput
                        value="123"
                        editable={false}
                        style={[
                          styles.inputLocked,
                          { backgroundColor: colors.cardAlt, borderColor: colors.border, color: colors.text },
                        ]}
                      />
                    </View>
                  </View>

                  <Text style={[styles.hintText, { color: colors.secondary }]}>
                    This is a non-editable test card. Real card details are never accepted or saved.
                  </Text>

                  <Button
                    title="Continue to OTP"
                    variant="primary"
                    onPress={() => setCardStep('otp')}
                  />
                </>
              ) : (
                <>
                  <View style={styles.lockHeader}>
                    <Text style={[styles.cardTitle, { color: colors.text }]}>Demo OTP verification</Text>
                    <View style={styles.lockedBadge}>
                      <Lock size={12} color={PASTEL_ACCENTS.onPastel} />
                      <Text style={styles.lockedBadgeText}>Prefilled</Text>
                    </View>
                  </View>
                  <Text style={[styles.hintText, { color: colors.secondary }]}>
                    Simulated 2-step check for Demo User card ending 1111. No SMS is sent.
                  </Text>
                  <TextInput
                    value="123456"
                    editable={false}
                    style={[
                      styles.otpBox,
                      { backgroundColor: colors.cardAlt, borderColor: colors.border, color: colors.text },
                    ]}
                  />
                  <Pressable onPress={() => setCardStep('details')} style={styles.backLink}>
                    <Text style={[styles.backLinkText, { color: colors.primaryText }]}>
                      Back to card details
                    </Text>
                  </Pressable>

                  <View style={styles.outcomeStack}>
                    <Button
                      title="Pay successfully"
                      variant="mint"
                      onPress={() => runDemoPayment('success')}
                    />
                    <Button
                      title="Fail payment"
                      variant="rose"
                      onPress={() => runDemoPayment('failed')}
                    />
                  </View>
                </>
              )}
            </View>
          ) : null}

          {/* ================== 3. NETBANKING ================== */}
          {method === 'netbanking' ? (
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {netStep === 'pick' ? (
                <>
                  <Text style={[styles.cardTitle, { color: colors.text }]}>Choose a demo bank</Text>
                  <Text style={[styles.hintText, { color: colors.secondary }]}>
                    Fictional banks for testing only. No login or password is required.
                  </Text>
                  <View style={styles.bankList}>
                    {DEMO_BANKS.map((bank) => {
                      const active = selectedBank === bank;
                      return (
                        <Pressable
                          key={bank}
                          onPress={() => setSelectedBank(bank)}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: active }}
                          style={[
                            styles.bankRow,
                            {
                              backgroundColor: active ? colors.primarySoft : colors.cardAlt,
                              borderColor: active ? PASTEL_ACCENTS.primary : colors.border,
                              borderWidth: active ? 2 : 1,
                            },
                          ]}
                        >
                          <View style={[styles.bankIcon, { backgroundColor: PASTEL_ACCENTS.lavender }]}>
                            <Landmark size={18} color={PASTEL_ACCENTS.onPastel} strokeWidth={2.1} />
                          </View>
                          <Text style={[styles.bankName, { color: colors.text }]}>{bank}</Text>
                          <View style={[styles.radioOuter, { borderColor: colors.text }]}>
                            {active ? <View style={[styles.radioInner, { backgroundColor: colors.text }]} /> : null}
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Button
                    title={`Continue with ${selectedBank}`}
                    variant="primary"
                    onPress={() => setNetStep('confirm')}
                  />
                </>
              ) : (
                <>
                  <View style={styles.bankConfirmHead}>
                    <View style={[styles.bankIcon, { backgroundColor: PASTEL_ACCENTS.mint }]}>
                      <Landmark size={20} color={PASTEL_ACCENTS.onPastel} strokeWidth={2.1} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.cardTitle, { color: colors.text }]}>{selectedBank}</Text>
                      <Text style={[styles.hintText, { color: colors.secondary }]}>
                        Confirm demo transfer of {formatINR(totalAmount)}
                      </Text>
                    </View>
                  </View>

                  <View style={[styles.noLoginNote, { backgroundColor: colors.primarySoft, borderColor: colors.border }]}>
                    <ShieldCheck size={18} color={colors.primaryText} />
                    <Text style={[styles.noLoginText, { color: colors.text }]}>
                      No bank login, customer ID, or password needed in Demo Mode.
                    </Text>
                  </View>

                  <Pressable onPress={() => setNetStep('pick')} style={styles.backLink}>
                    <Text style={[styles.backLinkText, { color: colors.primaryText }]}>
                      Change demo bank
                    </Text>
                  </Pressable>

                  <View style={styles.outcomeStack}>
                    <Button
                      title="Pay successfully"
                      variant="mint"
                      onPress={() => runDemoPayment('success')}
                    />
                    <Button
                      title="Fail payment"
                      variant="rose"
                      onPress={() => runDemoPayment('failed')}
                    />
                  </View>
                </>
              )}
            </View>
          ) : null}

          <View style={[styles.securityFoot, { backgroundColor: colors.cardAlt, borderColor: colors.border }]}>
            <ShieldCheck size={16} color={colors.primaryText} />
            <Text style={[styles.securityFootText, { color: colors.secondary }]}>
              Order amount is calculated server-side by a Supabase Edge Function. No real card, UPI, PIN, or bank details are collected or stored.
            </Text>
          </View>
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontFamily: FONTS.headingBold,
    fontSize: 19,
  },
  headerSub: {
    fontFamily: FONTS.body,
    fontSize: 12,
  },
  demoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: PASTEL_ACCENTS.butter,
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#DEBE60',
  },
  demoBannerText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 13,
    color: PASTEL_ACCENTS.onPastel,
  },
  scroll: {
    padding: 16,
    gap: 14,
    paddingBottom: 32,
  },
  summaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 14,
    borderRadius: RADIUS.card,
    borderWidth: 1,
  },
  summaryBrand: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
  },
  summaryName: {
    fontFamily: FONTS.headingBold,
    fontSize: 15,
  },
  summaryAmount: {
    fontFamily: FONTS.headingBold,
    fontSize: 19,
  },
  methodTabs: {
    flexDirection: 'row',
    borderRadius: RADIUS.input,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  methodTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 9,
  },
  methodTabText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13,
  },
  card: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  cardTitle: {
    fontFamily: FONTS.headingBold,
    fontSize: 17,
  },
  upiToggleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  miniChip: {
    flex: 1,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    paddingVertical: 8,
    alignItems: 'center',
  },
  miniChipText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13,
  },
  qrSection: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  qrAmount: {
    fontFamily: FONTS.headingBold,
    fontSize: 22,
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: PASTEL_ACCENTS.butter,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  timerText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 13,
    color: PASTEL_ACCENTS.onPastel,
  },
  qrCaption: {
    fontFamily: FONTS.body,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
  },
  fieldGroup: { gap: 8 },
  lockHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  lockedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: PASTEL_ACCENTS.peach,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  lockedBadgeText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
    color: PASTEL_ACCENTS.onPastel,
  },
  field: { gap: 5 },
  label: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13,
  },
  inputLocked: {
    minHeight: 46,
    borderRadius: RADIUS.input,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: FONTS.bodySemiBold,
    fontSize: 15,
  },
  otpBox: {
    minHeight: 54,
    borderRadius: RADIUS.input,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: FONTS.headingBold,
    fontSize: 24,
    letterSpacing: 8,
    textAlign: 'center',
  },
  row2: { flexDirection: 'row', gap: 12 },
  hintText: {
    fontFamily: FONTS.body,
    fontSize: 12,
    lineHeight: 17,
  },
  backLink: {
    alignSelf: 'flex-start',
    paddingVertical: 2,
  },
  backLinkText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13,
  },
  bankList: { gap: 10 },
  bankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: RADIUS.input,
  },
  bankIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bankName: {
    flex: 1,
    fontFamily: FONTS.bodyBold,
    fontSize: 15,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  bankConfirmHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  noLoginNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: RADIUS.input,
    borderWidth: 1,
  },
  noLoginText: {
    flex: 1,
    fontFamily: FONTS.bodyMedium,
    fontSize: 13,
    lineHeight: 18,
  },
  outcomeStack: {
    gap: 10,
    marginTop: 4,
  },
  securityFoot: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    borderRadius: RADIUS.input,
    borderWidth: 1,
    alignItems: 'flex-start',
  },
  securityFootText: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 12,
    lineHeight: 17,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 14,
  },
  processingCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: PASTEL_ACCENTS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  successCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: PASTEL_ACCENTS.mint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  failCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: PASTEL_ACCENTS.rose,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  stateTitle: {
    fontFamily: FONTS.headingBold,
    fontSize: 24,
    textAlign: 'center',
  },
  stateDesc: {
    fontFamily: FONTS.body,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  resultScroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 14,
  },
  receiptCard: {
    width: '100%',
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 16,
    gap: 12,
    marginVertical: 6,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  receiptKey: {
    fontFamily: FONTS.body,
    fontSize: 13,
  },
  receiptVal: {
    fontFamily: FONTS.bodyBold,
    fontSize: 13,
    textAlign: 'right',
    flexShrink: 1,
  },
  failActions: {
    width: '100%',
    gap: 10,
    marginTop: 8,
  },
  fullBtn: {
    width: '100%',
  },
});
