import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import type { Color } from '../game/types';

type Props = {
  kind: string;
  color: Color;
  selected?: boolean;
  moved?: boolean;
  reduceMotion?: boolean;
};

const PIECES: Record<string, string> = {
  k: '♚',
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
};

export function OrbitPiece({ kind, color, selected = false, moved = false, reduceMotion = false }: Props) {
  const [scale] = useState(() => new Animated.Value(1));
  const ink = color === 'white' ? '#F5D99B' : '#BDB1FF';
  const glow = color === 'white' ? '#A47B3D' : '#7869BE';
  const dark = color === 'white' ? '#594326' : '#3E365F';

  useEffect(() => {
    if (reduceMotion) {
      scale.setValue(1);
      return;
    }

    if (selected) {
      Animated.spring(scale, { toValue: 1.12, speed: 20, bounciness: 7, useNativeDriver: true }).start();
    } else if (moved) {
      scale.setValue(0.78);
      Animated.spring(scale, { toValue: 1, speed: 15, bounciness: 9, useNativeDriver: true }).start();
    } else {
      Animated.spring(scale, { toValue: 1, speed: 20, bounciness: 4, useNativeDriver: true }).start();
    }
  }, [moved, reduceMotion, scale, selected]);

  return (
    <Animated.View
      accessible={false}
      style={[
        styles.wrap,
        {
          backgroundColor: color === 'white' ? 'rgba(255, 231, 180, 0.14)' : 'rgba(189, 177, 255, 0.14)',
          borderColor: glow,
          transform: [{ scale }],
        },
      ]}
    >
      <View pointerEvents="none" style={[styles.base, { borderColor: dark, backgroundColor: ink }]} />
      <Text
        accessible={false}
        importantForAccessibility="no"
        style={[styles.glyph, { color: ink, textShadowColor: dark }]}
      >
        {PIECES[kind] ?? PIECES.p}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '88%',
    height: '88%',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderRadius: 60,
  },
  base: {
    position: 'absolute',
    bottom: 4,
    width: '48%',
    height: 4,
    borderWidth: 1,
    borderRadius: 5,
    opacity: 0.7,
  },
  glyph: {
    fontSize: 39,
    lineHeight: 46,
    textAlign: 'center',
    includeFontPadding: false,
    fontWeight: '700',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});
