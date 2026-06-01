import React, { useMemo } from 'react';
import { Dimensions, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

const { width: W, height: H } = Dimensions.get('screen');
const SPACING = 22;
const R = 1.4;
const COLOR = 'rgba(26,22,34,0.13)';

export function DotBackground() {
  const dots = useMemo(() => {
    const cols = Math.ceil(W / SPACING) + 1;
    const rows = Math.ceil(H / SPACING) + 1;
    const result: React.ReactElement[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        result.push(
          <Circle key={`${r}-${c}`} cx={c * SPACING} cy={r * SPACING} r={R} fill={COLOR} />,
        );
      }
    }
    return result;
  }, []);

  return (
    <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
      <Svg width={W} height={H} style={StyleSheet.absoluteFillObject}>
        {dots}
      </Svg>
    </View>
  );
}
