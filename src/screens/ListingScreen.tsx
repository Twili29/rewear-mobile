import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  ArrowLeft,
  ArrowUpDown,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react-native';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { ProductCard } from '../components/ProductCard';
import { ALL_FILTER_SIZES, CATEGORIES } from '../constants/catalog';
import { FONTS, PASTEL_ACCENTS, RADIUS } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { useWishlist } from '../context/WishlistContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { CategoryId, ConditionGrade, Product, RootStackParamList, SortOption } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Listing'>;

const SORT_OPTIONS: Array<{ id: SortOption; label: string }> = [
  { id: 'newest', label: 'Newest' },
  { id: 'price_asc', label: 'Price: Low to High' },
  { id: 'price_desc', label: 'Price: High to Low' },
  { id: 'discount', label: 'Biggest Discount' },
];

const PRICE_CAPS = [
  { label: 'Any price', max: null },
  { label: 'Under ₹750', max: 750 },
  { label: 'Under ₹1,000', max: 1000 },
  { label: 'Under ₹1,500', max: 1500 },
  { label: 'Under ₹2,000', max: 2000 },
];

export function ListingScreen({ route, navigation }: Props) {
  const { colors } = useTheme();
  const { isSaved, toggleSave } = useWishlist();
  const { width } = useWindowDimensions();
  const cardWidth = Math.floor((width - 48) / 2);

  const [category, setCategory] = useState<CategoryId>(route.params?.category ?? 'all');
  const [searchText, setSearchText] = useState(route.params?.query ?? '');
  const [appliedQuery, setAppliedQuery] = useState(route.params?.query ?? '');
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [selectedCondition, setSelectedCondition] = useState<ConditionGrade | null>(null);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>(route.params?.sort ?? 'newest');

  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [sortModalOpen, setSortModalOpen] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchFiltered = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setError('Supabase is not configured. Check your .env file.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);

    let q = supabase
      .from('products')
      .select('*, seller:profiles!seller_id(*)')
      .eq('status', 'available');

    if (category !== 'all') q = q.eq('category', category);
    if (selectedSize) q = q.eq('size', selectedSize);
    if (selectedCondition) q = q.eq('condition', selectedCondition);
    if (maxPrice !== null) q = q.lte('price', maxPrice);
    if (appliedQuery.trim()) {
      const term = appliedQuery.trim().replace(/[%,]/g, '');
      q = q.or(`name.ilike.%${term}%,brand.ilike.%${term}%,color.ilike.%${term}%`);
    }

    if (sortBy === 'price_asc') q = q.order('price', { ascending: true });
    else if (sortBy === 'price_desc') q = q.order('price', { ascending: false });
    else q = q.order('created_at', { ascending: false });

    const { data, error: dbErr } = await q;
    if (dbErr) {
      setError(dbErr.message);
      setProducts([]);
    } else {
      let rows = (data || []) as Product[];
      if (sortBy === 'discount') {
        rows = [...rows].sort((a, b) => {
          const da = a.original_price > a.price ? (a.original_price - a.price) / a.original_price : 0;
          const db = b.original_price > b.price ? (b.original_price - b.price) / b.original_price : 0;
          return db - da;
        });
      }
      setProducts(rows);
    }
    setLoading(false);
  }, [category, selectedSize, selectedCondition, maxPrice, appliedQuery, sortBy]);

  useEffect(() => {
    fetchFiltered();
  }, [fetchFiltered]);

  const activeFilterCount =
    (category !== 'all' ? 1 : 0) +
    (selectedSize ? 1 : 0) +
    (selectedCondition ? 1 : 0) +
    (maxPrice !== null ? 1 : 0);

  const clearAll = () => {
    setCategory('all');
    setSelectedSize(null);
    setSelectedCondition(null);
    setMaxPrice(null);
    setSearchText('');
    setAppliedQuery('');
  };

  const handleToggleSave = async (productId: string) => {
    const res = await toggleSave(productId);
    if (res.requiresAuth) navigation.navigate('Login');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      {/* Top Bar */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={10}
          accessibilityLabel="Back"
          style={[styles.iconBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <ArrowLeft size={20} color={colors.text} />
        </Pressable>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
          {route.params?.title || 'Discover'}
        </Text>
        <Text style={[styles.countText, { color: colors.secondary }]}>
          {loading ? '' : `${products.length}`}
        </Text>
      </View>

      {/* Search + Controls */}
      <View style={styles.controlsWrap}>
        <View style={[styles.searchRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Search size={17} color={colors.secondary} />
          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            onSubmitEditing={() => setAppliedQuery(searchText)}
            returnKeyType="search"
            placeholder="Search brand, item, or color"
            placeholderTextColor={colors.secondary}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {searchText ? (
            <Pressable
              onPress={() => {
                setSearchText('');
                setAppliedQuery('');
              }}
              hitSlop={8}
            >
              <X size={16} color={colors.secondary} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.btnRow}>
          <Pressable
            onPress={() => setFilterModalOpen(true)}
            style={[
              styles.toolChip,
              {
                backgroundColor: activeFilterCount > 0 ? PASTEL_ACCENTS.primary : colors.card,
                borderColor: activeFilterCount > 0 ? PASTEL_ACCENTS.primary : colors.border,
              },
            ]}
          >
            <SlidersHorizontal
              size={15}
              color={activeFilterCount > 0 ? PASTEL_ACCENTS.onPastel : colors.text}
            />
            <Text
              style={[
                styles.toolChipText,
                { color: activeFilterCount > 0 ? PASTEL_ACCENTS.onPastel : colors.text },
              ]}
            >
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setSortModalOpen(true)}
            style={[styles.toolChip, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <ArrowUpDown size={15} color={colors.text} />
            <Text style={[styles.toolChipText, { color: colors.text }]}>
              {SORT_OPTIONS.find((s) => s.id === sortBy)?.label}
            </Text>
          </Pressable>
        </View>

        {/* Category quick pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillsRow}>
          {CATEGORIES.map((c) => {
            const active = category === c.id;
            return (
              <Pressable
                key={c.id}
                onPress={() => setCategory(c.id)}
                style={[
                  styles.catPill,
                  {
                    backgroundColor: active ? PASTEL_ACCENTS.primary : colors.card,
                    borderColor: active ? PASTEL_ACCENTS.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.catPillText,
                    { color: active ? PASTEL_ACCENTS.onPastel : colors.text },
                  ]}
                >
                  {c.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Grid */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primaryText} />
        </View>
      ) : error ? (
        <View style={styles.pad}>
          <EmptyState
            icon={<SlidersHorizontal size={24} color={colors.primaryText} />}
            title="Unable to fetch items"
            description={error}
            actionLabel="Retry"
            onAction={fetchFiltered}
          />
        </View>
      ) : products.length === 0 ? (
        <View style={styles.pad}>
          <EmptyState
            icon={<Search size={24} color={colors.primaryText} />}
            title="No matching finds"
            description="Try removing a filter or searching for another brand or category."
            actionLabel="Clear filters"
            onAction={clearAll}
          />
        </View>
      ) : (
        <FlatList
          data={products}
          numColumns={2}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          columnWrapperStyle={styles.columnWrap}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <View style={{ width: cardWidth }}>
              <ProductCard
                product={item}
                saved={isSaved(item.id)}
                onToggleSave={() => handleToggleSave(item.id)}
                onPress={() => navigation.navigate('ProductDetails', { productId: item.id })}
              />
            </View>
          )}
        />
      )}

      {/* Filter Modal */}
      <Modal
        visible={filterModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterModalOpen(false)}
      >
        <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
          <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.sheetHead}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>Filters</Text>
              <Pressable onPress={() => setFilterModalOpen(false)} hitSlop={10}>
                <X size={22} color={colors.text} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.sheetBody}>
              <Text style={[styles.filterHeading, { color: colors.text }]}>Category</Text>
              <View style={styles.chipWrap}>
                {CATEGORIES.map((c) => {
                  const active = category === c.id;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => setCategory(c.id)}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: active ? PASTEL_ACCENTS.primary : colors.cardAlt,
                          borderColor: active ? PASTEL_ACCENTS.primary : colors.border,
                        },
                      ]}
                    >
                      <Text style={{ fontFamily: FONTS.bodySemiBold, fontSize: 13, color: active ? PASTEL_ACCENTS.onPastel : colors.text }}>
                        {c.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.filterHeading, { color: colors.text }]}>Condition</Text>
              <View style={styles.chipWrap}>
                {(['Like New', 'Good', 'Used'] as ConditionGrade[]).map((g) => {
                  const active = selectedCondition === g;
                  return (
                    <Pressable
                      key={g}
                      onPress={() => setSelectedCondition(active ? null : g)}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: active ? PASTEL_ACCENTS.mint : colors.cardAlt,
                          borderColor: active ? PASTEL_ACCENTS.onPastel : colors.border,
                        },
                      ]}
                    >
                      <Text style={{ fontFamily: FONTS.bodySemiBold, fontSize: 13, color: active ? PASTEL_ACCENTS.onPastel : colors.text }}>
                        {g}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.filterHeading, { color: colors.text }]}>Size</Text>
              <View style={styles.chipWrap}>
                {ALL_FILTER_SIZES.map((sz) => {
                  const active = selectedSize === sz;
                  return (
                    <Pressable
                      key={sz}
                      onPress={() => setSelectedSize(active ? null : sz)}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: active ? PASTEL_ACCENTS.lavender : colors.cardAlt,
                          borderColor: active ? PASTEL_ACCENTS.onPastel : colors.border,
                        },
                      ]}
                    >
                      <Text style={{ fontFamily: FONTS.bodySemiBold, fontSize: 13, color: active ? PASTEL_ACCENTS.onPastel : colors.text }}>
                        {sz}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.filterHeading, { color: colors.text }]}>Max Price</Text>
              <View style={styles.chipWrap}>
                {PRICE_CAPS.map((p) => {
                  const active = maxPrice === p.max;
                  return (
                    <Pressable
                      key={p.label}
                      onPress={() => setMaxPrice(p.max)}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: active ? PASTEL_ACCENTS.butter : colors.cardAlt,
                          borderColor: active ? PASTEL_ACCENTS.onPastel : colors.border,
                        },
                      ]}
                    >
                      <Text style={{ fontFamily: FONTS.bodySemiBold, fontSize: 13, color: active ? PASTEL_ACCENTS.onPastel : colors.text }}>
                        {p.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.sheetFooter}>
              <Button title="Reset" variant="outline" onPress={clearAll} style={{ flex: 1 }} />
              <Button title="Apply filters" onPress={() => setFilterModalOpen(false)} style={{ flex: 1.5 }} />
            </View>
          </View>
        </View>
      </Modal>

      {/* Sort Modal */}
      <Modal
        visible={sortModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSortModalOpen(false)}
      >
        <Pressable
          style={[styles.backdrop, { backgroundColor: colors.overlay }]}
          onPress={() => setSortModalOpen(false)}
        >
          <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.sheetTitle, { color: colors.text, marginBottom: 8 }]}>Sort by</Text>
            {SORT_OPTIONS.map((opt) => {
              const active = sortBy === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => {
                    setSortBy(opt.id);
                    setSortModalOpen(false);
                  }}
                  style={[
                    styles.sortRow,
                    {
                      backgroundColor: active ? colors.primarySoft : 'transparent',
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontFamily: active ? FONTS.bodyBold : FONTS.bodyMedium,
                      fontSize: 15,
                      color: colors.text,
                    }}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>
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
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 12,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontFamily: FONTS.headingBold,
    fontSize: 19,
  },
  countText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 14,
  },
  controlsWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 10,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.input,
    paddingHorizontal: 12,
    minHeight: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 14,
    paddingVertical: 8,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  toolChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  toolChipText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13,
  },
  pillsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  catPill: {
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  catPillText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13,
  },
  listContent: {
    padding: 16,
    gap: 16,
    paddingBottom: 32,
  },
  columnWrap: {
    gap: 16,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pad: {
    paddingHorizontal: 16,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 20,
    maxHeight: '82%',
    gap: 12,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: {
    fontFamily: FONTS.headingBold,
    fontSize: 20,
  },
  sheetBody: {
    gap: 12,
    paddingBottom: 16,
  },
  filterHeading: {
    fontFamily: FONTS.bodyBold,
    fontSize: 14,
    marginTop: 6,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  sheetFooter: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 8,
  },
  sortRow: {
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: RADIUS.input,
    borderWidth: 1,
    marginBottom: 8,
  },
});
