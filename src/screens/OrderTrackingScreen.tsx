import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  HelpCircle,
  MapPin,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react-native';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { ORDER_STAGES } from '../constants/catalog';
import { FONTS, PASTEL_ACCENTS, RADIUS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { formatINR, paymentStatusLabel } from '../lib/format';
import { resolveImageSource } from '../lib/imageMap';
import { supabase } from '../lib/supabase';
import { Order, OrderStage, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'OrderTracking'>;

export function OrderTrackingScreen({ route, navigation }: Props) {
  const { orderId } = route.params;
  const { colors } = useTheme();
  const { user } = useAuth();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOrder = useCallback(async () => {
    setError(null);
    const { data, error: dbErr } = await supabase
      .from('orders')
      .select('*, product:products(*), buyer:profiles!buyer_id(*), seller:profiles!seller_id(*)')
      .eq('id', orderId)
      .single();

    if (dbErr || !data) {
      setError(dbErr?.message || 'Order not found.');
    } else {
      setOrder(data as Order);
    }
    setLoading(false);
  }, [orderId]);

  useEffect(() => {
    loadOrder();
    const channel = supabase
      .channel(`order-${orderId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${orderId}` },
        () => loadOrder(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [orderId, loadOrder]);

  const isSeller = Boolean(user && order && user.id === order.seller_id);
  const isBuyer = Boolean(user && order && user.id === order.buyer_id);

  const currentIdx = order ? ORDER_STAGES.findIndex((s) => s.key === order.stage) : 0;
  const nextStage: OrderStage | null =
    currentIdx >= 0 && currentIdx < ORDER_STAGES.length - 1
      ? ORDER_STAGES[currentIdx + 1].key
      : null;

  const handleAdvanceStage = async () => {
    if (!order || !nextStage) return;
    setBusy(true);
    const { error: rpcErr } = await supabase.rpc('seller_advance_order_stage', {
      p_order_id: order.id,
      p_next_stage: nextStage,
    });
    setBusy(false);
    if (rpcErr) {
      Alert.alert('Update failed', rpcErr.message);
      return;
    }
    loadOrder();
  };

  const handleConfirmDelivery = () => {
    if (!order) return;
    Alert.alert(
      'Confirm delivery',
      'Only confirm after inspecting your item against its Condition Swing Tag. This releases Demo Escrow to the seller.',
      [
        { text: 'Not yet', style: 'cancel' },
        {
          text: 'Confirm receipt',
          onPress: async () => {
            setBusy(true);
            const { error: rpcErr } = await supabase.rpc('buyer_confirm_delivery', {
              p_order_id: order.id,
            });
            setBusy(false);
            if (rpcErr) Alert.alert('Could not confirm', rpcErr.message);
            else loadOrder();
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primaryText} />
        </View>
      </SafeAreaView>
    );
  }

  if (error || !order) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} hitSlop={10}>
            <ArrowLeft size={22} color={colors.text} />
          </Pressable>
          <Text style={[styles.title, { color: colors.text }]}>Order tracking</Text>
        </View>
        <View style={styles.pad}>
          <EmptyState
            icon={<AlertCircle size={24} color={colors.primaryText} />}
            title="Order unavailable"
            description={error || 'Could not load this order.'}
            actionLabel="Go back"
            onAction={() => navigation.goBack()}
          />
        </View>
      </SafeAreaView>
    );
  }

  const canBuyerConfirm =
    isBuyer &&
    order.payment_status !== 'released_demo' &&
    (order.stage === 'Out for delivery' || order.stage === 'Delivered');

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'bottom']}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} accessibilityLabel="Back">
          <ArrowLeft size={22} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>Order {order.order_number}</Text>
          <Text style={[styles.subTitle, { color: colors.secondary }]}>
            {order.estimated_delivery || 'Estimated delivery in 3–5 days'}
          </Text>
        </View>
        <Pressable
          onPress={() => setHelpOpen(true)}
          accessibilityLabel="Help and support"
          style={[styles.helpBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <HelpCircle size={19} color={colors.text} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Item Card */}
        <Pressable
          onPress={() => navigation.navigate('ProductDetails', { productId: order.product_id })}
          style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <View style={styles.itemRow}>
            <Image
              source={resolveImageSource(order.product?.images?.[0])}
              style={styles.thumb}
              contentFit="cover"
            />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={[styles.brand, { color: colors.primaryText }]}>
                {order.product?.brand || 'ReWear Item'}
              </Text>
              <Text style={[styles.itemName, { color: colors.text }]} numberOfLines={2}>
                {order.product?.name || 'Pre-owned fashion item'}
              </Text>
              <Text style={[styles.itemMeta, { color: colors.secondary }]}>
                {formatINR(order.total_amount)} total · {isBuyer ? `Sold by ${order.seller?.full_name || 'Seller'}` : `Buyer: ${order.buyer?.full_name || 'Buyer'}`}
              </Text>
            </View>
          </View>
        </Pressable>

        {/* Payment & Escrow Status */}
        <View style={[styles.escrowCard, { backgroundColor: PASTEL_ACCENTS.mint, borderColor: '#7CC6A6' }]}>
          <ShieldCheck size={22} color={PASTEL_ACCENTS.onPastel} strokeWidth={2.2} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.escrowTitle}>{paymentStatusLabel(order.payment_status)}</Text>
            <Text style={styles.escrowSub}>
              {order.payment_id || order.razorpay_payment_id
                ? `Payment ID: ${order.payment_id || order.razorpay_payment_id} · ${order.payment_method_label}`
                : order.payment_method_label}
            </Text>
          </View>
        </View>

        {/* 5-Stage Progress Tracker */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Delivery progress</Text>
          <View style={styles.timeline}>
            {ORDER_STAGES.map((st, idx) => {
              const completed = idx < currentIdx || (idx === currentIdx && order.payment_status === 'released_demo');
              const active = idx === currentIdx && !completed;
              const ts = order.stage_timestamps?.[st.key];
              const isLast = idx === ORDER_STAGES.length - 1;
              return (
                <View key={st.key} style={styles.stageRow}>
                  <View style={styles.railCol}>
                    <View
                      style={[
                        styles.node,
                        completed
                          ? { backgroundColor: PASTEL_ACCENTS.mint, borderColor: PASTEL_ACCENTS.onPastel }
                          : active
                          ? { backgroundColor: PASTEL_ACCENTS.primary, borderColor: PASTEL_ACCENTS.onPastel }
                          : { backgroundColor: colors.cardAlt, borderColor: colors.border },
                      ]}
                    >
                      {completed ? (
                        <Check size={12} color={PASTEL_ACCENTS.onPastel} strokeWidth={3} />
                      ) : active ? (
                        <View style={styles.activeDot} />
                      ) : null}
                    </View>
                    {!isLast ? (
                      <View
                        style={[
                          styles.railLine,
                          {
                            backgroundColor: idx < currentIdx ? PASTEL_ACCENTS.mint : colors.border,
                          },
                        ]}
                      />
                    ) : null}
                  </View>
                  <View style={styles.stageContent}>
                    <View style={styles.stageHead}>
                      <Text
                        style={[
                          styles.stageTitle,
                          { color: completed || active ? colors.text : colors.secondary },
                        ]}
                      >
                        {st.title}
                      </Text>
                      {ts ? (
                        <Text style={[styles.stageTime, { color: colors.secondary }]}>{ts}</Text>
                      ) : null}
                    </View>
                    <Text style={[styles.stageSub, { color: colors.secondary }]}>{st.subtitle}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Courier & Shipping Address */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.infoRow}>
            <Truck size={18} color={colors.primaryText} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.infoLabel, { color: colors.text }]}>{order.courier_name}</Text>
              <Text style={[styles.infoSub, { color: colors.secondary }]}>
                Tracking ID: {order.tracking_id || 'Pending pickup'}
              </Text>
            </View>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.infoRow}>
            <MapPin size={18} color={colors.primaryText} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.infoLabel, { color: colors.text }]}>
                {order.address_snapshot?.recipient_name} ({order.address_snapshot?.label})
              </Text>
              <Text style={[styles.infoSub, { color: colors.secondary }]}>
                {order.address_snapshot?.line1}
                {order.address_snapshot?.line2 ? `, ${order.address_snapshot.line2}` : ''}
                {`\n${order.address_snapshot?.city}, ${order.address_snapshot?.state} – ${order.address_snapshot?.pincode}`}
              </Text>
            </View>
          </View>
        </View>

        {/* Cost Summary */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Payment summary</Text>
          <View style={styles.sumRow}>
            <Text style={[styles.sumKey, { color: colors.secondary }]}>Item price</Text>
            <Text style={[styles.sumVal, { color: colors.text }]}>{formatINR(order.item_price)}</Text>
          </View>
          <View style={styles.sumRow}>
            <Text style={[styles.sumKey, { color: colors.secondary }]}>Shipping</Text>
            <Text style={[styles.sumVal, { color: colors.text }]}>{formatINR(order.shipping_fee)}</Text>
          </View>
          <View style={styles.sumRow}>
            <Text style={[styles.sumKey, { color: colors.secondary }]}>Buyer protection (Demo)</Text>
            <Text style={[styles.sumVal, { color: colors.text }]}>{formatINR(order.protection_fee)}</Text>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.sumRow}>
            <Text style={[styles.totalKey, { color: colors.text }]}>Total</Text>
            <Text style={[styles.totalVal, { color: colors.text }]}>{formatINR(order.total_amount)}</Text>
          </View>
        </View>

        <Button
          title="Help & support"
          variant="outline"
          icon={<HelpCircle size={17} color={colors.text} />}
          onPress={() => setHelpOpen(true)}
        />
      </ScrollView>

      {/* Role-scoped action footer */}
      {isSeller && nextStage ? (
        <View style={[styles.footer, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
          <Button
            title={`Mark as ${nextStage}`}
            variant="primary"
            loading={busy}
            onPress={handleAdvanceStage}
          />
        </View>
      ) : null}

      {canBuyerConfirm ? (
        <View style={[styles.footer, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
          <Button
            title="Confirm delivery & release escrow"
            variant="mint"
            loading={busy}
            onPress={handleConfirmDelivery}
          />
        </View>
      ) : null}

      {/* Help Modal */}
      <Modal visible={helpOpen} transparent animationType="slide" onRequestClose={() => setHelpOpen(false)}>
        <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
          <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.sheetHead}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>Order help & support</Text>
              <Pressable onPress={() => setHelpOpen(false)} hitSlop={10}>
                <X size={22} color={colors.text} />
              </Pressable>
            </View>
            <Text style={[styles.helpText, { color: colors.secondary }]}>
              If your order arrives damaged, differs from the Condition Swing Tag, or misses delivery, keep Escrow on hold and reach out at support@rewear.app quoting order {order.order_number}.
            </Text>
            <Text style={[styles.helpText, { color: colors.secondary }]}>
              Escrow payouts in this app run in Demo Mode — no real funds are held or disbursed.
            </Text>
            <Button title="Close" onPress={() => setHelpOpen(false)} />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pad: { paddingHorizontal: 16 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  title: { fontFamily: FONTS.headingBold, fontSize: 18 },
  subTitle: { fontFamily: FONTS.body, fontSize: 12 },
  helpBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { padding: 16, gap: 14, paddingBottom: 28 },
  card: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  cardTitle: { fontFamily: FONTS.headingBold, fontSize: 16 },
  itemRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  thumb: { width: 64, height: 64, borderRadius: 12 },
  brand: { fontFamily: FONTS.bodyBold, fontSize: 12 },
  itemName: { fontFamily: FONTS.headingBold, fontSize: 16 },
  itemMeta: { fontFamily: FONTS.body, fontSize: 13 },
  escrowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: RADIUS.card,
    borderWidth: 1,
  },
  escrowTitle: { fontFamily: FONTS.headingBold, fontSize: 15, color: PASTEL_ACCENTS.onPastel },
  escrowSub: { fontFamily: FONTS.body, fontSize: 12, color: PASTEL_ACCENTS.onPastel },
  timeline: { marginTop: 4 },
  stageRow: { flexDirection: 'row', gap: 12, minHeight: 54 },
  railCol: { alignItems: 'center', width: 24 },
  node: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: PASTEL_ACCENTS.onPastel,
  },
  railLine: { flex: 1, width: 2, marginVertical: 2 },
  stageContent: { flex: 1, paddingBottom: 14, gap: 2 },
  stageHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  stageTitle: { fontFamily: FONTS.bodyBold, fontSize: 14 },
  stageTime: { fontFamily: FONTS.body, fontSize: 12 },
  stageSub: { fontFamily: FONTS.body, fontSize: 12, lineHeight: 17 },
  infoRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  infoLabel: { fontFamily: FONTS.bodyBold, fontSize: 14 },
  infoSub: { fontFamily: FONTS.body, fontSize: 13, lineHeight: 19 },
  divider: { height: 1, marginVertical: 2 },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between' },
  sumKey: { fontFamily: FONTS.body, fontSize: 14 },
  sumVal: { fontFamily: FONTS.bodySemiBold, fontSize: 14 },
  totalKey: { fontFamily: FONTS.bodyBold, fontSize: 15 },
  totalVal: { fontFamily: FONTS.headingBold, fontSize: 18 },
  footer: { padding: 16, borderTopWidth: 1 },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 14,
  },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sheetTitle: { fontFamily: FONTS.headingBold, fontSize: 20 },
  helpText: { fontFamily: FONTS.body, fontSize: 14, lineHeight: 20 },
});
