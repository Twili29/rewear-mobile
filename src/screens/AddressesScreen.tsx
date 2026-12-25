import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ArrowLeft, MapPin, Plus, Trash2, X } from 'lucide-react-native';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { FONTS, PASTEL_ACCENTS, RADIUS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { supabase } from '../lib/supabase';
import { Address, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Addresses'>;

export function AddressesScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { user, profile } = useAuth();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [label, setLabel] = useState('Home');
  const [recipientName, setRecipientName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [stateName, setStateName] = useState('Karnataka');
  const [pincode, setPincode] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from('addresses')
      .select('*')
      .eq('user_id', user.id)
      .order('is_default', { ascending: false });
    setAddresses((data || []) as Address[]);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async () => {
    if (!user) return;
    if (!recipientName.trim() || !phone.trim() || !line1.trim() || !city.trim() || pincode.trim().length < 6) {
      Alert.alert('Missing fields', 'Please fill recipient name, phone, address line 1, city, and 6-digit pincode.');
      return;
    }
    setSaving(true);
    const isFirst = addresses.length === 0;
    const { error } = await supabase.from('addresses').insert({
      user_id: user.id,
      label: label.trim() || 'Home',
      recipient_name: recipientName.trim(),
      phone: phone.trim(),
      line1: line1.trim(),
      line2: line2.trim(),
      city: city.trim(),
      state: stateName.trim() || 'Karnataka',
      pincode: pincode.trim(),
      is_default: isFirst,
    });
    setSaving(false);
    if (error) {
      Alert.alert('Error', error.message);
      return;
    }
    setModalOpen(false);
    setLine1('');
    setLine2('');
    setPincode('');
    load();
  };

  const handleDelete = (id: string) => {
    Alert.alert('Delete address', 'Remove this saved address?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('addresses').delete().eq('id', id);
          load();
        },
      },
    ]);
  };

  const setDefault = async (id: string) => {
    if (!user) return;
    await supabase.from('addresses').update({ is_default: false }).eq('user_id', user.id);
    await supabase.from('addresses').update({ is_default: true }).eq('id', id);
    load();
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'bottom']}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10}>
          <ArrowLeft size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.title, { color: colors.text }]}>Saved addresses</Text>
        <Pressable
          onPress={() => setModalOpen(true)}
          style={[styles.addBtn, { backgroundColor: PASTEL_ACCENTS.primary }]}
          accessibilityLabel="Add new address"
        >
          <Plus size={18} color={PASTEL_ACCENTS.onPastel} />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primaryText} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          {addresses.length === 0 ? (
            <EmptyState
              icon={<MapPin size={24} color={colors.primaryText} />}
              title="No saved addresses"
              description="Add your hostel or home delivery address for faster checkout."
              actionLabel="Add address"
              onAction={() => setModalOpen(true)}
            />
          ) : (
            addresses.map((addr) => (
              <View
                key={addr.id}
                style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <View style={styles.topLine}>
                  <View style={[styles.pill, { backgroundColor: addr.is_default ? PASTEL_ACCENTS.mint : colors.primarySoft }]}>
                    <Text style={{ fontFamily: FONTS.bodyBold, fontSize: 12, color: addr.is_default ? PASTEL_ACCENTS.onPastel : colors.text }}>
                      {addr.label}{addr.is_default ? ' · Default' : ''}
                    </Text>
                  </View>
                  <Pressable onPress={() => handleDelete(addr.id)} hitSlop={8} accessibilityLabel="Delete address">
                    <Trash2 size={17} color={colors.secondary} />
                  </Pressable>
                </View>
                <Text style={[styles.name, { color: colors.text }]}>{addr.recipient_name}</Text>
                <Text style={[styles.line, { color: colors.secondary }]}>
                  {addr.line1}
                  {addr.line2 ? `, ${addr.line2}` : ''}
                </Text>
                <Text style={[styles.line, { color: colors.secondary }]}>
                  {addr.city}, {addr.state} – {addr.pincode}
                </Text>
                <Text style={[styles.line, { color: colors.secondary }]}>{addr.phone}</Text>
                {!addr.is_default ? (
                  <Button
                    title="Set as default"
                    variant="outline"
                    compact
                    onPress={() => setDefault(addr.id)}
                    style={{ alignSelf: 'flex-start', marginTop: 4 }}
                  />
                ) : null}
              </View>
            ))
          )}
        </ScrollView>
      )}

      <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <KeyboardAvoidingView
          style={[styles.backdrop, { backgroundColor: colors.overlay }]}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.sheetHead}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>New address</Text>
              <Pressable onPress={() => setModalOpen(false)} hitSlop={10}>
                <X size={22} color={colors.text} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
              <View style={styles.chipRow}>
                {['Home', 'Hostel', 'Work'].map((l) => (
                  <Pressable
                    key={l}
                    onPress={() => setLabel(l)}
                    style={[
                      styles.labelChip,
                      {
                        backgroundColor: label === l ? PASTEL_ACCENTS.primary : colors.cardAlt,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text style={{ fontFamily: FONTS.bodySemiBold, fontSize: 13, color: label === l ? PASTEL_ACCENTS.onPastel : colors.text }}>
                      {l}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <TextInput value={recipientName} onChangeText={setRecipientName} placeholder="Full name" placeholderTextColor={colors.secondary} style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text }]} />
              <TextInput value={phone} onChangeText={setPhone} placeholder="Phone number" keyboardType="phone-pad" placeholderTextColor={colors.secondary} style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text }]} />
              <TextInput value={line1} onChangeText={setLine1} placeholder="House / Hostel / Street" placeholderTextColor={colors.secondary} style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text }]} />
              <TextInput value={line2} onChangeText={setLine2} placeholder="Area / Landmark (optional)" placeholderTextColor={colors.secondary} style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text }]} />
              <View style={styles.row2}>
                <TextInput value={city} onChangeText={setCity} placeholder="City" placeholderTextColor={colors.secondary} style={[styles.input, { flex: 1, backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text }]} />
                <TextInput value={pincode} onChangeText={setPincode} placeholder="Pincode" keyboardType="number-pad" maxLength={6} placeholderTextColor={colors.secondary} style={[styles.input, { flex: 1, backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text }]} />
              </View>
              <TextInput value={stateName} onChangeText={setStateName} placeholder="State" placeholderTextColor={colors.secondary} style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text }]} />
              <Button title="Save address" loading={saving} onPress={handleSave} />
            </ScrollView>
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
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  title: { flex: 1, fontFamily: FONTS.headingBold, fontSize: 20 },
  addBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 16, gap: 12 },
  card: { borderRadius: RADIUS.card, borderWidth: 1, padding: 14, gap: 4 },
  topLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  pill: { borderRadius: RADIUS.pill, paddingHorizontal: 10, paddingVertical: 3 },
  name: { fontFamily: FONTS.bodyBold, fontSize: 15 },
  line: { fontFamily: FONTS.body, fontSize: 13, lineHeight: 19 },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, padding: 20, maxHeight: '86%', gap: 12 },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sheetTitle: { fontFamily: FONTS.headingBold, fontSize: 20 },
  form: { gap: 10, paddingBottom: 20 },
  chipRow: { flexDirection: 'row', gap: 8 },
  labelChip: { borderRadius: RADIUS.pill, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 7 },
  input: { minHeight: 46, borderRadius: RADIUS.input, borderWidth: 1, paddingHorizontal: 14, fontFamily: FONTS.body, fontSize: 15 },
  row2: { flexDirection: 'row', gap: 10 },
});
