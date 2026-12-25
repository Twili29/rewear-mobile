import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
  MapPin,
  Plus,
  ShieldCheck,
} from 'lucide-react-native';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { FONTS, PASTEL_ACCENTS, PROTECTION_FEE, RADIUS, SHIPPING_FEE } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { formatINR } from '../lib/format';
import { resolveImageSource } from '../lib/imageMap';
import { supabase } from '../lib/supabase';
import { Address, Product, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Checkout'>;

export function CheckoutScreen({ route, navigation }: Props) {
  const { productId, offerId, offerAmount } = route.params;
  const { colors } = useTheme();
  const { user } = useAuth();

  const [product, setProduct] = useState<Product | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddrId, setSelectedAddrId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadCheckoutData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const [prodRes, addrRes] = await Promise.all([
      supabase.from('products').select('*, seller:profiles!seller_id(*)').eq('id', productId).single(),
      supabase.from('addresses').select('*').eq('user_id', user.id).order('is_default', { ascending: false }),
    ]);

    if (prodRes.data) setProduct(prodRes.data as Product);
    const list = (addrRes.data || []) as Address[];
    setAddresses(list);
    if (list.length > 0 && !selectedAddrId) {
      setSelectedAddrId(list[0].id);
    }
    setLoading(false);
  }, [user, productId, selectedAddrId]);

  useEffect(() => {
    loadCheckoutData();
  }, [loadCheckoutData]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', () => {
      loadCheckoutData();
    });
    return unsub;
  }, [navigation, loadCheckoutData]);

  const itemPrice = offerAmount ?? product?.price ?? 0;
  const total = itemPrice + SHIPPING_FEE + PROTECTION_FEE;
  const selectedAddress = addresses.find((a) => a.id === selectedAddrId) ?? null;

  const isOwnListing = Boolean(user && product && product.seller_id === user.id);
  const isSold = product?.status === 'sold';

  const handleContinueToPayment = () => {
    if (!product || !selectedAddress || isOwnListing || isSold) return;

    navigation.navigate('DemoPayment', {
      productId: product.id,
      offerId,
      offerAmount,
      itemPrice,
      totalAmount: total,
      productBrand: product.brand,
      productName: product.name,
      productImage: product.images[0] || '',
      addressSnapshot: {
        label: selectedAddress.label,
        recipient_name: selectedAddress.recipient_name,
        phone: selectedAddress.phone,
        line1: selectedAddress.line1,
        line2: selectedAddress.line2,
        city: selectedAddress.city,
        state: selectedAddress.state,
        pincode: selectedAddress.pincode,
      },
    });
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

  if (!product || isOwnListing || isSold) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} hitSlop={10}>
            <ArrowLeft size={22} color={colors.text} />
          </Pressable>
          <Text style={[styles.title, { color: colors.text }]}>Checkout</Text>
        </View>
        <View style={styles.pad}>
          <EmptyState
            icon={<AlertCircle size={24} color={colors.primaryText} />}
            title={isOwnListing ? 'Cannot buy your own item' : isSold ? 'Item already sold' : 'Item unavailable'}
            description={
              isOwnListing
                ? 'Choose a pre-owned listing from another seller to complete checkout.'
                : 'This single-quantity piece is no longer available.'
            }
            actionLabel="Go back"
            onAction={() => navigation.goBack()}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'bottom']}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} accessibilityLabel="Back">
          <ArrowLeft size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.title, { color: colors.text }]}>Checkout</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Item preview */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.itemRow}>
            <Image
              source={resolveImageSource(product.images[0])}
              style={styles.thumb}
              contentFit="cover"
            />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.itemBrand, { color: colors.primaryText }]}>{product.brand}</Text>
              <Text style={[styles.itemName, { color: colors.text }]} numberOfLines={2}>
                {product.name}
              </Text>
              <Text style={[styles.itemMeta, { color: colors.secondary }]}>
                Size {product.size} · {product.condition}
                {offerAmount ? ' · Accepted offer' : ''}
              </Text>
            </View>
          </View>
        </View>

        {/* Shipping Address */}
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Delivery address</Text>
            <Pressable
              onPress={() => navigation.navigate('Addresses')}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              <Plus size={15} color={colors.primaryText} />
              <Text style={[styles.addLink, { color: colors.primaryText }]}>Manage</Text>
            </Pressable>
          </View>

          {addresses.length === 0 ? (
            <Button
              title="Add delivery address"
              variant="outline"
              onPress={() => navigation.navigate('Addresses')}
              icon={<MapPin size={17} color={colors.text} />}
            />
          ) : (
            addresses.map((addr) => {
              const active = addr.id === selectedAddrId;
              return (
                <Pressable
                  key={addr.id}
                  onPress={() => setSelectedAddrId(addr.id)}
                  style={[
                    styles.addrCard,
                    {
                      backgroundColor: colors.card,
                      borderColor: active ? PASTEL_ACCENTS.primary : colors.border,
                      borderWidth: active ? 2 : 1,
                    },
                  ]}
                >
                  <View style={styles.addrTop}>
                    <View style={[styles.labelPill, { backgroundColor: colors.primarySoft }]}>
                      <Text style={[styles.labelText, { color: colors.text }]}>{addr.label}</Text>
                    </View>
                    <Text style={[styles.addrName, { color: colors.text }]}>{addr.recipient_name}</Text>
                  </View>
                  <Text style={[styles.addrLine, { color: colors.secondary }]}>
                    {addr.line1}
                    {addr.line2 ? `, ${addr.line2}` : ''}
                  </Text>
                  <Text style={[styles.addrLine, { color: colors.secondary }]}>
                    {addr.city}, {addr.state} – {addr.pincode} · {addr.phone}
                  </Text>
                </Pressable>
              );
            })
          )}
        </View>

        {/* Summary */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Order summary</Text>
          <View style={styles.sumRow}>
            <Text style={[styles.sumKey, { color: colors.secondary }]}>
              {offerAmount ? 'Accepted offer price' : 'Item price'}
            </Text>
            <Text style={[styles.sumVal, { color: colors.text }]}>{formatINR(itemPrice)}</Text>
          </View>
          <View style={styles.sumRow}>
            <Text style={[styles.sumKey, { color: colors.secondary }]}>Shipping</Text>
            <Text style={[styles.sumVal, { color: colors.text }]}>{formatINR(SHIPPING_FEE)}</Text>
          </View>
          <View style={styles.sumRow}>
            <Text style={[styles.sumKey, { color: colors.secondary }]}>Buyer protection (Demo Escrow)</Text>
            <Text style={[styles.sumVal, { color: colors.text }]}>{formatINR(PROTECTION_FEE)}</Text>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.sumRow}>
            <Text style={[styles.totalKey, { color: colors.text }]}>Total payable</Text>
            <Text style={[styles.totalVal, { color: colors.text }]}>{formatINR(total)}</Text>
          </View>
        </View>

        {/* Escrow Notice */}
        <View style={[styles.escrowCard, { backgroundColor: colors.primarySoft, borderColor: colors.border }]}>
          <ShieldCheck size={20} color={colors.primaryText} />
          <Text style={[styles.escrowText, { color: colors.text }]}>
            Built-in Demo Payment (UPI, Card, Netbanking) — no real money is charged and ReWear never collects or stores real card or UPI details.
          </Text>
        </View>
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
        <Button
          title={`Continue to payment · ${formatINR(total)}`}
          variant="mint"
          disabled={!selectedAddress}
          onPress={handleContinueToPayment}
        />
      </View>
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
  title: {
    fontFamily: FONTS.headingBold,
    fontSize: 20,
  },
  scroll: {
    padding: 16,
    gap: 16,
    paddingBottom: 28,
  },
  card: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  itemRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  thumb: {
    width: 68,
    height: 68,
    borderRadius: 12,
  },
  itemBrand: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
  },
  itemName: {
    fontFamily: FONTS.headingBold,
    fontSize: 16,
  },
  itemMeta: {
    fontFamily: FONTS.body,
    fontSize: 13,
  },
  section: { gap: 10 },
  sectionHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontFamily: FONTS.headingBold,
    fontSize: 16,
  },
  addLink: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13,
  },
  addrCard: {
    borderRadius: RADIUS.card,
    padding: 14,
    gap: 4,
  },
  addrTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  labelPill: {
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  labelText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
  },
  addrName: {
    fontFamily: FONTS.bodyBold,
    fontSize: 14,
  },
  addrLine: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 18,
  },
  sumRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sumKey: { fontFamily: FONTS.body, fontSize: 14 },
  sumVal: { fontFamily: FONTS.bodySemiBold, fontSize: 14 },
  divider: { height: 1, marginVertical: 2 },
  totalKey: { fontFamily: FONTS.bodyBold, fontSize: 15 },
  totalVal: { fontFamily: FONTS.headingBold, fontSize: 20 },
  escrowCard: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    borderRadius: RADIUS.input,
    borderWidth: 1,
    alignItems: 'center',
  },
  escrowText: {
    flex: 1,
    fontFamily: FONTS.bodyMedium,
    fontSize: 12,
    lineHeight: 17,
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
  },
});
