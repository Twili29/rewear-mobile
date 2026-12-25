import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  AlertCircle,
  ArrowRight,
  Footprints,
  Glasses,
  LayoutGrid,
  Layers,
  Search,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Sparkles,
  Tag,
  User,
} from 'lucide-react-native';
import { ConditionLegendRow } from '../components/ConditionTag';
import { EmptyState } from '../components/EmptyState';
import { ProductCard } from '../components/ProductCard';
import { CATEGORIES, CategoryMeta } from '../constants/catalog';
import { FONTS, PASTEL_ACCENTS, RADIUS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useWishlist } from '../context/WishlistContext';
import { resolveImageSource } from '../lib/imageMap';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { Product, RootStackParamList } from '../types';

function CategoryGlyph({ icon }: { icon: CategoryMeta['icon'] }) {
  const color = PASTEL_ACCENTS.onPastel;
  switch (icon) {
    case 'shirt':
      return <Shirt size={18} color={color} strokeWidth={2} />;
    case 'footprints':
      return <Footprints size={18} color={color} strokeWidth={2} />;
    case 'shopping-bag':
      return <ShoppingBag size={18} color={color} strokeWidth={2} />;
    case 'sparkles':
      return <Sparkles size={18} color={color} strokeWidth={2} />;
    case 'layers':
      return <Layers size={18} color={color} strokeWidth={2} />;
    case 'glasses':
      return <Glasses size={18} color={color} strokeWidth={2} />;
    default:
      return <LayoutGrid size={18} color={color} strokeWidth={2} />;
  }
}

