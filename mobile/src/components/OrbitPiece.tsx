import { useEffect, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import type { Color } from '../game/types';

type Props = {
  kind: string;
  color: Color;
  selected?: boolean;
  moved?: boolean;
  reduceMotion?: boolean;
};

export function OrbitPiece({ kind, color, selected = false, moved = false, reduceMotion = false }: Props) {
  const [scale] = useState(() => new Animated.Value(1));
  const ink = color === 'white' ? '#F3D9A7' : '#A69AF1';
  const glow = color === 'white' ? '#FFF1D2' : '#D8D1FF';
  const dark = color === 'white' ? '#86653F' : '#494274';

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

  const piece = (() => {
    switch (kind) {
      case 'k':
        return (
          <>
            <Path d="M24 13v9M20 17h8" stroke={glow} strokeWidth="2.4" strokeLinecap="round" />
            <Path d="M15 27c0-5 4-8 9-8s9 3 9 8l-3 5H18z" fill={ink} stroke={dark} strokeWidth="1.5" />
            <Path d="M18 33h12l3 13H15z" fill={ink} stroke={dark} strokeWidth="1.5" />
            <Path d="M14 47h20l3 4H11z" fill={glow} stroke={dark} strokeWidth="1.5" />
          </>
        );
      case 'q':
        return (
          <>
            <Path d="m13 29 3-10 8 7 8-7 3 10-3 17H16z" fill={ink} stroke={dark} strokeWidth="1.6" />
            <Circle cx="13" cy="17" r="2.5" fill={glow} />
            <Circle cx="24" cy="13" r="2.5" fill={glow} />
            <Circle cx="35" cy="17" r="2.5" fill={glow} />
            <Path d="M17 33h14M16 46h16l4 4H12z" fill={glow} stroke={dark} strokeWidth="1.4" />
          </>
        );
      case 'r':
        return (
          <>
            <Path d="M14 17h6v6h8v-6h6v12H14z" fill={glow} stroke={dark} strokeWidth="1.5" />
            <Path d="M17 29h14l-2 17H19z" fill={ink} stroke={dark} strokeWidth="1.5" />
            <Path d="M16 34h16M15 46h18l4 4H11z" fill={glow} stroke={dark} strokeWidth="1.4" />
          </>
        );
      case 'b':
        return (
          <>
            <Path d="M24 14c-6 7-8 12-5 17 2 3 8 5 10 0 3-5 1-10-5-17z" fill={ink} stroke={dark} strokeWidth="1.5" />
            <Path d="m21 19 6 8" stroke={glow} strokeWidth="2" strokeLinecap="round" />
            <Path d="M18 32h12l3 14H15zM16 46h16l4 4H12z" fill={glow} stroke={dark} strokeWidth="1.5" />
          </>
        );
      case 'n':
        return (
          <>
            <Path d="M15 45c1-8 0-13 3-19l-3-5 8-6 3 5c8 2 12 9 12 17v8z" fill={ink} stroke={dark} strokeWidth="1.6" />
            <Path d="m23 17 7 2-4 3z" fill={glow} stroke={dark} strokeWidth="1.2" />
            <Circle cx="31" cy="28" r="1.6" fill={dark} />
            <Path d="m19 37 8-4 9 4" fill="none" stroke={glow} strokeWidth="1.7" strokeLinecap="round" />
            <Path d="M15 46h22l3 4H12z" fill={glow} stroke={dark} strokeWidth="1.4" />
          </>
        );
      default:
        return (
          <>
            <Circle cx="24" cy="18" r="6" fill={ink} stroke={dark} strokeWidth="1.5" />
            <Path d="M19 26c-4 5-4 13-5 19h20c-1-6-1-14-5-19z" fill={ink} stroke={dark} strokeWidth="1.5" />
            <Path d="M16 35h16M14 46h20l3 4H11z" fill={glow} stroke={dark} strokeWidth="1.4" />
          </>
        );
    }
  })();

  return (
    <Animated.View style={[styles.wrap, { transform: [{ scale }] }]}>
      <Svg viewBox="0 0 48 56" width="100%" height="100%" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Ellipse cx="24" cy="52.5" rx="14" ry="2.2" fill="#080912" opacity="0.35" />
        <Circle cx="24" cy="30" r="22" fill={ink} opacity="0.09" />
        <Circle cx="24" cy="30" r="20" fill="none" stroke={glow} strokeWidth="0.7" opacity="0.28" />
        {piece}
        <Path d="M18 48h12" stroke={glow} strokeWidth="1" opacity="0.8" />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
