import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ArrowLeft, HandCoins, Send, ShieldCheck, X } from 'lucide-react-native';
import { Button } from '../components/Button';
import { OfferCard } from '../components/OfferCard';
import { FONTS, PASTEL_ACCENTS, RADIUS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { formatClock, formatINR } from '../lib/format';
import { resolveImageSource } from '../lib/imageMap';
import { supabase } from '../lib/supabase';
import { ChatMessage, Conversation, Offer, Product, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'ChatDetail'>;

export function ChatDetailScreen({ route, navigation }: Props) {
  const { conversationId, productId } = route.params;
  const { colors } = useTheme();
  const { user } = useAuth();
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const [conv, setConv] = useState<Conversation | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [offerAmount, setOfferAmount] = useState('');
  const [offerNote, setOfferNote] = useState('');
  const [offerBusyId, setOfferBusyId] = useState<string | null>(null);
  const [sendingOffer, setSendingOffer] = useState(false);

  const loadAll = useCallback(async () => {
    const [convRes, prodRes, msgRes] = await Promise.all([
      supabase
        .from('conversations')
        .select('*, buyer:profiles!buyer_id(*), seller:profiles!seller_id(*)')
        .eq('id', conversationId)
        .single(),
      supabase.from('products').select('*, seller:profiles!seller_id(*)').eq('id', productId).single(),
      supabase
        .from('messages')
        .select('*, offer:offers(*)')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true }),
    ]);

    if (convRes.data) setConv(convRes.data as Conversation);
    if (prodRes.data) setProduct(prodRes.data as Product);
    if (msgRes.data) setMessages(msgRes.data as ChatMessage[]);
    setLoading(false);

    // Clear unread count
    supabase.rpc('mark_conversation_read', { p_conversation_id: conversationId }).then(() => undefined);
  }, [conversationId, productId]);

  useEffect(() => {
    loadAll();

    const channel = supabase
      .channel(`chat-${conversationId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` },
        async (payload) => {
          const incoming = payload.new as ChatMessage;
          let fullMsg = incoming;
          if (incoming.offer_id) {
            const { data: offData } = await supabase
              .from('offers')
              .select('*')
              .eq('id', incoming.offer_id)
              .maybeSingle();
            fullMsg = { ...incoming, offer: offData as Offer | null };
          }
          setMessages((prev) => {
            if (prev.some((m) => m.id === fullMsg.id)) return prev;
            if (fullMsg.client_temp_id && prev.some((m) => m.client_temp_id === fullMsg.client_temp_id)) {
              return prev.map((m) => (m.client_temp_id === fullMsg.client_temp_id ? fullMsg : m));
            }
            return [...prev, fullMsg];
          });
          supabase.rpc('mark_conversation_read', { p_conversation_id: conversationId }).then(() => undefined);
        },
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'offers', filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          const updated = payload.new as Offer;
          setMessages((prev) =>
            prev.map((m) => (m.offer_id === updated.id ? { ...m, offer: updated } : m)),
          );
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, loadAll]);

  const isBuyer = Boolean(user && conv && user.id === conv.buyer_id);
  const viewerRole: 'buyer' | 'seller' = isBuyer ? 'buyer' : 'seller';
  const counterpart = isBuyer ? conv?.seller : conv?.buyer;
  const productAvailable = product?.status === 'available';

  const triggerDemoReply = (payload: { trigger_type: 'message' | 'offer'; message_text?: string; offer_id?: string }) => {
    if (!isBuyer || !conv?.seller?.is_demo_seller) return;
    supabase.functions
      .invoke('demo-seller-reply', {
        body: { conversation_id: conversationId, ...payload },
      })
      .catch(() => undefined);
  };

  // Instant optimistic send!
  const handleSendText = async () => {
    const trimmed = text.trim();
    if (!trimmed || !user || !conv) return;

    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const optimistic: ChatMessage = {
      id: tempId,
      client_temp_id: tempId,
      conversation_id: conversationId,
      sender_id: user.id,
      sender_role: viewerRole,
      text: trimmed,
      offer_id: null,
      created_at: new Date().toISOString(),
      pending: true,
    };

    setText('');
    setMessages((prev) => [...prev, optimistic]);
    requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));

    const { data, error } = await supabase
      .from('messages')
      .insert({
        conversation_id: conversationId,
        sender_id: user.id,
        sender_role: viewerRole,
        text: trimmed,
        client_temp_id: tempId,
      })
      .select('*')
      .single();

    if (!error && data) {
      setMessages((prev) =>
        prev.map((m) => (m.client_temp_id === tempId ? (data as ChatMessage) : m)),
      );
      triggerDemoReply({ trigger_type: 'message', message_text: trimmed });
    } else {
      setMessages((prev) => prev.filter((m) => m.client_temp_id !== tempId));
    }
  };

  const handleMakeOffer = async () => {
    if (!user || !conv || !product || !isBuyer) return;
    const amount = parseInt(offerAmount.replace(/[^0-9]/g, ''), 10);
    if (!amount || amount < 50 || amount >= product.price) {
      return;
    }

    setSendingOffer(true);
    const { data: createdOffer, error: offErr } = await supabase
      .from('offers')
      .insert({
        conversation_id: conversationId,
        product_id: product.id,
        buyer_id: user.id,
        seller_id: conv.seller_id,
        amount,
        original_price: product.price,
        note: offerNote.trim(),
        status: 'pending',
      })
      .select('*')
      .single();

    if (!offErr && createdOffer) {
      const { data: msg } = await supabase
        .from('messages')
        .insert({
          conversation_id: conversationId,
          sender_id: user.id,
          sender_role: 'buyer',
          offer_id: createdOffer.id,
        })
        .select('*, offer:offers(*)')
        .single();

      if (msg) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg as ChatMessage]));
      }
      setOfferModalOpen(false);
      setOfferAmount('');
      setOfferNote('');
      requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
      triggerDemoReply({ trigger_type: 'offer', offer_id: createdOffer.id });
    }
    setSendingOffer(false);
  };

  const updateOfferStatus = async (offerId: string, status: 'accepted' | 'rejected' | 'withdrawn') => {
    setOfferBusyId(offerId);
    const { data, error } = await supabase
      .from('offers')
      .update({ status })
      .eq('id', offerId)
      .select('*')
      .single();

    if (!error && data) {
      setMessages((prev) =>
        prev.map((m) => (m.offer_id === offerId ? { ...m, offer: data as Offer } : m)),
      );
    }
    setOfferBusyId(null);
  };

  const suggestedOffer = product ? Math.round((product.price * 0.88) / 10) * 10 : 0;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} accessibilityLabel="Back">
          <ArrowLeft size={22} color={colors.text} />
        </Pressable>
        <View style={styles.headerMid}>
          <Text style={[styles.headerName, { color: colors.text }]} numberOfLines={1}>
            {counterpart?.full_name || 'Conversation'}
          </Text>
          <Text style={[styles.headerSub, { color: colors.secondary }]} numberOfLines={1}>
            {counterpart?.reply_time ? `Replies ${counterpart.reply_time}` : 'Direct message'}
          </Text>
        </View>
      </View>

      {/* Pinned Product Card */}
      {product ? (
        <Pressable
          onPress={() => navigation.navigate('ProductDetails', { productId: product.id })}
          style={[styles.pinned, { backgroundColor: colors.cardAlt, borderBottomColor: colors.border }]}
        >
          <Image
            source={resolveImageSource(product.images[0])}
            style={styles.pinnedImg}
            contentFit="cover"
          />
          <View style={styles.pinnedMeta}>
            <Text style={[styles.pinnedTitle, { color: colors.text }]} numberOfLines={1}>
              {product.brand} {product.name}
            </Text>
            <Text style={[styles.pinnedSub, { color: colors.secondary }]}>
              {formatINR(product.price)} · Size {product.size} · {product.condition}
            </Text>
          </View>
          {isBuyer && productAvailable ? (
            <Button
              title="Make offer"
              variant="primary"
              compact
              onPress={() => {
                setOfferAmount(String(suggestedOffer));
                setOfferModalOpen(true);
              }}
              icon={<HandCoins size={15} color={PASTEL_ACCENTS.onPastel} />}
            />
          ) : null}
        </Pressable>
      ) : null}

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.primaryText} />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.msgList}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
            renderItem={({ item }) => {
              if (item.sender_role === 'system') {
                return (
                  <View style={[styles.systemPill, { backgroundColor: colors.primarySoft, borderColor: colors.border }]}>
                    <ShieldCheck size={14} color={colors.primaryText} />
                    <Text style={[styles.systemText, { color: colors.text }]}>{item.text}</Text>
                  </View>
                );
              }

              if (item.offer) {
                return (
                  <OfferCard
                    offer={item.offer}
                    viewerRole={viewerRole}
                    productAvailable={Boolean(productAvailable)}
                    busy={offerBusyId === item.offer.id}
                    onAccept={() => updateOfferStatus(item.offer!.id, 'accepted')}
                    onReject={() => updateOfferStatus(item.offer!.id, 'rejected')}
                    onWithdraw={() => updateOfferStatus(item.offer!.id, 'withdrawn')}
                    onCheckout={() =>
                      navigation.navigate('Checkout', {
                        productId: item.offer!.product_id,
                        offerId: item.offer!.id,
                        offerAmount: item.offer!.amount,
                      })
                    }
                  />
                );
              }

              const mine = item.sender_role === viewerRole;
              return (
                <View style={[styles.bubbleWrap, { alignSelf: mine ? 'flex-end' : 'flex-start' }]}>
                  <View
                    style={[
                      styles.bubble,
                      mine
                        ? { backgroundColor: PASTEL_ACCENTS.primary }
                        : { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.bubbleText,
                        { color: mine ? PASTEL_ACCENTS.onPastel : colors.text },
                      ]}
                    >
                      {item.text}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.msgTime,
                      { color: colors.secondary, textAlign: mine ? 'right' : 'left' },
                    ]}
                  >
                    {item.pending ? 'Sending...' : formatClock(item.created_at)}
                  </Text>
                </View>
              );
            }}
          />
        )}

        {/* Composer — stays cleanly above keyboard */}
        <View style={[styles.composer, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Write a message..."
            placeholderTextColor={colors.secondary}
            onSubmitEditing={handleSendText}
            returnKeyType="send"
            style={[
              styles.input,
              { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text },
            ]}
          />
          <Pressable
            onPress={handleSendText}
            disabled={!text.trim()}
            accessibilityLabel="Send message"
            style={[
              styles.sendBtn,
              {
                backgroundColor: text.trim() ? PASTEL_ACCENTS.primary : colors.cardAlt,
                opacity: text.trim() ? 1 : 0.6,
              },
            ]}
          >
            <Send
              size={18}
              color={text.trim() ? PASTEL_ACCENTS.onPastel : colors.secondary}
              strokeWidth={2.2}
            />
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {/* Make Offer Modal */}
      <Modal
        visible={offerModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setOfferModalOpen(false)}
      >
        <KeyboardAvoidingView
          style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={[styles.modalSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHead}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Make an offer</Text>
              <Pressable onPress={() => setOfferModalOpen(false)} hitSlop={10}>
                <X size={22} color={colors.text} />
              </Pressable>
            </View>
            {product ? (
              <Text style={[styles.modalSub, { color: colors.secondary }]}>
                Asking price: {formatINR(product.price)}. Suggested fair offer: {formatINR(suggestedOffer)}.
              </Text>
            ) : null}

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.text }]}>Your offer (₹)</Text>
              <TextInput
                value={offerAmount}
                onChangeText={setOfferAmount}
                keyboardType="number-pad"
                placeholder={String(suggestedOffer)}
                placeholderTextColor={colors.secondary}
                style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text }]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.text }]}>Note (optional)</Text>
              <TextInput
                value={offerNote}
                onChangeText={setOfferNote}
                placeholder="e.g. Ready to pay today"
                placeholderTextColor={colors.secondary}
                style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text }]}
              />
            </View>

            <Button
              title="Send offer"
              variant="mint"
              loading={sendingOffer}
              disabled={!offerAmount || (product ? Number(offerAmount) >= product.price || Number(offerAmount) < 50 : true)}
              onPress={handleMakeOffer}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerMid: { flex: 1 },
  headerName: {
    fontFamily: FONTS.headingBold,
    fontSize: 17,
  },
  headerSub: {
    fontFamily: FONTS.body,
    fontSize: 12,
  },
  pinned: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  pinnedImg: {
    width: 44,
    height: 44,
    borderRadius: 10,
  },
  pinnedMeta: { flex: 1, gap: 2 },
  pinnedTitle: {
    fontFamily: FONTS.bodyBold,
    fontSize: 13,
  },
  pinnedSub: {
    fontFamily: FONTS.body,
    fontSize: 12,
  },
  msgList: {
    padding: 16,
    gap: 10,
  },
  systemPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: RADIUS.input,
    borderWidth: 1,
    marginVertical: 4,
  },
  systemText: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 12,
    lineHeight: 17,
  },
  bubbleWrap: {
    maxWidth: '80%',
    gap: 3,
  },
  bubble: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleText: {
    fontFamily: FONTS.body,
    fontSize: 15,
    lineHeight: 20,
  },
  msgTime: {
    fontFamily: FONTS.body,
    fontSize: 12,
    paddingHorizontal: 4,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  input: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.input,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: FONTS.body,
    fontSize: 15,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 14,
  },
  modalHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontFamily: FONTS.headingBold,
    fontSize: 20,
  },
  modalSub: {
    fontFamily: FONTS.body,
    fontSize: 13,
  },
  field: { gap: 6 },
  label: { fontFamily: FONTS.bodySemiBold, fontSize: 13 },
  modalInput: {
    minHeight: 46,
    borderRadius: RADIUS.input,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: FONTS.body,
    fontSize: 15,
  },
});