export function HomeScreen() {
  const { colors } = useTheme();
  const { profile, user } = useAuth();
  const { isSaved, toggleSave } = useWishlist();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { width } = useWindowDimensions();

  const cardWidth = Math.floor((width - 48) / 2);
  const carouselWidth = Math.min(200, Math.floor(width * 0.54));

  const [query, setQuery] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadProducts = useCallback(async (isRefresh = false) => {
    if (!isSupabaseConfigured) {
      setError('Connect your Supabase project in .env to load live pre-owned listings.');
      setLoading(false);
      setRefreshing(false);
      return;
    }
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    const { data, error: dbError } = await supabase
      .from('products')
      .select('*, seller:profiles!seller_id(*)')
      .eq('status', 'available')
      .order('created_at', { ascending: false })
      .limit(40);

    if (dbError) {
      setError(dbError.message);
    } else {
      setProducts((data || []) as Product[]);
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    loadProducts();
    if (!isSupabaseConfigured) return;

    const channel = supabase
      .channel('home-products-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'products' },
        () => {
          loadProducts(true);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadProducts]);

  const featured = products.filter((p) => p.is_featured).slice(0, 8);
  const recent = products.slice(0, 8);
  const recommended = products.filter((p) => p.is_recommended).slice(0, 8);

  const handleToggleSave = async (productId: string) => {
    const res = await toggleSave(productId);
    if (res.requiresAuth) {
      navigation.navigate('Login');
    }
  };

  const handleSearch = () => {
    navigation.navigate('Listing', {
      query: query.trim(),
      title: query.trim() ? `Results for "${query.trim()}"` : 'All Listings',
    });
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.headerBg }]}>
        <View style={styles.brandRow}>
          <View style={styles.logoBadge}>
            <Tag size={17} color={PASTEL_ACCENTS.onPastel} strokeWidth={2.2} />
          </View>
          <View>
            <Text style={[styles.brandName, { color: colors.text }]}>ReWear</Text>
            <Text style={[styles.brandSub, { color: colors.secondary }]}>
              Trusted pre-owned fashion
            </Text>
          </View>
        </View>

        <Pressable
          onPress={() => navigation.navigate('Profile')}
          accessibilityRole="button"
          accessibilityLabel="Open profile and theme settings"
          style={[
            styles.profileBtn,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {user && profile?.avatar_url ? (
            <Image
              source={resolveImageSource(profile.avatar_url)}
              style={styles.avatarImg}
              contentFit="cover"
            />
          ) : (
            <User size={18} color={colors.text} strokeWidth={2} />
          )}
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadProducts(true)}
            tintColor={colors.primaryText}
          />
        }
      >
        {/* Search Bar */}
        <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Search size={18} color={colors.secondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
            placeholder="Search Levi's, sneakers, tote bags..."
            placeholderTextColor={colors.secondary}
            style={[styles.searchInput, { color: colors.text }]}
          />
          <Pressable
            onPress={handleSearch}
            accessibilityLabel="Search listings"
            style={[styles.searchGo, { backgroundColor: PASTEL_ACCENTS.primary }]}
          >
            <ArrowRight size={16} color={PASTEL_ACCENTS.onPastel} strokeWidth={2.2} />
          </Pressable>
        </View>

        {/* Compact trust banner */}
        <View style={[styles.trustBanner, { backgroundColor: colors.primarySoft, borderColor: colors.border }]}>
          <ShieldCheck size={18} color={colors.primaryText} strokeWidth={2.1} />
          <Text style={[styles.trustText, { color: colors.text }]}>
            Every piece carries a Condition Swing Tag. Payments held in Demo Escrow until delivery.
          </Text>
        </View>

        {/* Categories */}
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Categories</Text>
            <Pressable onPress={() => navigation.navigate('Listing', { category: 'all', title: 'All Listings' })}>
              <Text style={[styles.seeAll, { color: colors.primaryText }]}>Browse all</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catRow}>
            {CATEGORIES.map((cat) => (
              <Pressable
                key={cat.id}
                onPress={() =>
                  navigation.navigate('Listing', {
                    category: cat.id,
                    title: cat.id === 'all' ? 'All Listings' : cat.label,
                  })
                }
                style={({ pressed }) => [styles.catItem, { opacity: pressed ? 0.8 : 1 }]}
              >
                <View style={[styles.catCircle, { backgroundColor: cat.tint }]}>
                  <CategoryGlyph icon={cat.icon} />
                </View>
                <Text style={[styles.catLabel, { color: colors.text }]}>{cat.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Condition Tag Quick Legend */}
        <View style={styles.legendSection}>
          <ConditionLegendRow />
        </View>

        {/* Loading / Error States */}
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={colors.primaryText} />
            <Text style={[styles.statusText, { color: colors.secondary }]}>
              Loading fresh finds...
            </Text>
          </View>
        ) : error ? (
          <EmptyState
            icon={<AlertCircle size={26} color={colors.primaryText} />}
            title="Could not load listings"
            description={error}
            actionLabel="Retry"
            onAction={() => loadProducts(false)}
          />
        ) : products.length === 0 ? (
          <EmptyState
            icon={<Tag size={26} color={colors.primaryText} />}
            title="No items listed yet"
            description="Run supabase/seed.sql to load 24 curated pieces, or list your first item in Sell."
            actionLabel="Refresh"
            onAction={() => loadProducts(false)}
          />
        ) : (
          <>
            {/* Featured */}
            {featured.length > 0 ? (
              <View style={styles.section}>
                <View style={styles.sectionHead}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>Featured picks</Text>
                  <Pressable onPress={() => navigation.navigate('Listing', { sort: 'discount', title: 'Top Deals' })}>
                    <Text style={[styles.seeAll, { color: colors.primaryText }]}>See all</Text>
                  </Pressable>
                </View>
                <FlatList
                  horizontal
                  data={featured}
                  keyExtractor={(item) => item.id}
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.hList}
                  renderItem={({ item }) => (
                    <ProductCard
                      product={item}
                      width={carouselWidth}
                      saved={isSaved(item.id)}
                      onToggleSave={() => handleToggleSave(item.id)}
                      onPress={() => navigation.navigate('ProductDetails', { productId: item.id })}
                    />
                  )}
                />
              </View>
            ) : null}

            {/* Recently listed */}
            <View style={styles.section}>
              <View style={styles.sectionHead}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Recently listed</Text>
                <Pressable onPress={() => navigation.navigate('Listing', { sort: 'newest', title: 'Recently Listed' })}>
                  <Text style={[styles.seeAll, { color: colors.primaryText }]}>See all</Text>
                </Pressable>
              </View>
              <FlatList
                horizontal
                data={recent}
                keyExtractor={(item) => `rec-${item.id}`}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hList}
                renderItem={({ item }) => (
                  <ProductCard
                    product={item}
                    width={carouselWidth}
                    saved={isSaved(item.id)}
                    onToggleSave={() => handleToggleSave(item.id)}
                    onPress={() => navigation.navigate('ProductDetails', { productId: item.id })}
                  />
                )}
              />
            </View>

            {/* Recommended 2-column grid */}
            <View style={styles.section}>
              <View style={styles.sectionHead}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Recommended for you</Text>
                <Pressable onPress={() => navigation.navigate('Listing', { category: 'all', title: 'All Listings' })}>
                  <Text style={[styles.seeAll, { color: colors.primaryText }]}>View all</Text>
                </Pressable>
              </View>
              <View style={styles.grid}>
                {(recommended.length > 0 ? recommended : products.slice(0, 6)).map((item) => (
                  <View key={`grid-${item.id}`} style={{ width: cardWidth }}>
                    <ProductCard
                      product={item}
                      saved={isSaved(item.id)}
                      onToggleSave={() => handleToggleSave(item.id)}
                      onPress={() => navigation.navigate('ProductDetails', { productId: item.id })}
                    />
                  </View>
                ))}
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: PASTEL_ACCENTS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontFamily: FONTS.headingBold,
    fontSize: 21,
    lineHeight: 24,
  },
  brandSub: {
    fontFamily: FONTS.body,
    fontSize: 12,
  },
  profileBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 28,
    gap: 16,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.input,
    borderWidth: 1,
    paddingLeft: 14,
    paddingRight: 6,
    minHeight: 48,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 15,
    paddingVertical: 10,
  },
  searchGo: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trustBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.input,
    borderWidth: 1,
  },
  trustText: {
    flex: 1,
    fontFamily: FONTS.bodyMedium,
    fontSize: 12,
    lineHeight: 17,
  },
  section: {
    gap: 10,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontFamily: FONTS.headingBold,
    fontSize: 18,
  },
  seeAll: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13,
  },
  catRow: {
    gap: 14,
    paddingVertical: 2,
  },
  catItem: {
    alignItems: 'center',
    gap: 6,
    width: 60,
  },
  catCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catLabel: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 12,
  },
  legendSection: {
    marginTop: -4,
  },
  hList: {
    gap: 12,
    paddingRight: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  centerBox: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 10,
  },
  statusText: {
    fontFamily: FONTS.body,
    fontSize: 14,
  },
});
