import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { CheckCircle2, Info, Sparkles, Tag } from 'lucide-react-native';
import { CONDITION_META } from '../constants/catalog';
import { FONTS, PASTEL_ACCENTS, RADIUS } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { resolveImageSource } from '../lib/imageMap';
import { ConditionGrade, ProductFlaw } from '../types';

function ConditionIcon({ grade, size = 14 }: { grade: ConditionGrade; size?: number }) {
  const icon = CONDITION_META[grade].icon;
  const color = PASTEL_ACCENTS.onPastel;
  if (icon === 'sparkles') return <Sparkles size={size} color={color} strokeWidth={2.2} />;
  if (icon === 'check') return <CheckCircle2 size={size} color={color} strokeWidth={2.2} />;
  return <Info size={size} color={color} strokeWidth={2.2} />;
}

/** Small swing-tag badge for product cards */
export function ConditionTagSmall({ grade }: { grade: ConditionGrade }) {
  const meta = CONDITION_META[grade];
  return (
    <View
      accessibilityLabel={`Condition: ${meta.label}`}
      style={[
        styles.smallTag,
        { backgroundColor: meta.bg, borderColor: meta.border },
      ]}
    >
      <View style={styles.smallEyelet} />
      <ConditionIcon grade={grade} size={12} />
      <Text style={styles.smallLabel}>{meta.label}</Text>
    </View>
  );
}

/** Full signature swing-tag block for Product Details */
export function ConditionTagFull({
  grade,
  meaning,
  flaws,
  onPressPhoto,
}: {
  grade: ConditionGrade;
  meaning?: string;
  flaws: ProductFlaw[];
  onPressPhoto?: (uri: string) => void;
}) {
  const { colors } = useTheme();
  const meta = CONDITION_META[grade];

  return (
    <View
      style={[
        styles.fullCard,
        { backgroundColor: meta.bg, borderColor: meta.border },
      ]}
    >
      {/* Top swing-tag punch hole + string accent */}
      <View style={styles.fullTopRow}>
        <View style={styles.eyeletWrap}>
          <View style={[styles.fullEyelet, { backgroundColor: colors.card }]} />
          <View style={styles.tagLabelRow}>
            <Tag size={13} color={PASTEL_ACCENTS.onPastel} strokeWidth={2.2} />
            <Text style={styles.swingCaption}>CONDITION SWING TAG</Text>
          </View>
        </View>
        <View style={styles.gradeBadge}>
          <ConditionIcon grade={grade} size={15} />
          <Text style={styles.gradeBadgeText}>{meta.label}</Text>
        </View>
      </View>

      <Text style={styles.fullMeaning}>{meaning || meta.fullMeaning}</Text>
      <Text style={styles.fullHint}>{meta.examples}</Text>

      {/* Flaws breakdown & close-up photos */}
      <View style={styles.flawsBox}>
        <Text style={styles.flawsTitle}>
          {flaws.length === 0 || (flaws.length === 1 && flaws[0].severity === 'None')
            ? 'Inspection notes'
            : 'Honest flaw disclosure'}
        </Text>
        {flaws.length === 0 ? (
          <Text style={styles.flawNote}>No flaws reported by seller.</Text>
        ) : (
          flaws.map((flaw, idx) => (
            <View key={`${flaw.area}-${idx}`} style={styles.flawRow}>
              <View style={styles.flawTextCol}>
                <View style={styles.flawHeader}>
                  <Text style={styles.flawArea}>{flaw.area}</Text>
                  <View style={styles.severityPill}>
                    <Text style={styles.severityText}>{flaw.severity}</Text>
                  </View>
                </View>
                <Text style={styles.flawNote}>{flaw.note}</Text>
              </View>
              {flaw.photo ? (
                <Pressable
                  onPress={() => onPressPhoto?.(flaw.photo!)}
                  accessibilityLabel={`View close-up photo of ${flaw.area}`}
                >
                  <Image
                    source={resolveImageSource(flaw.photo)}
                    style={styles.flawPhoto}
                    contentFit="cover"
                  />
                </Pressable>
              ) : null}
            </View>
          ))
        )}
      </View>
    </View>
  );
}

