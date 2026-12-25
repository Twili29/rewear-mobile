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
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { MessageCircle } from 'lucide-react-native';
import { EmptyState } from '../components/EmptyState';
import { FONTS, PASTEL_ACCENTS, RADIUS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { formatClock, formatINR } from '../lib/format';
import { resolveImageSource } from '../lib/imageMap';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { Conversation, RootStackParamList } from '../types';

export function ChatsListScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const [chats, setChats] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadChats = useCallback(
    async (isRefresh = false) => {
      if (!user || !isSupabaseConfigured) {
        setChats([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      const { data } = await supabase
        .from('conversations')
        .select(
          '*, product:products(*), buyer:profiles!buyer_id(*), seller:profiles!seller_id(*)',
        )
        .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
        .order('last_message_at', { ascending: false });

      setChats((data || []) as Conversation[]);
      setLoading(false);
      setRefreshing(false);
    },
    [user],
  );

  useFocusEffect(
    useCallback(() => {
      loadChats();
    }, [loadChats]),
  );

  useEffect(() => {
    if (!user || !isSupabaseConfigured) return;
    const channel = supabase
      .channel(`chats-list-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'conversations' },
        () => loadChats(true),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, loadChats]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.text }]}>Chats</Text>
      </View>

      {!user ? (
        <View style={styles.pad}>
          <EmptyState
            icon={<MessageCircle size={24} color={colors.primaryText} />}
            title="Sign in to message sellers"
            description="Ask about sizing, request extra photos, and negotiate safely with structured offer cards."
            actionLabel="Log in or Sign up"
            onAction={() => navigation.navigate('Login')}
          />
        </View>
      ) : loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primaryText} />
        </View>
      ) : chats.length === 0 ? (
        <View style={styles.pad}>
          <EmptyState
            icon={<MessageCircle size={24} color={colors.primaryText} />}
            title="No conversations yet"
            description="Open any listing and tap Chat with seller to ask questions or make an offer."
            actionLabel="Browse items"
            onAction={() => navigation.navigate('Listing', { category: 'all', title: 'Discover' })}
          />
        </View>
      ) : (
        <FlatList
          data={chats}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadChats(true)} tintColor={colors.primaryText} />
          }
          renderItem={({ item }) => {
            const isBuyer = item.buyer_id === user.id;
            const counterpart = isBuyer ? item.seller : item.buyer;
            const unread = isBuyer ? item.buyer_unread : item.seller_unread;
            return (
              <Pressable
                onPress={() =>
                  navigation.navigate('ChatDetail', {
                    conversationId: item.id,
                    productId: item.product_id,
                  })
                }
                style={({ pressed }) => [
                  styles.row,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    opacity: pressed ? 0.9 : 1,
                  },
                ]}
              >
                <Image
                  source={resolveImageSource(item.product?.images?.[0])}
                  style={[styles.thumb, { backgroundColor: colors.cardAlt }]}
                  contentFit="cover"
                />
                <View style={styles.meta}>
                  <View style={styles.topLine}>
                    <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                      {counterpart?.full_name || 'ReWear member'}
                    </Text>
                    <Text style={[styles.time, { color: colors.secondary }]}>
                      {formatClock(item.last_message_at)}
                    </Text>
                  </View>
                  <Text style={[styles.prodLine, { color: colors.primaryText }]} numberOfLines={1}>
                    {item.product ? `${item.product.brand} ${item.product.name} · ${formatINR(item.product.price)}` : 'Listing'}
                  </Text>
                  <View style={styles.bottomLine}>
                    <Text
                      style={[
                        styles.preview,
                        { color: unread > 0 ? colors.text : colors.secondary, fontFamily: unread > 0 ? FONTS.bodySemiBold : FONTS.body },
                      ]}
                      numberOfLines={1}
                    >
                      {item.last_message_text}
                    </Text>
                    {unread > 0 ? (
                      <View style={styles.unreadBadge}>
                        <Text style={styles.unreadText}>{unread}</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            );
          }}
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
  title: {
    fontFamily: FONTS.headingBold,
    fontSize: 24,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pad: { paddingHorizontal: 16, marginTop: 12 },
  list: {
    padding: 16,
    gap: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: RADIUS.card,
    borderWidth: 1,
  },
  thumb: {
    width: 60,
    height: 60,
    borderRadius: 12,
  },
  meta: {
    flex: 1,
    gap: 3,
  },
  topLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  name: {
    fontFamily: FONTS.headingBold,
    fontSize: 15,
    flex: 1,
  },
  time: {
    fontFamily: FONTS.body,
    fontSize: 12,
  },
  prodLine: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
  },
  bottomLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  preview: {
    fontSize: 13,
    flex: 1,
  },
  unreadBadge: {
    backgroundColor: PASTEL_ACCENTS.primary,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
    color: PASTEL_ACCENTS.onPastel,
  },
});
