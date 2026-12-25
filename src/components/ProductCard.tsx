import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Heart } from 'lucide-react-native';
import { FONTS, PASTEL_ACCENTS, RADIUS } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { discountPercent, formatINR } from '../lib/format';
import { resolveImageSource } from '../lib/imageMap';
import { Product } from '../types';
import { ConditionTagSmall } from './ConditionTag';

interface ProductCardProps {
  product: Product;
  saved: boolean;
  onPress: () => void;
  onToggleSave: () => void;
  width?: number;
}

export function ProductCard({
  product,
  saved,
  onPress,
  onToggleSave,
  width,
}: ProductCardProps) {
  const { colors } = useTheme();
  const discount = discountPercent(product.price, product.original_price);
  const isSold = product.status === 'sold';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          width: width ?? '100%',
          opacity: pressed ? 0.92 : 1,
        },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${product.brand} ${product.name}, ${formatINR(product.price)}, size ${product.size}, ${product.condition}`}
    >
      <View style={[styles.imageWrap, { backgroundColor: colors.cardAlt }]}>
        <Image
          source={resolveImageSource(product.images[0])}
          style={styles.image}
          contentFit="cover"
          transition={120}
        />

        {/* Heart toggle */}
        <Pressable
          onPress={(e) => {
            e.stopPropagation?.();
            onToggleSave();
          }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={saved ? 'Remove from saved' : 'Save item'}
          style={[
            styles.heartBtn,
            { backgroundColor: 'rgba(255,255,255,0.92)', borderColor: 'rgba(31,42,68,0.1)' },
          ]}
        >
          <Heart
            size={16}
            color={saved ? '#C03953' : PASTEL_ACCENTS.onPastel}
            fill={saved ? '#C03953' : 'transparent'}
            strokeWidth={2}
          />
        </Pressable>

        {/* Condition swing tag bottom-left */}
        <View style={styles.tagOverlay}>
          <ConditionTagSmall grade={product.condition} />
        </View>

        {isSold ? (
          <View style={styles.soldOverlay}>
            <View style={styles.soldBadge}>
              <Text style={styles.soldText}>SOLD</Text>
            </View>
          </View>
        ) : null}
      </View>

      <View style={styles.meta}>
        <View style={styles.brandRow}>
          <Text style={[styles.brand, { color: colors.secondary }]} numberOfLines={1}>
            {product.brand}
          </Text>
          <View style={[styles.sizePill, { backgroundColor: colors.cardAlt, borderColor: colors.border }]}>
            <Text style={[styles.sizeText, { color: colors.text }]}>{product.size}</Text>
          </View>
        </View>

        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
          {product.name}
        </Text>

        <View style={styles.priceRow}>
          <Text style={[styles.price, { color: colors.text }]}>
            {formatINR(product.price)}
          </Text>
          {product.original_price > product.price ? (
            <Text style={[styles.origPrice, { color: colors.secondary }]}>
              {formatINR(product.original_price)}
            </Text>
          ) : null}
          {discount > 0 ? (
            <View style={styles.discountPill}>
              <Text style={styles.discountText}>-{discount}%</Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  imageWrap: {
    width: '100%',
    aspectRatio: 1,
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  heartBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  tagOverlay: {
    position: 'absolute',
    bottom: 8,
    left: 8,
  },
  soldOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(18,24,38,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  soldBadge: {
    backgroundColor: PASTEL_ACCENTS.rose,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
  },
  soldText: {
    fontFamily: FONTS.headingBold,
    fontSize: 13,
    color: PASTEL_ACCENTS.onPastel,
    letterSpacing: 0.6,
  },
  meta: {
    padding: 12,
    gap: 5,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  brand: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
    flex: 1,
  },
  sizePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  sizeText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
  },
  name: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 14,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  price: {
    fontFamily: FONTS.headingBold,
    fontSize: 16,
  },
  origPrice: {
    fontFamily: FONTS.body,
    fontSize: 12,
    textDecorationLine: 'line-through',
  },
  discountPill: {
    backgroundColor: PASTEL_ACCENTS.peach,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  discountText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
    color: PASTEL_ACCENTS.onPastel,
  },
});
