import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Heart } from 'lucide-react-native';
import { EmptyState } from '../components/EmptyState';
import { ProductCard } from '../components/ProductCard';
import { FONTS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useWishlist } from '../context/WishlistContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { Product, RootStackParamList } from '../types';

export function SavedScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { isSaved, toggleSave } = useWishlist();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { width } = useWindowDimensions();
  const cardWidth = Math.floor((width - 48) / 2);

  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadSaved = useCallback(
    async (isRefresh = false) => {
      if (!user || !isSupabaseConfigured) {
        setItems([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      const { data } = await supabase
        .from('wishlists')
        .select('product:products(*, seller:profiles!seller_id(*))')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      const list = (data || [])
        .map((row) => row.product as unknown as Product | null)
        .filter((p): p is Product => Boolean(p));

      setItems(list);
      setLoading(false);
      setRefreshing(false);
    },
    [user],
  );

  useFocusEffect(
    useCallback(() => {
      loadSaved();
    }, [loadSaved]),
  );

  useEffect(() => {
    loadSaved();
  }, [loadSaved]);

  const handleToggle = async (productId: string) => {
    await toggleSave(productId);
    setItems((prev) => prev.filter((p) => p.id !== productId));
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.text }]}>Saved</Text>
        <Text style={[styles.count, { color: colors.secondary }]}>
          {items.length > 0 ? `${items.length} items` : ''}
        </Text>
      </View>

      {!user ? (
        <View style={styles.pad}>
          <EmptyState
            icon={<Heart size={24} color={colors.primaryText} />}
            title="Sign in to save finds"
            description="Bookmark jackets, shoes, and bags you love and keep them synced across devices."
            actionLabel="Log in or Sign up"
            onAction={() => navigation.navigate('Login')}
          />
        </View>
      ) : loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primaryText} />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.pad}>
          <EmptyState
            icon={<Heart size={24} color={colors.primaryText} />}
            title="Your wishlist is empty"
            description="Tap the heart icon on any item to save it here for later."
            actionLabel="Explore listings"
            onAction={() => navigation.navigate('Listing', { category: 'all', title: 'Discover' })}
          />
        </View>
      ) : (
        <FlatList
          data={items}
          numColumns={2}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          columnWrapperStyle={styles.columnWrap}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadSaved(true)} tintColor={colors.primaryText} />
          }
          renderItem={({ item }) => (
            <View style={{ width: cardWidth }}>
              <ProductCard
                product={item}
                saved={isSaved(item.id)}
                onToggleSave={() => handleToggle(item.id)}
                onPress={() => navigation.navigate('ProductDetails', { productId: item.id })}
              />
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  title: {
    fontFamily: FONTS.headingBold,
    fontSize: 24,
  },
  count: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 13,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pad: { paddingHorizontal: 16, marginTop: 12 },
  listContent: { padding: 16, gap: 16, paddingBottom: 32 },
  columnWrap: { gap: 16 },
});
