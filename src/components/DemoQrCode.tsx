import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import qrcode from 'qrcode-generator';
import { PASTEL_ACCENTS } from '../constants/theme';

interface DemoQrCodeProps {
  value: string;
  size?: number;
}

/**
 * Pure-JS SVG QR code generator compatible with Expo Go, Android APK, iOS, and Web.
 * Always renders on a high-contrast white quiet-zone so it looks crisp in both
 * light and dark themes.
 */
export function DemoQrCode({ value, size = 184 }: DemoQrCodeProps) {
  // Defensive guard: never allow real UPI payment scheme links in the demo QR code
  const safeDemoText = useMemo(() => {
    const cleaned = value.trim();
    if (/^upi:\/\//i.test(cleaned)) {
      return 'REWEAR DEMO PAYMENT ONLY - NO REAL MONEY';
    }
    return cleaned;
  }, [value]);

  const { pathData, moduleCount } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(safeDemoText);
    qr.make();
    const count = qr.getModuleCount();
    const parts: string[] = [];
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (qr.isDark(row, col)) {
          parts.push(`M${col},${row}h1v1h-1z`);
        }
      }
    }
    return { pathData: parts.join(''), moduleCount: count };
  }, [safeDemoText]);

  const quietModules = 2;
  const totalView = moduleCount + quietModules * 2;

  return (
    <View
      style={[
        styles.frame,
        {
          width: size + 24,
          height: size + 24,
        },
      ]}
      accessibilityLabel={`Demo QR code containing text: ${safeDemoText}`}
    >
      <Svg
        width={size}
        height={size}
        viewBox={`${-quietModules} ${-quietModules} ${totalView} ${totalView}`}
      >
        <Rect
          x={-quietModules}
          y={-quietModules}
          width={totalView}
          height={totalView}
          fill="#FFFFFF"
        />
        <Path d={pathData} fill={PASTEL_ACCENTS.onPastel} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#DCE6F5',
  },
});
