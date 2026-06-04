import React, { useEffect, useRef, useState } from 'react';
import { Dimensions, PanResponder, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';

const MIN_VAL = 5;
const MAX_VAL = 60;
const STEP = 5;

const SCREEN_W  = Dimensions.get('window').width;
const SVG_W     = Math.min(310, SCREEN_W - 52);
const SVG_H     = 164;
const R         = SVG_W * 0.43;
const CX        = SVG_W / 2;
const CY        = SVG_H + R * 0.06; // arc centre sits just below SVG bottom
const DRAG_SENSITIVITY = 1.35;

function valToRad(v: number): number {
  const pct = (v - MIN_VAL) / (MAX_VAL - MIN_VAL);
  return Math.PI * (1 - pct); // π = left end, 0 = right end
}

function pt(rad: number, r: number) {
  return { x: CX + r * Math.cos(rad), y: CY - r * Math.sin(rad) };
}

interface Props {
  value: number;
  onChange: (v: number) => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  onInputFocus?: () => void;
  onInputBlur?: () => void;
}

export function TimerGauge({
  value,
  onChange,
  onDragStart,
  onDragEnd,
  onInputFocus,
  onInputBlur,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [inputText, setInputText] = useState(String(value));
  const valueRef      = useRef(value);
  valueRef.current    = value;
  const onChangeRef   = useRef(onChange);
  onChangeRef.current = onChange;
  const onStartRef    = useRef(onDragStart);
  onStartRef.current  = onDragStart;
  const onEndRef      = useRef(onDragEnd);
  onEndRef.current    = onDragEnd;
  const onInputFocusRef = useRef(onInputFocus);
  onInputFocusRef.current = onInputFocus;
  const onInputBlurRef = useRef(onInputBlur);
  onInputBlurRef.current = onInputBlur;
  const dragStart     = useRef({ x: 0, val: value });
  const dragMovedRef  = useRef(false);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !editing,
      onStartShouldSetPanResponderCapture: () => !editing,
      onMoveShouldSetPanResponder:  () => !editing,
      onMoveShouldSetPanResponderCapture: () => !editing,
      onPanResponderGrant: (_, gs) => {
        dragStart.current = { x: gs.x0, val: valueRef.current };
        dragMovedRef.current = false;
        onStartRef.current?.();
      },
      onPanResponderMove: (_, gs) => {
        const dx    = gs.moveX - dragStart.current.x;
        if (Math.abs(gs.dx) > 4 || Math.abs(gs.dy) > 4) {
          dragMovedRef.current = true;
        }
        const pxPer = ((SVG_W * 0.82) / ((MAX_VAL - MIN_VAL) / STEP)) * DRAG_SENSITIVITY;
        const steps = Math.round(dx / pxPer);
        const raw   = dragStart.current.val + steps * STEP;
        const snap  = Math.max(MIN_VAL, Math.min(MAX_VAL, Math.round(raw / STEP) * STEP));
        if (snap !== valueRef.current) onChangeRef.current(snap);
      },
      onPanResponderRelease: () => {
        onEndRef.current?.();
        if (!dragMovedRef.current) beginEditing();
      },
      onPanResponderTerminate: () => { onEndRef.current?.(); },
    }),
  ).current;

  useEffect(() => {
    if (!editing) setInputText(String(value));
  }, [editing, value]);

  const parseAndClamp = (text: string) => {
    const parsed = parseInt(text, 10);
    if (!Number.isNaN(parsed)) {
      return Math.max(MIN_VAL, Math.min(MAX_VAL, parsed));
    }
    return null;
  };

  const handleInputChange = (text: string) => {
    setInputText(text);
    const next = parseAndClamp(text);
    if (next !== null && next !== valueRef.current) {
      onChangeRef.current(next);
    }
  };

  const commitInput = () => {
    const next = parseAndClamp(inputText);
    if (next !== null) onChangeRef.current(next);
    else setInputText(String(valueRef.current));
    setEditing(false);
    onInputBlurRef.current?.();
  };

  const beginEditing = () => {
    setInputText(String(valueRef.current));
    setEditing(true);
    onInputFocusRef.current?.();
  };

  // ── Arc track ──────────────────────────────────────────────────
  const arcL    = pt(Math.PI, R);
  const arcR    = pt(0, R);
  const arcPath = `M${arcL.x.toFixed(1)},${arcL.y.toFixed(1)} A${R},${R} 0 0 1 ${arcR.x.toFixed(1)},${arcR.y.toFixed(1)}`;

  // ── Tick marks: every 1 min (minor), 5 min (mid), 15 min (major) ──
  const ticks: React.ReactNode[] = [];
  for (let v = MIN_VAL; v <= MAX_VAL; v++) {
    const rad     = valToRad(v);
    const major15 = v % 15 === 0;
    const mid5    = v % 5  === 0;
    const len     = major15 ? 11 : mid5 ? 6 : 3;
    const inner   = pt(rad, R - len);
    const outer   = pt(rad, R + 1);
    ticks.push(
      <Line
        key={v}
        x1={inner.x.toFixed(1)} y1={inner.y.toFixed(1)}
        x2={outer.x.toFixed(1)} y2={outer.y.toFixed(1)}
        stroke={major15 ? '#999' : mid5 ? '#c0c0c0' : '#dedede'}
        strokeWidth={major15 ? 2 : mid5 ? 1.5 : 0.9}
      />,
    );
  }

  // ── Red pointer bar (radially oriented on the arc) ──────────────
  const pRad   = valToRad(value);
  const pOuter = pt(pRad, R + 14);
  const pInner = pt(pRad, R - 14);

  return (
    <View style={styles.container} {...(!editing ? pan.panHandlers : {})}>
      {/* Semicircular dial */}
      <View style={styles.gaugeSurface}>
        <Svg width={SVG_W} height={SVG_H}>
          <Path d={arcPath} fill="none" stroke="#e4e4e4" strokeWidth={1.5} />
          {ticks}
          <Line
            x1={pInner.x.toFixed(1)} y1={pInner.y.toFixed(1)}
            x2={pOuter.x.toFixed(1)} y2={pOuter.y.toFixed(1)}
            stroke="#E53E3E"
            strokeWidth={8}
            strokeLinecap="round"
          />
        </Svg>
      </View>

      {/* Number centred lower inside arc bowl */}
      <View style={styles.numOverlay} pointerEvents="box-none">
        {editing ? (
          <TextInput
            style={styles.numInput}
            value={inputText}
            onChangeText={handleInputChange}
            keyboardType="number-pad"
            autoFocus
            selectTextOnFocus
            maxLength={3}
            onBlur={commitInput}
            onSubmitEditing={commitInput}
          />
        ) : (
          <Pressable onPress={beginEditing} hitSlop={8}>
            <Text style={styles.num}>{value}</Text>
          </Pressable>
        )}
        <Text style={styles.unit}>MIN</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'transparent',
    alignItems: 'center',
    width: '100%',
  },
  gaugeSurface: {
    alignItems: 'center',
    width: '100%',
  },
  numOverlay: {
    position: 'absolute',
    top: SVG_H * 0.55,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  num: {
    fontSize: 54,
    fontWeight: '800',
    color: '#111111',
    lineHeight: 58,
    letterSpacing: -2,
  },
  numInput: {
    fontSize: 54,
    fontWeight: '800',
    color: '#111111',
    lineHeight: 58,
    letterSpacing: -2,
    minWidth: 96,
    textAlign: 'center',
    padding: 0,
    borderBottomWidth: 2,
    borderBottomColor: '#111111',
  },
  unit: {
    fontSize: 11,
    fontWeight: '600',
    color: '#aaaaaa',
    letterSpacing: 3,
    marginTop: 1,
  },
});
