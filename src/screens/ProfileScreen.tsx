import React, { useCallback, useEffect, useState } from 'react';
import {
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
  ArrowLeft,
  BadgeCheck,
  ChevronRight,
  LogOut,
  MapPin,
  MonitorSmartphone,
  Moon,
  ShieldCheck,
  Star,
  Sun,
  Tag,
} from 'lucide-react-native';
import { Button } from '../components/Button';
import { FONTS, PASTEL_ACCENTS, RADIUS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { formatINR } from '../lib/format';
import { resolveImageSource } from '../lib/imageMap';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { Product, RootStackParamList, ThemeMode } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Profile'>;

const THEME_OPTIONS: Array<{ id: ThemeMode; label: string; icon: 'sun' | 'moon' | 'system' }> = [
  { id: 'light', label: 'Light', icon: 'sun' },
  { id: 'dark', label: 'Dark', icon: 'moon' },
  { id: 'system', label: 'System', icon: 'system' },
];

export function ProfileScreen({ navigation }: Props) {
  const { colors, mode, setMode } = useTheme();
  const { user, profile, signOut } = useAuth();
  const [myListings, setMyListings] = useState<Product[]>([]);

  const loadMyListings = useCallback(async () => {
    if (!user || !isSupabaseConfigured) {
      setMyListings([]);
      return;
    }
    const { data } = await supabase
      .from('products')
      .select('*')
      .eq('seller_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20);
    setMyListings((data || []) as Product[]);
  }, [user]);

  useEffect(() => {
    loadMyListings();
  }, [loadMyListings]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'bottom']}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={10}
          accessibilityLabel="Back"
          style={[styles.backBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <ArrowLeft size={20} color={colors.text} />
        </Pressable>
        <Text style={[styles.title, { color: colors.text }]}>Profile</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Account Card */}
        {user && profile ? (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.userRow}>
              <Image
                source={resolveImageSource(profile.avatar_url || 'seed://persona-ananya.jpg')}
                style={[styles.avatar, { borderColor: colors.border }]}
                contentFit="cover"
              />
              <View style={{ flex: 1, gap: 3 }}>
                <View style={styles.nameLine}>
                  <Text style={[styles.userName, { color: colors.text }]}>{profile.full_name}</Text>
                  {profile.verified ? (
                    <View style={styles.verifiedPill}>
                      <BadgeCheck size={13} color={PASTEL_ACCENTS.onPastel} strokeWidth={2.2} />
                      <Text style={styles.verifiedText}>Verified</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.userSub, { color: colors.secondary }]}>
                  {profile.handle} · {profile.city}
                </Text>
                <Text style={[styles.userSub, { color: colors.secondary }]}>{user.email}</Text>
              </View>
            </View>

            <View style={[styles.statsRow, { borderTopColor: colors.border }]}>
              <View style={styles.statBox}>
                <Star size={16} color={colors.primaryText} fill={colors.primary} />
                <Text style={[styles.statNum, { color: colors.text }]}>
                  {profile.rating > 0 ? profile.rating.toFixed(1) : 'New'}
                </Text>
                <Text style={[styles.statLabel, { color: colors.secondary }]}>Rating</Text>
              </View>
              <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
              <View style={styles.statBox}>
                <Tag size={16} color={colors.primaryText} />
                <Text style={[styles.statNum, { color: colors.text }]}>{profile.items_sold}</Text>
                <Text style={[styles.statLabel, { color: colors.secondary }]}>Items sold</Text>
              </View>
              <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
              <View style={styles.statBox}>
                <ShieldCheck size={16} color={colors.primaryText} />
                <Text style={[styles.statNum, { color: colors.text }]}>{myListings.length}</Text>
                <Text style={[styles.statLabel, { color: colors.secondary }]}>Listings</Text>
              </View>
            </View>
          </View>
        ) : (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.userName, { color: colors.text }]}>Sign in to ReWear</Text>
            <Text style={[styles.userSub, { color: colors.secondary }]}>
              Save your wishlist, chat with sellers, list items, and track orders securely.
            </Text>
            <Button title="Log in or Sign up" onPress={() => navigation.navigate('Login')} />
          </View>
        )}

        {/* APPEARANCE SWITCH: Light / Dark / System */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Appearance</Text>
          <Text style={[styles.sectionSub, { color: colors.secondary }]}>
            Applies live across every screen and popup. Remembered automatically on launch.
          </Text>

          <View style={[styles.themeTrack, { backgroundColor: colors.cardAlt, borderColor: colors.border }]}>
            {THEME_OPTIONS.map((opt) => {
              const active = mode === opt.id;
              const IconColor = active ? PASTEL_ACCENTS.onPastel : colors.secondary;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => setMode(opt.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.themeBtn,
                    active && { backgroundColor: PASTEL_ACCENTS.primary },
                  ]}
                >
                  {opt.icon === 'sun' ? (
                    <Sun size={16} color={IconColor} strokeWidth={2.2} />
                  ) : opt.icon === 'moon' ? (
                    <Moon size={16} color={IconColor} strokeWidth={2.2} />
                  ) : (
                    <MonitorSmartphone size={16} color={IconColor} strokeWidth={2.2} />
                  )}
                  <Text
                    style={[
                      styles.themeLabel,
                      { color: active ? PASTEL_ACCENTS.onPastel : colors.text },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Addresses */}
        {user ? (
          <Pressable
            onPress={() => navigation.navigate('Addresses')}
            style={[styles.menuRow, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <View style={[styles.menuIcon, { backgroundColor: colors.primarySoft }]}>
              <MapPin size={18} color={colors.primaryText} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.menuTitle, { color: colors.text }]}>Saved addresses</Text>
              <Text style={[styles.menuSub, { color: colors.secondary }]}>Manage delivery locations</Text>
            </View>
            <ChevronRight size={19} color={colors.secondary} />
          </Pressable>
        ) : null}

        {/* My Listings */}
        {user && myListings.length > 0 ? (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>My listings</Text>
            {myListings.slice(0, 6).map((item) => (
              <Pressable
                key={item.id}
                onPress={() => navigation.navigate('ProductDetails', { productId: item.id })}
                style={[styles.listingRow, { borderTopColor: colors.border }]}
              >
                <Image
                  source={resolveImageSource(item.images[0])}
                  style={styles.listingThumb}
                  contentFit="cover"
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.listingName, { color: colors.text }]} numberOfLines={1}>
                    {item.brand} {item.name}
                  </Text>
                  <Text style={[styles.listingPrice, { color: colors.secondary }]}>
                    {formatINR(item.price)} · Size {item.size}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusPill,
                    {
                      backgroundColor:
                        item.status === 'sold' ? PASTEL_ACCENTS.rose : PASTEL_ACCENTS.mint,
                    },
                  ]}
                >
                  <Text style={styles.statusText}>
                    {item.status === 'sold' ? 'Sold' : 'Active'}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}

        {/* Security & Escrow Info */}
        <View style={[styles.infoCard, { backgroundColor: colors.primarySoft, borderColor: colors.border }]}>
          <ShieldCheck size={20} color={colors.primaryText} />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[styles.menuTitle, { color: colors.text }]}>Safe C2C payments</Text>
            <Text style={[styles.menuSub, { color: colors.secondary }]}>
              Built-in demo payments (UPI, Card, Netbanking) with Demo Escrow. ReWear never collects or stores real card or UPI details.
            </Text>
          </View>
        </View>

        {user ? (
          <Button
            title="Sign out"
            variant="outline"
            icon={<LogOut size={17} color={colors.text} />}
            onPress={async () => {
              await signOut();
              navigation.goBack();
            }}
          />
        ) : null}
      </ScrollView>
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
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: FONTS.headingBold, fontSize: 20 },
  scroll: { padding: 16, gap: 14, paddingBottom: 32 },
  card: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 64, height: 64, borderRadius: 32, borderWidth: 1 },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  userName: { fontFamily: FONTS.headingBold, fontSize: 19 },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: PASTEL_ACCENTS.mint,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  verifiedText: { fontFamily: FONTS.bodyBold, fontSize: 12, color: PASTEL_ACCENTS.onPastel },
  userSub: { fontFamily: FONTS.body, fontSize: 13 },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 12,
  },
  statBox: { flex: 1, alignItems: 'center', gap: 3 },
  statNum: { fontFamily: FONTS.headingBold, fontSize: 17 },
  statLabel: { fontFamily: FONTS.body, fontSize: 12 },
  statDivider: { width: 1, height: 32 },
  sectionTitle: { fontFamily: FONTS.headingBold, fontSize: 16 },
  sectionSub: { fontFamily: FONTS.body, fontSize: 13, lineHeight: 18, marginTop: -6 },
  themeTrack: {
    flexDirection: 'row',
    borderRadius: RADIUS.input,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  themeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 9,
  },
  themeLabel: { fontFamily: FONTS.bodySemiBold, fontSize: 13 },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: RADIUS.card,
    borderWidth: 1,
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: { fontFamily: FONTS.bodyBold, fontSize: 15 },
  menuSub: { fontFamily: FONTS.body, fontSize: 13, lineHeight: 18 },
  listingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: 1,
    paddingTop: 10,
  },
  listingThumb: { width: 48, height: 48, borderRadius: 10 },
  listingName: { fontFamily: FONTS.bodyBold, fontSize: 14 },
  listingPrice: { fontFamily: FONTS.body, fontSize: 12 },
  statusPill: { borderRadius: RADIUS.pill, paddingHorizontal: 10, paddingVertical: 4 },
  statusText: { fontFamily: FONTS.bodyBold, fontSize: 12, color: PASTEL_ACCENTS.onPastel },
  infoCard: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    alignItems: 'flex-start',
  },
});
