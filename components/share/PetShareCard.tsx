/**
 * PetShareCard — shareable pet dashboard card
 * Shows: pet image, name, level, XP bar, type/role, details, quote
 */
import React from 'react';
import {
  Dimensions,
  Image,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { Pet } from '@/constants/pets';
import type { FocoPet } from '@/types';

const { width: SCREEN_W } = Dimensions.get('window');
const DEFAULT_W = SCREEN_W - 64;
const MONO = Platform.OS === 'ios' ? 'Courier New' : 'monospace';

const LEVEL_LABELS: Record<number, string> = {
  1: 'SEEDLING', 2: 'GROWING', 3: 'BLOOMING', 4: 'THRIVING', 5: 'EVOLVED',
};

function hexToRgb(hex: string): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `${r},${g},${b}`;
}

export interface PetShareCardProps {
  petDef: Pet;
  dbPet: FocoPet;
  cardWidth?: number;
}

export function PetShareCard({ petDef, dbPet, cardWidth = DEFAULT_W }: PetShareCardProps) {
  const level = Math.min(Math.max(dbPet.level, 1), 5);
  const xpProgress = dbPet.xp_next_level > 0
    ? Math.min(dbPet.xp / dbPet.xp_next_level, 1)
    : 1;
  const xpPercent = Math.round(xpProgress * 100);
  const accent = petDef.accent ?? '#FACC15';
  const safeAccent = accent;
  const bgRgb = hexToRgb(safeAccent);
  const bgColor = `rgba(${bgRgb},0.08)`;
  const isEvolved = level >= 5;
  const petImage = isEvolved && petDef.upgradeImage ? petDef.upgradeImage : petDef.image;

  return (
    <View style={[styles.card, { width: cardWidth, backgroundColor: bgColor, borderColor: `rgba(${bgRgb},0.18)` }]}>

      {/* ── Header bar ── */}
      <View style={[styles.header, { backgroundColor: accent }]}>
        <Text style={styles.headerLeft}>FOCO PET FILE</Text>
        <Text style={styles.headerRight}>Lv.{level} · {LEVEL_LABELS[level] ?? 'GROWING'}</Text>
      </View>

      {/* ── Pet image ── */}
      <View style={styles.imageWrap}>
        {petImage ? (
          <Image source={petImage} style={styles.petImage} resizeMode="contain" />
        ) : null}
      </View>

      {/* ── Name + trait ── */}
      <Text style={[styles.petName, { color: accent }]}>{petDef.name.toUpperCase()}</Text>
      <Text style={styles.petTrait}>{petDef.trait}</Text>

      {/* ── Type + role chips ── */}
      <View style={styles.chipRow}>
        {petDef.type ? (
          <View style={[styles.chip, { backgroundColor: `rgba(${bgRgb},0.20)` }]}>
            <Text style={[styles.chipText, { color: accent }]}>{petDef.type}</Text>
          </View>
        ) : null}
        {petDef.role ? (
          <View style={[styles.chip, { backgroundColor: `rgba(${bgRgb},0.20)` }]}>
            <Text style={[styles.chipText, { color: accent }]}>{petDef.role}</Text>
          </View>
        ) : null}
      </View>

      {/* ── XP bar ── */}
      <View style={styles.xpSection}>
        <View style={styles.xpLabelRow}>
          <Text style={styles.xpLabel}>EXPERIENCE</Text>
          <Text style={styles.xpNums}>
            {isEvolved ? 'MAX LEVEL' : `${dbPet.xp} / ${dbPet.xp_next_level} XP`}
          </Text>
        </View>
        <View style={styles.xpMetaRow}>
          <Text style={styles.xpMetaLabel}>Lv.{level}</Text>
          <Text style={styles.xpMetaValue}>{isEvolved ? '100%' : `${xpPercent}%`}</Text>
        </View>
        <View style={styles.xpTrack}>
          <View 
            style={[
              styles.xpFill, 
              { width: `${isEvolved ? 100 : xpPercent}%` as any, backgroundColor: safeAccent }
            ]} 
          />
        </View>
      </View>

      {/* ── Divider ── */}
      <View style={styles.divider} />

      {/* ── Details ── */}
      {petDef.details?.map((d) => (
        <View key={d.label} style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: accent }]}>{d.label.toUpperCase()}</Text>
          <Text style={styles.detailText}>{d.text}</Text>
        </View>
      ))}

      {/* ── Quote ── */}
      {petDef.quote ? (
        <View style={[styles.quoteBox, { borderLeftColor: accent }]}>
          <Text style={styles.quoteText}>{petDef.quote}</Text>
        </View>
      ) : null}

      {/* ── Footer ── */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>foco.app</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 6,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  headerLeft: {
    fontFamily: MONO,
    fontSize: 11,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: 1.5,
  },
  headerRight: {
    fontFamily: MONO,
    fontSize: 11,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: 1,
  },
  imageWrap: {
    alignItems: 'center',
    paddingVertical: 24,
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
  petImage: { width: 160, height: 160 },
  petName: {
    fontFamily: MONO,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 3,
    textAlign: 'center',
    marginTop: 16,
  },
  petTrait: {
    fontFamily: MONO,
    fontSize: 12,
    color: '#888',
    textAlign: 'center',
    letterSpacing: 1,
    marginTop: 4,
  },
  chipRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
    paddingHorizontal: 24,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  chipText: { fontFamily: MONO, fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },

  xpSection: { paddingHorizontal: 24, marginTop: 18 },
  xpLabelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  xpLabel: { fontFamily: MONO, fontSize: 9, color: '#999', letterSpacing: 1.2 },
  xpNums: { fontFamily: MONO, fontSize: 9, color: '#999', letterSpacing: 0.5 },
  xpMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  xpMetaLabel: {
    fontFamily: MONO,
    fontSize: 12,
    fontWeight: '700',
    color: '#2d2d2d',
  },
  xpMetaValue: {
    fontFamily: MONO,
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
  },
  xpTrack: {
    height: 10,
    borderRadius: 9999,
    backgroundColor: 'rgba(0,0,0,0.08)',
    overflow: 'hidden',
    marginTop: 8,
  },
  xpFill: { height: '100%', borderRadius: 999 },

  divider: {
    height: 1,
    backgroundColor: 'rgba(0,0,0,0.06)',
    marginHorizontal: 24,
    marginTop: 20,
    marginBottom: 16,
    borderStyle: 'dashed',
  },

  detailRow: { paddingHorizontal: 24, marginBottom: 14 },
  detailLabel: {
    fontFamily: MONO,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  detailText: { fontSize: 13, color: '#555', lineHeight: 20 },

  quoteBox: {
    marginHorizontal: 24,
    marginTop: 8,
    marginBottom: 8,
    paddingLeft: 12,
    borderLeftWidth: 3,
  },
  quoteText: { fontSize: 13, color: '#666', lineHeight: 22, fontStyle: 'italic' },

  footer: {
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
    marginTop: 12,
    alignItems: 'flex-end',
  },
  footerText: { fontFamily: MONO, fontSize: 10, color: '#C0C0C0', letterSpacing: 1 },
});
