import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Check, Clock, HandCoins, ShoppingBag, X } from 'lucide-react-native';
import { FONTS, PASTEL_ACCENTS, RADIUS } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { formatINR } from '../lib/format';
import { Offer } from '../types';
import { Button } from './Button';

interface OfferCardProps {
  offer: Offer;
  viewerRole: 'buyer' | 'seller';
  productAvailable: boolean;
  busy?: boolean;
  onAccept?: () => void;
  onReject?: () => void;
  onWithdraw?: () => void;
  onCheckout?: () => void;
}

export function OfferCard({
  offer,
  viewerRole,
  productAvailable,
  busy = false,
  onAccept,
  onReject,
  onWithdraw,
  onCheckout,
}: OfferCardProps) {
  const { colors } = useTheme();

  const statusMeta = (() => {
    switch (offer.status) {
      case 'accepted':
        return { label: 'Accepted', bg: PASTEL_ACCENTS.mint, icon: <Check size={13} color={PASTEL_ACCENTS.onPastel} strokeWidth={2.4} /> };
      case 'completed':
        return { label: 'Purchased', bg: PASTEL_ACCENTS.mint, icon: <ShoppingBag size={13} color={PASTEL_ACCENTS.onPastel} strokeWidth={2.2} /> };
      case 'rejected':
        return { label: 'Rejected', bg: PASTEL_ACCENTS.rose, icon: <X size={13} color={PASTEL_ACCENTS.onPastel} strokeWidth={2.4} /> };
      case 'withdrawn':
        return { label: 'Withdrawn', bg: PASTEL_ACCENTS.lavender, icon: <X size={13} color={PASTEL_ACCENTS.onPastel} strokeWidth={2.2} /> };
      default:
        return { label: 'Pending', bg: PASTEL_ACCENTS.butter, icon: <Clock size={13} color={PASTEL_ACCENTS.onPastel} strokeWidth={2.2} /> };
    }
  })();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          alignSelf: viewerRole === 'buyer' ? 'flex-end' : 'flex-start',
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.titleRow}>
          <HandCoins size={15} color={colors.primaryText} strokeWidth={2.1} />
          <Text style={[styles.title, { color: colors.text }]}>Offer</Text>
        </View>
        <View style={[styles.badge, { backgroundColor: statusMeta.bg }]}>
          {statusMeta.icon}
          <Text style={styles.badgeText}>{statusMeta.label}</Text>
        </View>
      </View>

      <View style={styles.priceRow}>
        <Text style={[styles.amount, { color: colors.text }]}>
          {formatINR(offer.amount)}
        </Text>
        <Text style={[styles.orig, { color: colors.secondary }]}>
          was {formatINR(offer.original_price)}
        </Text>
      </View>

      {offer.note ? (
        <Text style={[styles.note, { color: colors.secondary }]}>{offer.note}</Text>
      ) : null}

      {/* Strictly role-scoped actions */}
      {offer.status === 'pending' && viewerRole === 'buyer' ? (
        <View style={styles.buyerPendingWrap}>
          <Text style={[styles.waitingText, { color: colors.secondary }]}>
            Waiting for seller
          </Text>
          {onWithdraw ? (
            <Button
              title="Withdraw"
              variant="outline"
              compact
              loading={busy}
              onPress={onWithdraw}
            />
          ) : null}
        </View>
      ) : null}

      {offer.status === 'pending' && viewerRole === 'seller' ? (
        <View style={styles.sellerActionRow}>
          {onReject ? (
            <Button
              title="Reject"
              variant="rose"
              compact
              loading={busy}
              onPress={onReject}
              style={styles.flexBtn}
            />
          ) : null}
          {onAccept ? (
            <Button
              title="Accept"
              variant="mint"
              compact
              loading={busy}
              onPress={onAccept}
              style={styles.flexBtn}
            />
          ) : null}
        </View>
      ) : null}

      {offer.status === 'accepted' && viewerRole === 'buyer' && productAvailable && onCheckout ? (
        <Button
          title={`Buy now at ${formatINR(offer.amount)}`}
          variant="mint"
          compact
          onPress={onCheckout}
          style={styles.fullBtn}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '84%',
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 14,
    gap: 10,
    marginVertical: 4,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  badgeText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
    color: PASTEL_ACCENTS.onPastel,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  amount: {
    fontFamily: FONTS.headingBold,
    fontSize: 22,
  },
  orig: {
    fontFamily: FONTS.body,
    fontSize: 13,
    textDecorationLine: 'line-through',
  },
  note: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 18,
  },
  buyerPendingWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 4,
  },
  waitingText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 13,
  },
  sellerActionRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 2,
  },
  flexBtn: {
    flex: 1,
  },
  fullBtn: {
    marginTop: 2,
  },
});
