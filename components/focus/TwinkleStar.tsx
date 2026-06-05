import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

interface TwinkleProps {
  seed: number;
  minOpacity: number;
  maxOpacity: number;
  delayMs: number;
  durationMs: number;
  active?: boolean;
  children: React.ReactNode;
}

/** Occasional soft twinkle — long idle gaps, short brighten pulses. */
export function TwinkleWrap({
  seed,
  minOpacity,
  maxOpacity,
  delayMs,
  durationMs,
  active = true,
  children,
}: TwinkleProps) {
  const opacity = useRef(new Animated.Value(minOpacity)).current;

  useEffect(() => {
    if (!active) {
      opacity.setValue(minOpacity);
      return;
    }

    const hold = 2200 + (seed % 3200);
    const rise = Math.max(280, durationMs * 0.35);
    const fall = rise * 1.15;

    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delayMs % 4000),
        Animated.timing(opacity, {
          toValue: maxOpacity,
          duration: rise,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: minOpacity,
          duration: fall,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.delay(hold),
      ]),
    );

    loop.start();
    return () => loop.stop();
  }, [active, delayMs, durationMs, maxOpacity, minOpacity, opacity, seed]);

  return <Animated.View style={{ opacity }}>{children}</Animated.View>;
}

export function SparkleGlyph({
  size,
  color,
}: {
  size: number;
  color: string;
}) {
  const arm = Math.max(size * 1.6, 4);
  const core = Math.max(size * 0.45, 1.5);
  const thick = Math.max(size * 0.14, 1);

  return (
    <View style={[styles.sparkleBox, { width: arm, height: arm }]}>
      <View
        style={[
          styles.sparkleArm,
          {
            width: arm,
            height: thick,
            backgroundColor: color,
            borderRadius: thick,
          },
        ]}
      />
      <View
        style={[
          styles.sparkleArm,
          {
            width: thick,
            height: arm,
            backgroundColor: color,
            borderRadius: thick,
          },
        ]}
      />
      <View
        style={{
          width: core,
          height: core,
          borderRadius: core,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  sparkleBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  sparkleArm: {
    position: 'absolute',
  },
});
