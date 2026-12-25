import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { CompositeNavigationProp, useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Package } from 'lucide-react-native';
import { EmptyState } from '../components/EmptyState';
import { FONTS, PASTEL_ACCENTS, RADIUS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { formatINR, paymentStatusLabel } from '../lib/format';
import { resolveImageSource } from '../lib/imageMap';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { Order, RootStackParamList, TabParamList } from '../types';

type OrdersNav = CompositeNavigationProp<
  BottomTabNavigationProp<TabParamList, 'OrdersTab'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export function OrdersListScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const navigation = useNavigation<OrdersNav>();

  const [tab, setTab] = useState<'buying' | 'selling'>('buying');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadOrders = useCallback(
    async (isRefresh = false) => {
      if (!user || !isSupabaseConfigured) {
        setOrders([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      const { data } = await supabase
        .from('orders')
        .select('*, product:products(*), buyer:profiles!buyer_id(*), seller:profiles!seller_id(*)')
        .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
        .order('created_at', { ascending: false });

      setOrders((data || []) as Order[]);
      setLoading(false);
      setRefreshing(false);
    },
    [user],
  );

  useFocusEffect(
    useCallback(() => {
      loadOrders();
    }, [loadOrders]),
  );

  useEffect(() => {
    if (!user || !isSupabaseConfigured) return;
    const channel = supabase
      .channel(`orders-list-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => loadOrders(true))
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, loadOrders]);

  const filtered = orders.filter((o) =>
    tab === 'buying' ? o.buyer_id === user?.id : o.seller_id === user?.id,
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.text }]}>Orders</Text>
      </View>

      {user ? (
        <View style={styles.tabWrap}>
          <View style={[styles.segment, { backgroundColor: colors.cardAlt, borderColor: colors.border }]}>
            {(['buying', 'selling'] as const).map((k) => {
              const active = tab === k;
              return (
                <Pressable
                  key={k}
                  onPress={() => setTab(k)}
                  style={[
                    styles.segBtn,
                    active && { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 },
                  ]}
                >
                  <Text style={[styles.segText, { color: active ? colors.text : colors.secondary }]}>
                    {k === 'buying' ? 'Buying' : 'Selling'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {!user ? (
        <View style={styles.pad}>
          <EmptyState
            icon={<Package size={24} color={colors.primaryText} />}
            title="Sign in to track orders"
            description="Follow shipping stages, Demo Escrow status, and confirm deliveries in one place."
            actionLabel="Log in or Sign up"
            onAction={() => navigation.navigate('Login')}
          />
        </View>
      ) : loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primaryText} />
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.pad}>
          <EmptyState
            icon={<Package size={24} color={colors.primaryText} />}
            title={tab === 'buying' ? 'No purchases yet' : 'No sales yet'}
            description={
              tab === 'buying'
                ? 'When you purchase an item, track every delivery stage right here.'
                : 'Sold items appear here so you can update shipping stages.'
            }
            actionLabel={tab === 'buying' ? 'Discover finds' : 'Sell an item'}
            onAction={() =>
              tab === 'buying'
                ? navigation.navigate('Listing', { category: 'all', title: 'Discover' })
                : navigation.navigate('SellTab')
            }
          />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadOrders(true)} tintColor={colors.primaryText} />
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => navigation.navigate('OrderTracking', { orderId: item.id })}
              style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <Image
                source={resolveImageSource(item.product?.images?.[0])}
                style={[styles.thumb, { backgroundColor: colors.cardAlt }]}
                contentFit="cover"
              />
              <View style={styles.meta}>
                <View style={styles.topRow}>
                  <Text style={[styles.orderNum, { color: colors.secondary }]}>{item.order_number}</Text>
                  <View
                    style={[
                      styles.stageBadge,
                      {
                        backgroundColor:
                          item.stage === 'Delivered' ? PASTEL_ACCENTS.mint : PASTEL_ACCENTS.primary,
                      },
                    ]}
                  >
                    <Text style={styles.stageText}>{item.stage}</Text>
                  </View>
                </View>
                <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                  {item.product ? `${item.product.brand} ${item.product.name}` : 'Order item'}
                </Text>
                <View style={styles.botRow}>
                  <Text style={[styles.price, { color: colors.text }]}>{formatINR(item.total_amount)}</Text>
                  <Text style={[styles.payStatus, { color: colors.secondary }]} numberOfLines={1}>
                    {paymentStatusLabel(item.payment_status)}
                  </Text>
                </View>
              </View>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  title: { fontFamily: FONTS.headingBold, fontSize: 24 },
  tabWrap: { paddingHorizontal: 16, paddingTop: 12 },
  segment: {
    flexDirection: 'row',
    borderRadius: RADIUS.input,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  segText: { fontFamily: FONTS.bodySemiBold, fontSize: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pad: { paddingHorizontal: 16, marginTop: 12 },
  list: { padding: 16, gap: 12 },
  card: {
    flexDirection: 'row',
    gap: 12,
    padding: 12,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    alignItems: 'center',
  },
  thumb: { width: 68, height: 68, borderRadius: 12 },
  meta: { flex: 1, gap: 4 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  orderNum: { fontFamily: FONTS.bodySemiBold, fontSize: 12 },
  stageBadge: { borderRadius: RADIUS.pill, paddingHorizontal: 9, paddingVertical: 3 },
  stageText: { fontFamily: FONTS.bodyBold, fontSize: 12, color: PASTEL_ACCENTS.onPastel },
  name: { fontFamily: FONTS.headingBold, fontSize: 15 },
  botRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  price: { fontFamily: FONTS.headingBold, fontSize: 15 },
  payStatus: { fontFamily: FONTS.body, fontSize: 12, flexShrink: 1, textAlign: 'right' },
});
