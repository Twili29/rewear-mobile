import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  ImagePlus,
  Sparkles,
  Trash2,
} from 'lucide-react-native';
import { Button } from '../components/Button';
import { ConditionTagSelector } from '../components/ConditionTag';
import { EmptyState } from '../components/EmptyState';
import {
  CATEGORY_SIZES,
  CONDITION_META,
  SELL_CATEGORIES,
  SUGGESTED_PRICE_RANGES,
} from '../constants/catalog';
import { FONTS, PASTEL_ACCENTS, PROTECTION_FEE, RADIUS, SHIPPING_FEE } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { formatINR } from '../lib/format';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { ConditionGrade, ProductCategory, RootStackParamList } from '../types';

const PHOTO_SLOTS = [
  { key: 'front', label: 'Front', hint: 'Required · Full item', required: true },
  { key: 'back', label: 'Back', hint: 'Recommended', required: false },
  { key: 'label', label: 'Label', hint: 'Brand & size tag', required: false },
  { key: 'flaws', label: 'Flaws', hint: 'Close-up if any', required: false },
] as const;

type SlotKey = (typeof PHOTO_SLOTS)[number]['key'];

export function SellScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [photos, setPhotos] = useState<Partial<Record<SlotKey, { uri: string; base64?: string | null; mimeType?: string }>>>({});

  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState<ProductCategory>('jackets');
  const [size, setSize] = useState('M');
  const [color, setColor] = useState('');
  const [fabric, setFabric] = useState('');
  const [measurements, setMeasurements] = useState('');
  const [description, setDescription] = useState('');

  const [condition, setCondition] = useState<ConditionGrade>('Good');
  const [flawArea, setFlawArea] = useState('');
  const [flawNote, setFlawNote] = useState('');
  const [priceText, setPriceText] = useState('');
  const [mrpText, setMrpText] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publishedId, setPublishedId] = useState<string | null>(null);

  const suggested = SUGGESTED_PRICE_RANGES[category][condition];

  const pickPhoto = async (slot: SlotKey, useCamera: boolean) => {
    setError(null);
    const perm = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!perm.granted) {
      Alert.alert(
        'Permission needed',
        `Allow ${useCamera ? 'camera' : 'photo library'} access in Settings to add item photos.`,
      );
      return;
    }

    const result = useCamera
      ? await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.72,
          base64: true,
        })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.72,
          base64: true,
        });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setPhotos((prev) => ({
        ...prev,
        [slot]: {
          uri: asset.uri,
          base64: asset.base64,
          mimeType: asset.mimeType || 'image/jpeg',
        },
      }));
    }
  };

  const openPhotoChoice = (slot: SlotKey) => {
    Alert.alert('Add photo', `Choose source for ${slot} photo`, [
      { text: 'Camera', onPress: () => pickPhoto(slot, true) },
      { text: 'Photo Library', onPress: () => pickPhoto(slot, false) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const decodeBase64 = (b64: string): Uint8Array => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const clean = b64.replace(/=+$/, '');
    const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
    let p = 0;
    for (let i = 0; i < clean.length; i += 4) {
      const n =
        (chars.indexOf(clean[i]) << 18) |
        (chars.indexOf(clean[i + 1]) << 12) |
        ((chars.indexOf(clean[i + 2]) >= 0 ? chars.indexOf(clean[i + 2]) : 0) << 6) |
        (chars.indexOf(clean[i + 3]) >= 0 ? chars.indexOf(clean[i + 3]) : 0);
      out[p++] = (n >> 16) & 255;
      if (clean[i + 2] && p < out.length) out[p++] = (n >> 8) & 255;
      if (clean[i + 3] && p < out.length) out[p++] = n & 255;
    }
    return out;
  };

  const uploadSlotToSupabase = async (slot: SlotKey): Promise<string> => {
    const item = photos[slot]!;
    if (!item.base64 || !user) {
      throw new Error(`Could not read ${slot} image data.`);
    }
    const ext = item.mimeType?.includes('png') ? 'png' : 'jpg';
    const filePath = `${user.id}/${Date.now()}-${slot}.${ext}`;
    const bytes = decodeBase64(item.base64);

    const { error: uploadErr } = await supabase.storage
      .from('product-images')
      .upload(filePath, bytes, {
        contentType: item.mimeType || 'image/jpeg',
        upsert: false,
      });

    if (uploadErr) throw uploadErr;

    const { data } = supabase.storage.from('product-images').getPublicUrl(filePath);
    return data.publicUrl;
  };

  const handleNext = () => {
    setError(null);
    if (step === 1) {
      if (!photos.front) {
        setError('Add at least a Front photo to continue.');
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (name.trim().length < 3 || brand.trim().length < 2) {
        setError('Enter both item name and brand.');
        return;
      }
      if (!priceText) setPriceText(String(suggested.ideal));
      setStep(3);
    }
  };

  const handlePublish = async () => {
    setError(null);
    if (!user || !isSupabaseConfigured) {
      setError('Sign in to publish a listing.');
      return;
    }
    const price = parseInt(priceText.replace(/[^0-9]/g, ''), 10);
    if (!price || price < 50) {
      setError('Enter a valid selling price (at least ₹50).');
      return;
    }
    const rawMrp = parseInt(mrpText.replace(/[^0-9]/g, ''), 10);
    const originalPrice = rawMrp && rawMrp >= price ? rawMrp : Math.round(price * 2.5);

    setSubmitting(true);
    try {
      const uploadedUrls: string[] = [];
      const labels: string[] = [];
      let flawPhotoUrl: string | undefined;

      for (const slot of PHOTO_SLOTS) {
        if (photos[slot.key]) {
          const url = await uploadSlotToSupabase(slot.key);
          uploadedUrls.push(url);
          labels.push(`${slot.label} View`);
          if (slot.key === 'flaws') flawPhotoUrl = url;
        }
      }

      const flaws =
        flawNote.trim().length > 0
          ? [
              {
                area: flawArea.trim() || 'Noted detail',
                note: flawNote.trim(),
                severity: condition === 'Used' ? 'Visible' : 'Minor',
                photo: flawPhotoUrl || uploadedUrls[0],
              },
            ]
          : [
              {
                area: 'Overall check',
                note:
                  condition === 'Like New'
                    ? 'Clean finish, no visible stains or flaws reported.'
                    : 'Gently inspected by seller prior to listing.',
                severity: 'None',
                photo: uploadedUrls[0],
              },
            ];

      const { data, error: insertErr } = await supabase
        .from('products')
        .insert({
          seller_id: user.id,
          brand: brand.trim(),
          name: name.trim(),
          category,
          size,
          price,
          original_price: originalPrice,
          condition,
          condition_meaning: CONDITION_META[condition].shortMeaning,
          flaws,
          images: uploadedUrls,
          image_labels: labels,
          description: description.trim() || `${brand.trim()} ${name.trim()} listed on ReWear in ${condition} condition.`,
          measurements: measurements.trim(),
          fabric: fabric.trim(),
          color: color.trim(),
          shipping_fee: SHIPPING_FEE,
          protection_fee: PROTECTION_FEE,
          status: 'available',
        })
        .select('id')
        .single();

      if (insertErr) throw insertErr;
      setPublishedId(data.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish listing.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setStep(1);
    setPhotos({});
    setName('');
    setBrand('');
    setColor('');
    setFabric('');
    setMeasurements('');
    setDescription('');
    setFlawArea('');
    setFlawNote('');
    setPriceText('');
    setMrpText('');
    setPublishedId(null);
    setError(null);
  };

  if (!user) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.text }]}>Sell an item</Text>
        </View>
        <View style={styles.pad}>
          <EmptyState
            icon={<Camera size={24} color={colors.primaryText} />}
            title="Sign in to start selling"
            description="List clothes, shoes, bags, and shades in under 2 minutes with guided photos and fair price suggestions."
            actionLabel="Log in or Sign up"
            onAction={() => navigation.navigate('Login')}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (publishedId) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
        <View style={styles.successWrap}>
          <View style={styles.successIcon}>
            <CheckCircle2 size={36} color={PASTEL_ACCENTS.onPastel} strokeWidth={2.2} />
          </View>
          <Text style={[styles.successTitle, { color: colors.text }]}>Listing is live</Text>
          <Text style={[styles.successDesc, { color: colors.secondary }]}>
            Your {brand} {name} is now visible to all shoppers on ReWear.
          </Text>
          <View style={styles.successBtns}>
            <Button
              title="View listing"
              onPress={() => {
                const id = publishedId;
                resetForm();
                navigation.navigate('ProductDetails', { productId: id });
              }}
            />
            <Button title="List another item" variant="secondary" onPress={resetForm} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const progress = step / 3;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>Sell an item</Text>
          <Text style={[styles.stepSub, { color: colors.secondary }]}>
            Step {step} of 3 · {step === 1 ? 'Guided photos' : step === 2 ? 'Item details' : 'Condition & price'}
          </Text>
        </View>
      </View>

      {/* Progress Bar */}
      <View style={[styles.progressTrack, { backgroundColor: colors.cardAlt }]}>
        <View
          style={[
            styles.progressFill,
            { width: `${progress * 100}%`, backgroundColor: PASTEL_ACCENTS.primary },
          ]}
        />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {step === 1 ? (
            <View style={styles.stepBody}>
              <Text style={[styles.sectionHead, { color: colors.text }]}>
                Add clear daylight photos
              </Text>
              <Text style={[styles.sectionHint, { color: colors.secondary }]}>
                Honest photos build buyer trust faster. Show the label and any small flaws up close.
              </Text>

              <View style={styles.photoGrid}>
                {PHOTO_SLOTS.map((slot) => {
                  const chosen = photos[slot.key];
                  return (
                    <Pressable
                      key={slot.key}
                      onPress={() => openPhotoChoice(slot.key)}
                      style={[
                        styles.photoSlot,
                        {
                          backgroundColor: colors.card,
                          borderColor: chosen ? PASTEL_ACCENTS.primary : colors.border,
                          borderStyle: chosen ? 'solid' : 'dashed',
                        },
                      ]}
                    >
                      {chosen ? (
                        <>
                          <Image source={{ uri: chosen.uri }} style={styles.slotImg} contentFit="cover" />
                          <View style={styles.slotLabelBadge}>
                            <Check size={12} color={PASTEL_ACCENTS.onPastel} strokeWidth={2.5} />
                            <Text style={styles.slotLabelText}>{slot.label}</Text>
                          </View>
                          <Pressable
                            onPress={() =>
                              setPhotos((prev) => {
                                const next = { ...prev };
                                delete next[slot.key];
                                return next;
                              })
                            }
                            style={styles.removeBtn}
                            hitSlop={6}
                          >
                            <Trash2 size={14} color={PASTEL_ACCENTS.onPastel} />
                          </Pressable>
                        </>
                      ) : (
                        <View style={styles.slotEmpty}>
                          <ImagePlus size={24} color={colors.primaryText} />
                          <Text style={[styles.slotTitle, { color: colors.text }]}>{slot.label}</Text>
                          <Text style={[styles.slotHint, { color: colors.secondary }]}>{slot.hint}</Text>
                        </View>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {step === 2 ? (
            <View style={styles.stepBody}>
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.text }]}>Item name *</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="e.g. Vintage Denim Trucker Jacket"
                  placeholderTextColor={colors.secondary}
                  style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]}
                />
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.text }]}>Brand *</Text>
                <TextInput
                  value={brand}
                  onChangeText={setBrand}
                  placeholder="e.g. Levi's, Zara, Nike"
                  placeholderTextColor={colors.secondary}
                  style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]}
                />
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.text }]}>Category</Text>
                <View style={styles.chipWrap}>
                  {SELL_CATEGORIES.map((c) => {
                    const active = category === c.id;
                    return (
                      <Pressable
                        key={c.id}
                        onPress={() => {
                          setCategory(c.id);
                          setSize(CATEGORY_SIZES[c.id][0]);
                        }}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? PASTEL_ACCENTS.primary : colors.card,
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
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.text }]}>Size</Text>
                <View style={styles.chipWrap}>
                  {CATEGORY_SIZES[category].map((sz) => {
                    const active = size === sz;
                    return (
                      <Pressable
                        key={sz}
                        onPress={() => setSize(sz)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? PASTEL_ACCENTS.lavender : colors.card,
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
              </View>

              <View style={styles.row2}>
                <View style={[styles.field, { flex: 1 }]}>
                  <Text style={[styles.label, { color: colors.text }]}>Colour</Text>
                  <TextInput
                    value={color}
                    onChangeText={setColor}
                    placeholder="Indigo blue"
                    placeholderTextColor={colors.secondary}
                    style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]}
                  />
                </View>
                <View style={[styles.field, { flex: 1 }]}>
                  <Text style={[styles.label, { color: colors.text }]}>Fabric</Text>
                  <TextInput
                    value={fabric}
                    onChangeText={setFabric}
                    placeholder="100% Cotton"
                    placeholderTextColor={colors.secondary}
                    style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]}
                  />
                </View>
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.text }]}>Measurements (optional)</Text>
                <TextInput
                  value={measurements}
                  onChangeText={setMeasurements}
                  placeholder="Chest 40&quot; · Length 24&quot;"
                  placeholderTextColor={colors.secondary}
                  style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]}
                />
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.text }]}>Description</Text>
                <TextInput
                  value={description}
                  onChangeText={setDescription}
                  placeholder="How does it fit? How often was it worn?"
                  placeholderTextColor={colors.secondary}
                  multiline
                  numberOfLines={3}
                  style={[styles.input, styles.textArea, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]}
                />
              </View>
            </View>
          ) : null}

          {step === 3 ? (
            <View style={styles.stepBody}>
              <Text style={[styles.sectionHead, { color: colors.text }]}>Select condition swing tag</Text>
              <ConditionTagSelector value={condition} onChange={setCondition} />

              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.label, { color: colors.text }]}>Honest flaw note (optional)</Text>
                <TextInput
                  value={flawArea}
                  onChangeText={setFlawArea}
                  placeholder="Area (e.g. Left cuff, right heel)"
                  placeholderTextColor={colors.secondary}
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text }]}
                />
                <TextInput
                  value={flawNote}
                  onChangeText={setFlawNote}
                  placeholder="Describe any tiny scuff, fade, or bobble"
                  placeholderTextColor={colors.secondary}
                  multiline
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text, minHeight: 68, textAlignVertical: 'top', paddingTop: 12 }]}
                />
              </View>

              {/* Price with suggested range */}
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.suggestBanner}>
                  <Sparkles size={16} color={PASTEL_ACCENTS.onPastel} />
                  <Text style={styles.suggestText}>
                    Suggested range for {condition} {category}: {formatINR(suggested.min)} – {formatINR(suggested.max)}
                  </Text>
                </View>

                <View style={styles.row2}>
                  <View style={[styles.field, { flex: 1 }]}>
                    <Text style={[styles.label, { color: colors.text }]}>Selling price (₹) *</Text>
                    <TextInput
                      value={priceText}
                      onChangeText={setPriceText}
                      keyboardType="number-pad"
                      placeholder={String(suggested.ideal)}
                      placeholderTextColor={colors.secondary}
                      style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text }]}
                    />
                  </View>
                  <View style={[styles.field, { flex: 1 }]}>
                    <Text style={[styles.label, { color: colors.text }]}>Original MRP (₹)</Text>
                    <TextInput
                      value={mrpText}
                      onChangeText={setMrpText}
                      keyboardType="number-pad"
                      placeholder="Optional"
                      placeholderTextColor={colors.secondary}
                      style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text }]}
                    />
                  </View>
                </View>
              </View>
            </View>
          ) : null}

          {error ? (
            <View style={styles.errBox}>
              <AlertCircle size={16} color={PASTEL_ACCENTS.onPastel} />
              <Text style={styles.errText}>{error}</Text>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={[styles.footer, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
        {step > 1 ? (
          <Button
            title="Back"
            variant="outline"
            onPress={() => {
              setError(null);
              setStep((step - 1) as 1 | 2);
            }}
            style={{ flex: 1 }}
          />
        ) : null}
        {step < 3 ? (
          <Button title="Continue" onPress={handleNext} style={{ flex: 2 }} />
        ) : (
          <Button
            title="Publish listing"
            variant="mint"
            loading={submitting}
            onPress={handlePublish}
            style={{ flex: 2 }}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  title: {
    fontFamily: FONTS.headingBold,
    fontSize: 22,
  },
  stepSub: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 13,
    marginTop: 2,
  },
  progressTrack: {
    height: 4,
    width: '100%',
  },
  progressFill: {
    height: '100%',
  },
  pad: { paddingHorizontal: 16, marginTop: 12 },
  scroll: {
    padding: 16,
    paddingBottom: 28,
    gap: 16,
  },
  stepBody: {
    gap: 14,
  },
  sectionHead: {
    fontFamily: FONTS.headingBold,
    fontSize: 18,
  },
  sectionHint: {
    fontFamily: FONTS.body,
    fontSize: 14,
    lineHeight: 20,
    marginTop: -6,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  photoSlot: {
    width: '48%',
    aspectRatio: 1,
    borderRadius: RADIUS.card,
    borderWidth: 1.5,
    overflow: 'hidden',
    position: 'relative',
  },
  slotImg: { width: '100%', height: '100%' },
  slotEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 12,
  },
  slotTitle: {
    fontFamily: FONTS.bodyBold,
    fontSize: 14,
  },
  slotHint: {
    fontFamily: FONTS.body,
    fontSize: 12,
    textAlign: 'center',
  },
  slotLabelBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: PASTEL_ACCENTS.mint,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  slotLabelText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
    color: PASTEL_ACCENTS.onPastel,
  },
  removeBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: PASTEL_ACCENTS.rose,
    alignItems: 'center',
    justifyContent: 'center',
  },
  field: { gap: 6 },
  label: { fontFamily: FONTS.bodySemiBold, fontSize: 13 },
  input: {
    minHeight: 46,
    borderRadius: RADIUS.input,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: FONTS.body,
    fontSize: 15,
  },
  textArea: {
    minHeight: 88,
    textAlignVertical: 'top',
    paddingTop: 12,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  row2: {
    flexDirection: 'row',
    gap: 12,
  },
  card: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  suggestBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: PASTEL_ACCENTS.primary,
    borderRadius: 10,
    padding: 10,
  },
  suggestText: {
    flex: 1,
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
    color: PASTEL_ACCENTS.onPastel,
  },
  errBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: PASTEL_ACCENTS.rose,
    borderRadius: RADIUS.input,
    padding: 12,
    alignItems: 'center',
  },
  errText: {
    flex: 1,
    fontFamily: FONTS.bodyMedium,
    fontSize: 13,
    color: PASTEL_ACCENTS.onPastel,
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  successWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 14,
  },
  successIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: PASTEL_ACCENTS.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: {
    fontFamily: FONTS.headingBold,
    fontSize: 26,
  },
  successDesc: {
    fontFamily: FONTS.body,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  successBtns: {
    width: '100%',
    gap: 10,
    marginTop: 8,
  },
});