/** Selectable swing-tag option for the Sell flow */
export function ConditionTagSelector({
  value,
  onChange,
}: {
  value: ConditionGrade;
  onChange: (next: ConditionGrade) => void;
}) {
  const grades: ConditionGrade[] = ['Like New', 'Good', 'Used'];
  return (
    <View style={styles.selectorList}>
      {grades.map((grade) => {
        const meta = CONDITION_META[grade];
        const selected = value === grade;
        return (
          <Pressable
            key={grade}
            onPress={() => onChange(grade)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={[
              styles.selectorCard,
              {
                backgroundColor: meta.bg,
                borderColor: selected ? PASTEL_ACCENTS.onPastel : meta.border,
                borderWidth: selected ? 2.5 : 1,
              },
            ]}
          >
            <View style={styles.selectorHeader}>
              <View style={styles.selectorTitleRow}>
                <View style={styles.smallEyelet} />
                <ConditionIcon grade={grade} size={16} />
                <Text style={styles.selectorTitle}>{meta.label}</Text>
              </View>
              <View
                style={[
                  styles.radioOuter,
                  { borderColor: PASTEL_ACCENTS.onPastel },
                ]}
              >
                {selected ? <View style={styles.radioInner} /> : null}
              </View>
            </View>
            <Text style={styles.selectorMeaning}>{meta.shortMeaning}</Text>
            <Text style={styles.selectorExample}>{meta.examples}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ConditionLegendRow() {
  const grades: ConditionGrade[] = ['Like New', 'Good', 'Used'];
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.legendRow}
    >
      {grades.map((g) => (
        <ConditionTagSmall key={g} grade={g} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  smallTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  smallEyelet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.25,
    borderColor: PASTEL_ACCENTS.onPastel,
  },
  smallLabel: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
    color: PASTEL_ACCENTS.onPastel,
  },
  fullCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1.5,
    padding: 16,
    gap: 10,
  },
  fullTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  eyeletWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fullEyelet: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: PASTEL_ACCENTS.onPastel,
  },
  tagLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  swingCaption: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
    letterSpacing: 0.4,
    color: PASTEL_ACCENTS.onPastel,
  },
  gradeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.68)',
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: PASTEL_ACCENTS.onPastel,
  },
  gradeBadgeText: {
    fontFamily: FONTS.headingBold,
    fontSize: 13,
    color: PASTEL_ACCENTS.onPastel,
  },
  fullMeaning: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 14,
    lineHeight: 20,
    color: PASTEL_ACCENTS.onPastel,
  },
  fullHint: {
    fontFamily: FONTS.body,
    fontSize: 12,
    color: 'rgba(31, 42, 68, 0.85)',
  },
  flawsBox: {
    marginTop: 4,
    backgroundColor: 'rgba(255,255,255,0.58)',
    borderRadius: RADIUS.input,
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(31, 42, 68, 0.14)',
  },
  flawsTitle: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
    color: PASTEL_ACCENTS.onPastel,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  flawRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  flawTextCol: {
    flex: 1,
    gap: 3,
  },
  flawHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  flawArea: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13,
    color: PASTEL_ACCENTS.onPastel,
  },
  severityPill: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.pill,
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderWidth: 1,
    borderColor: 'rgba(31, 42, 68, 0.2)',
  },
  severityText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 12,
    color: PASTEL_ACCENTS.onPastel,
  },
  flawNote: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 18,
    color: PASTEL_ACCENTS.onPastel,
  },
  flawPhoto: {
    width: 60,
    height: 60,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(31, 42, 68, 0.2)',
  },
  selectorList: {
    gap: 12,
  },
  selectorCard: {
    borderRadius: RADIUS.card,
    padding: 14,
    gap: 4,
  },
  selectorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectorTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  selectorTitle: {
    fontFamily: FONTS.headingBold,
    fontSize: 16,
    color: PASTEL_ACCENTS.onPastel,
  },
  selectorMeaning: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 13,
    color: PASTEL_ACCENTS.onPastel,
  },
  selectorExample: {
    fontFamily: FONTS.body,
    fontSize: 12,
    color: 'rgba(31, 42, 68, 0.82)',
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: PASTEL_ACCENTS.onPastel,
  },
  legendRow: {
    gap: 8,
    paddingVertical: 2,
  },
});
