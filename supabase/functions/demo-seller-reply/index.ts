// Supabase Edge Function: demo-seller-reply
// Auto-replies to buyer messages and offers within ~700ms ONLY for demo sellers
// whose `profiles.is_demo_seller` is true (Meera, Kabir, Tara, Aarav).
// Riya Mehta has `is_demo_seller = false` so she replies manually.

import {
  corsHeaders,
  createAdminClient,
  getAuthenticatedUser,
  getSupabaseEdgeConfig,
  jsonResponse,
} from '../_shared/supabase.ts';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { supabaseUrl, publishableKey, secretKey } = getSupabaseEdgeConfig();

    const { user, error: authError } = await getAuthenticatedUser(req, supabaseUrl, publishableKey);
    if (authError || !user) {
      return jsonResponse({ skipped: true, reason: authError || 'invalid_user' }, 401);
    }

    const { conversation_id, trigger_type, message_text, offer_id } = await req.json();
    if (!conversation_id) return jsonResponse({ error: 'conversation_id required' }, 400);

    const admin = createAdminClient(supabaseUrl, secretKey);

    const { data: conv } = await admin
      .from('conversations')
      .select('id, buyer_id, seller_id, product_id')
      .eq('id', conversation_id)
      .single();

    if (!conv || conv.buyer_id !== user.id) {
      return jsonResponse({ skipped: true, reason: 'not_buyer_in_conversation' });
    }

    const { data: seller } = await admin
      .from('profiles')
      .select('id, full_name, is_demo_seller')
      .eq('id', conv.seller_id)
      .single();

    // Critical requirement: Riya replies manually; only other demo sellers auto-reply!
    if (!seller?.is_demo_seller) {
      return jsonResponse({ skipped: true, reason: 'manual_seller' });
    }

    const { data: product } = await admin
      .from('products')
      .select('id, brand, name, price, condition, size, shipping_days, status')
      .eq('id', conv.product_id)
      .single();

    if (!product) return jsonResponse({ skipped: true, reason: 'missing_product' });

    // Respond quickly (< 1 second total)
    await sleep(450);

    if (trigger_type === 'offer' && offer_id) {
      const { data: offer } = await admin
        .from('offers')
        .select('id, amount, status')
        .eq('id', offer_id)
        .single();

      if (!offer || offer.status !== 'pending') {
        return jsonResponse({ skipped: true, reason: 'offer_not_pending' });
      }

      const ratio = offer.amount / product.price;
      const accept = ratio >= 0.82;
      const newStatus = accept ? 'accepted' : 'rejected';

      await admin
        .from('offers')
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq('id', offer.id);

      const counterPrice = Math.round((product.price * 0.88) / 10) * 10;
      const replyText = accept
        ? `Happy to accept ₹${offer.amount.toLocaleString('en-IN')} for the ${product.brand} ${product.name}. You can complete checkout right from the offer card.`
        : `Thanks for the offer, though ₹${offer.amount.toLocaleString('en-IN')} is a bit lower than I can go. I would be glad to accept around ₹${counterPrice.toLocaleString('en-IN')} if you would like to send a new offer.`;

      await admin.from('messages').insert({
        conversation_id: conv.id,
        sender_id: seller.id,
        sender_role: 'seller',
        text: replyText,
      });

      return jsonResponse({ replied: true, offer_status: newStatus });
    }

    // Regular text message auto-reply
    const lower = String(message_text || '').toLowerCase();
    let reply = '';
    if (lower.includes('available') || lower.includes('still')) {
      reply = product.status === 'available'
        ? `Hi, yes the ${product.name} is still available and ready to pack. Feel free to send an offer or tap Buy now.`
        : 'Sorry, this item has already been sold.';
    } else if (lower.includes('fit') || lower.includes('size') || lower.includes('measure')) {
      reply = `It is true to size ${product.size}. Exact measurements are listed under the condition tag on the product page, and I can ship within ${product.shipping_days}.`;
    } else if (lower.includes('flaw') || lower.includes('condition') || lower.includes('stain') || lower.includes('scratch')) {
      reply = `I inspected it carefully and marked it as ${product.condition}. Every detail and close-up photo is shown on the listing card so there are no surprises.`;
    } else if (lower.includes('ship') || lower.includes('deliver') || lower.includes('dispatch')) {
      reply = `I dispatch within 24 hours in a sealed ReWear pouch. Estimated delivery is ${product.shipping_days} with full tracking.`;
    } else if (lower.includes('price') || lower.includes('discount') || lower.includes('offer') || lower.includes('lower')) {
      const hint = Math.round((product.price * 0.88) / 10) * 10;
      reply = `I am open to reasonable offers. Feel free to use the Make offer button — around ₹${hint.toLocaleString('en-IN')} would work well for me.`;
    } else {
      reply = `Thanks for reaching out about the ${product.brand} ${product.name}. Let me know if you need any measurements, extra details, or want to make an offer.`;
    }

    await admin.from('messages').insert({
      conversation_id: conv.id,
      sender_id: seller.id,
      sender_role: 'seller',
      text: reply,
    });

    return jsonResponse({ replied: true });
  } catch (err) {
    console.error('demo-seller-reply error:', err);
    return jsonResponse({ error: 'Auto-reply error' }, 500);
  }
});
