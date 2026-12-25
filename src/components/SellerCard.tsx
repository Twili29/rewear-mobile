import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { BadgeCheck, Clock, ShoppingBag, Star } from 'lucide-react-native';
import { FONTS, PASTEL_ACCENTS, RADIUS } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { resolveImageSource } from '../lib/imageMap';
import { Profile } from '../types';

export function SellerCard({ seller }: { seller: Profile }) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      <View style={styles.topRow}>
        <Image
          source={resolveImageSource(seller.avatar_url || 'seed://persona-riya.jpg')}
          style={[styles.avatar, { borderColor: colors.border }]}
          contentFit="cover"
        />
        <View style={styles.nameCol}>
          <View style={styles.nameLine}>
            <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
              {seller.full_name}
            </Text>
            {seller.verified ? (
              <View style={styles.verifiedPill}>
                <BadgeCheck size={13} color={PASTEL_ACCENTS.onPastel} strokeWidth={2.2} />
                <Text style={styles.verifiedText}>Verified</Text>
              </View>
            ) : null}
          </View>
          <Text style={[styles.handle, { color: colors.secondary }]}>
            {seller.handle} · {seller.city}
          </Text>
        </View>
      </View>

      <View style={[styles.statsRow, { borderTopColor: colors.border }]}>
        <View style={styles.stat}>
          <Star size={14} color={colors.primaryText} fill={colors.primary} strokeWidth={2} />
          <Text style={[styles.statVal, { color: colors.text }]}>
            {seller.rating > 0 ? `${seller.rating.toFixed(1)}` : 'New'}
          </Text>
          <Text style={[styles.statSub, { color: colors.secondary }]}>
            {seller.review_count > 0 ? `(${seller.review_count})` : 'seller'}
          </Text>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <View style={styles.stat}>
          <ShoppingBag size={14} color={colors.primaryText} strokeWidth={2} />
          <Text style={[styles.statVal, { color: colors.text }]}>
            {seller.items_sold} sold
          </Text>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <View style={styles.stat}>
          <Clock size={14} color={colors.primaryText} strokeWidth={2} />
          <Text style={[styles.statVal, { color: colors.text }]} numberOfLines={1}>
            {seller.reply_time}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
  },
  nameCol: {
    flex: 1,
    gap: 2,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  name: {
    fontFamily: FONTS.headingBold,
    fontSize: 16,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: PASTEL_ACCENTS.mint,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  verifiedText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
    color: PASTEL_ACCENTS.onPastel,
  },
  handle: {
    fontFamily: FONTS.body,
    fontSize: 13,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 12,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
    justifyContent: 'center',
  },
  statVal: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13,
  },
  statSub: {
    fontFamily: FONTS.body,
    fontSize: 12,
  },
  divider: {
    width: 1,
    height: 18,
  },
});
