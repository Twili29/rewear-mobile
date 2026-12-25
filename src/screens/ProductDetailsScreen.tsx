import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  ArrowLeft,
  Heart,
  MessageCircle,
  ShieldCheck,
  ShoppingBag,
  Truck,
  X,
} from 'lucide-react-native';
import { Button } from '../components/Button';
import { ConditionTagFull } from '../components/ConditionTag';
import { EmptyState } from '../components/EmptyState';
import { SellerCard } from '../components/SellerCard';
import { FONTS, PASTEL_ACCENTS, PROTECTION_FEE, RADIUS, SHIPPING_FEE } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useWishlist } from '../context/WishlistContext';
import { discountPercent, formatINR, timeAgo } from '../lib/format';
import { resolveImageSource } from '../lib/imageMap';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { Product, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'ProductDetails'>;

export function ProductDetailsScreen({ route, navigation }: Props) {
  const { productId } = route.params;
  const { colors } = useTheme();
  const { user } = useAuth();
  const { isSaved, toggleSave } = useWishlist();
  const { width } = useWindowDimensions();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [chatBusy, setChatBusy] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);

  const loadProduct = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setError('Supabase is not configured.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const { data, error: dbErr } = await supabase
      .from('products')
      .select('*, seller:profiles!seller_id(*)')
      .eq('id', productId)
      .single();

    if (dbErr || !data) {
      setError(dbErr?.message || 'Product not found.');
    } else {
      setProduct(data as Product);
    }
    setLoading(false);
  }, [productId]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  const isOwner = Boolean(user && product && user.id === product.seller_id);
  const isSold = product?.status === 'sold';
  const saved = product ? isSaved(product.id) : false;

  const handleToggleSave = async () => {
    if (!product) return;
    const res = await toggleSave(product.id);
    if (res.requiresAuth) navigation.navigate('Login');
  };

  const handleChat = async () => {
    if (!product) return;
    if (!user) {
      navigation.navigate('Login');
      return;
    }
    if (isOwner) return;

    setChatBusy(true);
    // Find existing conversation or create one
    const { data: existing } = await supabase
      .from('conversations')
      .select('id')
      .eq('product_id', product.id)
      .eq('buyer_id', user.id)
      .maybeSingle();

    if (existing?.id) {
      setChatBusy(false);
      navigation.navigate('ChatDetail', { conversationId: existing.id, productId: product.id });
      return;
    }

    const { data: created, error: createErr } = await supabase
      .from('conversations')
      .insert({
        product_id: product.id,
        buyer_id: user.id,
        seller_id: product.seller_id,
        last_message_text: 'Started conversation',
      })
      .select('id')
      .single();

    setChatBusy(false);
    if (!createErr && created?.id) {
      await supabase.from('messages').insert({
        conversation_id: created.id,
        sender_id: user.id,
        sender_role: 'buyer',
        text: `Hi, is the ${product.brand} ${product.name} still available?`,
      });
      navigation.navigate('ChatDetail', { conversationId: created.id, productId: product.id });
    }
  };

  const handleBuyNow = () => {
    if (!product) return;
    if (!user) {
      navigation.navigate('Login');
      return;
    }
    if (isOwner || isSold) return;
    navigation.navigate('Checkout', { productId: product.id });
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

  if (error || !product) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
        <View style={styles.header}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={[styles.circleBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <ArrowLeft size={20} color={colors.text} />
          </Pressable>
        </View>
        <View style={styles.pad}>
          <EmptyState
            icon={<ShoppingBag size={24} color={colors.primaryText} />}
            title="Listing unavailable"
            description={error || 'This item could not be found.'}
            actionLabel="Go back"
            onAction={() => navigation.goBack()}
          />
        </View>
      </SafeAreaView>
    );
  }

  const shippingFee = product.shipping_fee ?? SHIPPING_FEE;
  const protectionFee = product.protection_fee ?? PROTECTION_FEE;
  const totalPrice = product.price + shippingFee + protectionFee;
  const discount = discountPercent(product.price, product.original_price);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      {/* Floating Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          accessibilityLabel="Back"
          style={[styles.circleBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <ArrowLeft size={20} color={colors.text} />
        </Pressable>
        <Pressable
          onPress={handleToggleSave}
          accessibilityLabel={saved ? 'Remove from saved' : 'Save item'}
          style={[styles.circleBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Heart
            size={19}
            color={saved ? '#C03953' : colors.text}
            fill={saved ? '#C03953' : 'transparent'}
          />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Image Gallery */}
        <View>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => {
              const idx = Math.round(e.nativeEvent.contentOffset.x / width);
              setActiveSlide(idx);
            }}
          >
            {product.images.map((img, i) => (
              <Pressable key={`${img}-${i}`} onPress={() => setPreviewPhoto(img)}>
                <Image
                  source={resolveImageSource(img)}
                  style={{ width, height: width * 0.92, backgroundColor: colors.cardAlt }}
                  contentFit="cover"
                />
              </Pressable>
            ))}
          </ScrollView>

          {product.image_labels?.[activeSlide] ? (
            <View style={styles.slideLabel}>
              <Text style={styles.slideLabelText}>{product.image_labels[activeSlide]}</Text>
            </View>
          ) : null}

          {product.images.length > 1 ? (
            <View style={styles.dotsRow}>
              {product.images.map((_, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.dot,
                    {
                      backgroundColor: idx === activeSlide ? PASTEL_ACCENTS.onPastel : 'rgba(255,255,255,0.75)',
                      width: idx === activeSlide ? 18 : 7,
                    },
                  ]}
                />
              ))}
            </View>
          ) : null}

          {isSold ? (
            <View style={styles.soldBanner}>
              <Text style={styles.soldBannerText}>This item has been sold</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.body}>
          {/* Brand, Name, Size, Time */}
          <View style={styles.titleBlock}>
            <View style={styles.brandMetaRow}>
              <Text style={[styles.brandText, { color: colors.primaryText }]}>{product.brand}</Text>
              <View style={[styles.sizeChip, { backgroundColor: colors.cardAlt, borderColor: colors.border }]}>
                <Text style={[styles.sizeText, { color: colors.text }]}>Size {product.size}</Text>
              </View>
              <Text style={[styles.listedAgo, { color: colors.secondary }]}>
                {timeAgo(product.created_at)}
              </Text>
            </View>
            <Text style={[styles.productName, { color: colors.text }]}>{product.name}</Text>

            <View style={styles.priceLine}>
              <Text style={[styles.price, { color: colors.text }]}>{formatINR(product.price)}</Text>
              {product.original_price > product.price ? (
                <Text style={[styles.origPrice, { color: colors.secondary }]}>
                  {formatINR(product.original_price)}
                </Text>
              ) : null}
              {discount > 0 ? (
                <View style={styles.discountChip}>
                  <Text style={styles.discountText}>{discount}% off MRP</Text>
                </View>
              ) : null}
            </View>
          </View>

          {/* Cost Breakdown Card */}
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Transparent price breakdown</Text>
            <View style={styles.breakRow}>
              <Text style={[styles.breakLabel, { color: colors.secondary }]}>Item price</Text>
              <Text style={[styles.breakVal, { color: colors.text }]}>{formatINR(product.price)}</Text>
            </View>
            <View style={styles.breakRow}>
              <Text style={[styles.breakLabel, { color: colors.secondary }]}>Shipping (tracked courier)</Text>
              <Text style={[styles.breakVal, { color: colors.text }]}>{formatINR(shippingFee)}</Text>
            </View>
            <View style={styles.breakRow}>
              <Text style={[styles.breakLabel, { color: colors.secondary }]}>Buyer protection (Demo Escrow)</Text>
              <Text style={[styles.breakVal, { color: colors.text }]}>{formatINR(protectionFee)}</Text>
            </View>
            <View style={[styles.breakDivider, { backgroundColor: colors.border }]} />
            <View style={styles.breakRow}>
              <Text style={[styles.breakTotalLabel, { color: colors.text }]}>Total payable</Text>
              <Text style={[styles.breakTotalVal, { color: colors.text }]}>{formatINR(totalPrice)}</Text>
            </View>
          </View>

          {/* Signature Condition Swing Tag */}
          <ConditionTagFull
            grade={product.condition}
            meaning={product.condition_meaning}
            flaws={product.flaws || []}
            onPressPhoto={(uri) => setPreviewPhoto(uri)}
          />

          {/* Item Details */}
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>About this piece</Text>
            <Text style={[styles.descText, { color: colors.secondary }]}>{product.description}</Text>

            <View style={styles.specGrid}>
              {product.fabric ? (
                <View style={styles.specRow}>
                  <Text style={[styles.specKey, { color: colors.secondary }]}>Fabric</Text>
                  <Text style={[styles.specVal, { color: colors.text }]}>{product.fabric}</Text>
                </View>
              ) : null}
              {product.color ? (
                <View style={styles.specRow}>
                  <Text style={[styles.specKey, { color: colors.secondary }]}>Colour</Text>
                  <Text style={[styles.specVal, { color: colors.text }]}>{product.color}</Text>
                </View>
              ) : null}
              {product.measurements ? (
                <View style={styles.specRow}>
                  <Text style={[styles.specKey, { color: colors.secondary }]}>Measurements</Text>
                  <Text style={[styles.specVal, { color: colors.text }]}>{product.measurements}</Text>
                </View>
              ) : null}
              <View style={styles.specRow}>
                <Text style={[styles.specKey, { color: colors.secondary }]}>Dispatch</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Truck size={14} color={colors.primaryText} />
                  <Text style={[styles.specVal, { color: colors.text }]}>{product.shipping_days}</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Seller Card */}
          {product.seller ? (
            <View style={{ gap: 8 }}>
              <Text style={[styles.sectionLabel, { color: colors.text }]}>Seller</Text>
              <SellerCard seller={product.seller} />
            </View>
          ) : null}

          {/* Buyer Protection */}
          <View style={[styles.protectionCard, { backgroundColor: colors.primarySoft, borderColor: colors.border }]}>
            <ShieldCheck size={22} color={colors.primaryText} strokeWidth={2.1} />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={[styles.protTitle, { color: colors.text }]}>
                ReWear Buyer Protection (Demo Escrow)
              </Text>
              <Text style={[styles.protDesc, { color: colors.secondary }]}>
                Your payment stays safely held until you confirm delivery. Full refund if the item does not match the Condition Swing Tag.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Sticky Footer */}
      <SafeAreaView
        edges={['bottom']}
        style={[styles.footer, { backgroundColor: colors.card, borderTopColor: colors.border }]}
      >
        {isOwner ? (
          <View style={styles.ownerNotice}>
            <Text style={[styles.ownerText, { color: colors.secondary }]}>
              This is your own listing. You cannot buy your own item.
            </Text>
          </View>
        ) : (
          <View style={styles.footerBtns}>
            <Button
              title="Chat with seller"
              variant="secondary"
              loading={chatBusy}
              onPress={handleChat}
              icon={<MessageCircle size={18} color={colors.text} />}
              style={styles.flexBtn}
            />
            <Button
              title={isSold ? 'Sold out' : 'Buy now'}
              disabled={isSold}
              onPress={handleBuyNow}
              icon={<ShoppingBag size={18} color={PASTEL_ACCENTS.onPastel} />}
              style={styles.flexBtn}
            />
          </View>
        )}
      </SafeAreaView>

      {/* Close-up Photo Lightbox */}
      <Modal
        visible={Boolean(previewPhoto)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewPhoto(null)}
      >
        <View style={styles.lightbox}>
          <SafeAreaView style={styles.lightboxSafe}>
            <Pressable
              onPress={() => setPreviewPhoto(null)}
              style={styles.lightboxClose}
              accessibilityLabel="Close photo"
            >
              <X size={24} color="#FFFFFF" />
            </Pressable>
            {previewPhoto ? (
              <Image
                source={resolveImageSource(previewPhoto)}
                style={styles.lightboxImg}
                contentFit="contain"
              />
            ) : null}
          </SafeAreaView>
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
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingBottom: 24,
  },
  slideLabel: {
    position: 'absolute',
    bottom: 14,
    left: 16,
    backgroundColor: 'rgba(18,24,38,0.72)',
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  slideLabelText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 12,
    color: '#FFFFFF',
  },
  dotsRow: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    flexDirection: 'row',
    gap: 5,
    alignItems: 'center',
  },
  dot: {
    height: 7,
    borderRadius: 4,
  },
  soldBanner: {
    backgroundColor: PASTEL_ACCENTS.rose,
    paddingVertical: 8,
    alignItems: 'center',
  },
  soldBannerText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 13,
    color: PASTEL_ACCENTS.onPastel,
  },
  body: {
    padding: 16,
    gap: 16,
  },
  titleBlock: {
    gap: 6,
  },
  brandMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  brandText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 13,
  },
  sizeChip: {
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  sizeText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
  },
  listedAgo: {
    fontFamily: FONTS.body,
    fontSize: 12,
    marginLeft: 'auto',
  },
  productName: {
    fontFamily: FONTS.headingBold,
    fontSize: 24,
    lineHeight: 30,
  },
  priceLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
  },
  price: {
    fontFamily: FONTS.headingBold,
    fontSize: 26,
  },
  origPrice: {
    fontFamily: FONTS.body,
    fontSize: 15,
    textDecorationLine: 'line-through',
  },
  discountChip: {
    backgroundColor: PASTEL_ACCENTS.peach,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  discountText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
    color: PASTEL_ACCENTS.onPastel,
  },
  card: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  cardTitle: {
    fontFamily: FONTS.headingBold,
    fontSize: 16,
  },
  breakRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  breakLabel: {
    fontFamily: FONTS.body,
    fontSize: 14,
  },
  breakVal: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 14,
  },
  breakDivider: {
    height: 1,
    marginVertical: 2,
  },
  breakTotalLabel: {
    fontFamily: FONTS.bodyBold,
    fontSize: 15,
  },
  breakTotalVal: {
    fontFamily: FONTS.headingBold,
    fontSize: 18,
  },
  descText: {
    fontFamily: FONTS.body,
    fontSize: 14,
    lineHeight: 21,
  },
  specGrid: {
    gap: 8,
    marginTop: 4,
  },
  specRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    alignItems: 'center',
  },
  specKey: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 13,
  },
  specVal: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13,
    textAlign: 'right',
    flexShrink: 1,
  },
  sectionLabel: {
    fontFamily: FONTS.headingBold,
    fontSize: 16,
  },
  protectionCard: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    alignItems: 'flex-start',
  },
  protTitle: {
    fontFamily: FONTS.bodyBold,
    fontSize: 14,
  },
  protDesc: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 19,
  },
  footer: {
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  footerBtns: {
    flexDirection: 'row',
    gap: 12,
  },
  flexBtn: {
    flex: 1,
  },
  ownerNotice: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  ownerText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 13,
  },
  lightbox: {
    flex: 1,
    backgroundColor: 'rgba(10,14,22,0.95)',
  },
  lightboxSafe: {
    flex: 1,
    justifyContent: 'center',
  },
  lightboxClose: {
    position: 'absolute',
    top: 52,
    right: 20,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxImg: {
    width: '100%',
    height: '78%',
  },
});
