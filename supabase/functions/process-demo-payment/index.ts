// Supabase Edge Function: process-demo-payment
// Built-in demo payment processor (NO Razorpay account or secret keys required).
// Authoritatively calculates item + ₹49 shipping + ₹25 protection on the server,
// validates the product is available & not owned by caller, generates a demo
// payment ID, and on success atomically marks the item sold and creates the order.
//
// SECURITY: Never accepts or stores card numbers, CVVs, PINs, OTPs, or UPI details.

import {
  corsHeaders,
  createAdminClient,
  getAuthenticatedUser,
  getSupabaseEdgeConfig,
  jsonResponse,
} from '../_shared/supabase.ts';

const SHIPPING_FEE = 49;
const PROTECTION_FEE = 25;
const ALLOWED_DEMO_BANKS = ['Demo Bank A', 'Demo Bank B', 'Demo Bank C'] as const;

type DemoMethod = 'upi' | 'card' | 'netbanking';

function generateDemoPaymentId(): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  return `DEMO-${Date.now().toString(36).toUpperCase()}-${hex}`;
}

function buildMethodLabel(method: DemoMethod, demoBankName?: string): string {
  if (method === 'upi') return 'UPI · Demo';
  if (method === 'card') return 'Card · Demo';
  const bank = ALLOWED_DEMO_BANKS.includes(demoBankName as (typeof ALLOWED_DEMO_BANKS)[number])
    ? demoBankName
    : 'Demo Bank A';
  return `Netbanking · ${bank}`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { supabaseUrl, publishableKey, secretKey } = getSupabaseEdgeConfig();

    const { user, error: authError } = await getAuthenticatedUser(req, supabaseUrl, publishableKey);
    if (authError || !user) {
      return jsonResponse({ error: authError || 'Please log in to complete checkout.' }, 401);
    }

    const body = await req.json();
    const productId: string | undefined = body?.product_id;
    const offerId: string | undefined = body?.offer_id;
    const addressSnapshot = body?.address_snapshot;
    const rawMethod: string = String(body?.payment_method || 'upi');
    const outcome: string = String(body?.outcome || 'success');
    const demoBankName: string | undefined = body?.demo_bank_name;

    if (!['upi', 'card', 'netbanking'].includes(rawMethod)) {
      return jsonResponse({ error: 'Invalid payment method selected.' }, 400);
    }
    const paymentMethod = rawMethod as DemoMethod;

    if (!['success', 'failed'].includes(outcome)) {
      return jsonResponse({ error: 'Invalid demo payment outcome.' }, 400);
    }

    if (!productId || !addressSnapshot?.line1 || !addressSnapshot?.pincode) {
      return jsonResponse({ error: 'Product and valid shipping address are required.' }, 400);
    }

    const admin = createAdminClient(supabaseUrl, secretKey);

    // Fetch authoritative product row
    const { data: product, error: prodErr } = await admin
      .from('products')
      .select('id, seller_id, brand, name, price, status')
      .eq('id', productId)
      .single();

    if (prodErr || !product) {
      return jsonResponse({ error: 'Product not found.' }, 404);
    }
    if (product.status !== 'available') {
      return jsonResponse({ error: 'This item has already been sold or reserved.' }, 409);
    }
    if (product.seller_id === user.id) {
      return jsonResponse({ error: 'You cannot buy your own listing.' }, 403);
    }

    // Authoritative item price (accepted offer or listing price)
    let itemPrice = Number(product.price);
    let verifiedOfferId: string | null = null;

    if (offerId) {
      const { data: offer, error: offErr } = await admin
        .from('offers')
        .select('id, product_id, buyer_id, amount, status')
        .eq('id', offerId)
        .single();

      if (offErr || !offer) {
        return jsonResponse({ error: 'Offer not found.' }, 404);
      }
      if (offer.buyer_id !== user.id || offer.product_id !== product.id) {
        return jsonResponse({ error: 'Offer does not belong to this buyer or product.' }, 403);
      }
      if (offer.status !== 'accepted') {
        return jsonResponse({ error: 'Only accepted offers can be checked out.' }, 409);
      }
      itemPrice = Number(offer.amount);
      verifiedOfferId = offer.id;
    }

    const totalAmount = itemPrice + SHIPPING_FEE + PROTECTION_FEE;
    const paymentId = generateDemoPaymentId();
    const methodLabel = buildMethodLabel(paymentMethod, demoBankName);
    const paidAt = new Date().toISOString();

    // Simulated failure path — does NOT mark item sold or create an order
    if (outcome === 'failed') {
      return jsonResponse({
        status: 'failed',
        payment_id: paymentId,
        amount: totalAmount,
        method_label: methodLabel,
        paid_at: paidAt,
        error: 'Demo payment declined. No real money was charged and the item is still available.',
      });
    }

    // Atomically lock product as sold
    const { data: soldProduct, error: soldErr } = await admin
      .from('products')
      .update({ status: 'sold', updated_at: paidAt })
      .eq('id', product.id)
      .eq('status', 'available')
      .select('id, seller_id, brand, name')
      .single();

    if (soldErr || !soldProduct) {
      return jsonResponse({ error: 'This item was just purchased by someone else.' }, 409);
    }

    // Complete accepted offer if used
    if (verifiedOfferId) {
      await admin
        .from('offers')
        .update({ status: 'completed', updated_at: paidAt })
        .eq('id', verifiedOfferId);
    }

    // Increment seller items_sold
    const { data: sellerProfile } = await admin
      .from('profiles')
      .select('items_sold')
      .eq('id', soldProduct.seller_id)
      .single();
    if (sellerProfile) {
      await admin
        .from('profiles')
        .update({ items_sold: (sellerProfile.items_sold || 0) + 1 })
        .eq('id', soldProduct.seller_id);
    }

    // Create order in Demo Escrow
    const orderNumber = `RW-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const trackingId = `DLV${Math.floor(100000000 + Math.random() * 900000000)}IN`;
    const nowLabel = new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    }).format(new Date());

    const estDate = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000);
    const estLabel =
      new Intl.DateTimeFormat('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        timeZone: 'Asia/Kolkata',
      }).format(estDate) + ' · by 7:00 PM';

    const safeAddress = {
      label: String(addressSnapshot.label || 'Home'),
      recipient_name: String(addressSnapshot.recipient_name || ''),
      phone: String(addressSnapshot.phone || ''),
      line1: String(addressSnapshot.line1 || ''),
      line2: String(addressSnapshot.line2 || ''),
      city: String(addressSnapshot.city || ''),
      state: String(addressSnapshot.state || ''),
      pincode: String(addressSnapshot.pincode || ''),
    };

    const { data: order, error: ordErr } = await admin
      .from('orders')
      .insert({
        order_number: orderNumber,
        product_id: product.id,
        buyer_id: user.id,
        seller_id: soldProduct.seller_id,
        offer_id: verifiedOfferId,
        address_snapshot: safeAddress,
        item_price: itemPrice,
        shipping_fee: SHIPPING_FEE,
        protection_fee: PROTECTION_FEE,
        total_amount: totalAmount,
        payment_provider: 'demo_builtin',
        payment_id: paymentId,
        razorpay_payment_id: paymentId, // kept populated for backwards compatibility
        payment_method_label: methodLabel,
        payment_status: 'held_in_escrow_demo',
        stage: 'Confirmed',
        stage_timestamps: { Confirmed: nowLabel },
        courier_name: 'Delhivery Express',
        tracking_id: trackingId,
        estimated_delivery: estLabel,
      })
      .select('*')
      .single();

    if (ordErr || !order) {
      console.error('Order insert error:', ordErr);
      // Roll back sold status if order creation unexpectedly failed
      await admin.from('products').update({ status: 'available' }).eq('id', product.id);
      return jsonResponse({ error: 'Could not create order. Please try again.' }, 500);
    }

    // Post system message in existing conversation if present
    const { data: conv } = await admin
      .from('conversations')
      .select('id')
      .eq('product_id', product.id)
      .eq('buyer_id', user.id)
      .maybeSingle();

    if (conv) {
      await admin.from('messages').insert({
        conversation_id: conv.id,
        sender_id: null,
        sender_role: 'system',
        text: `Order ${orderNumber} confirmed. Demo payment ${paymentId} (${methodLabel}) held in Demo Escrow until delivery.`,
      });
    }

    return jsonResponse({
      status: 'success',
      payment_id: paymentId,
      amount: totalAmount,
      method_label: methodLabel,
      paid_at: paidAt,
      order,
    });
  } catch (err) {
    console.error('process-demo-payment error:', err);
    return jsonResponse({ error: 'Unexpected error processing demo payment.' }, 500);
  }
});
