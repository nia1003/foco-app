import React, { useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Dimensions,
  ScrollView,
  Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { captureRef } from 'react-native-view-shot';
import { PetRenderer } from '@/components/pets/PetRenderer';
import * as Sharing from 'expo-sharing';
import { PETS } from '@/constants/pets';
import { usePetStore } from '@/stores/petStore';
import { useAppTheme } from '@/hooks/useAppTheme';

interface PetDetailModalProps {
  visible: boolean;
  petId?: string;
  petLevel?: number;
  onClose: () => void;
}

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

export function PetDetailModal({ visible, petId, petLevel = 1, onClose }: PetDetailModalProps) {
  const { colors, surfaces } = useAppTheme();
 
  // 建立一個 ref 來綁定截圖的卡片區域
  const viewShotRef = useRef<View>(null);
  
  // 把 useState 搬到所有的 if return 前面！
  const [pageIndex, setPageIndex] = useState(0); 

  const { pets } = usePetStore();
  const pet = PETS.find((p) => p.id === petId);
  const petState = pets.find((p) => p.id === petId); // 確保每次 render 都重新從 store 找最新資料
  
  if (!pet) return null;

  const xpCurrent = petState?.xp ?? 0;
  const xpNext = (petState?.xp_next_level && petState.xp_next_level > 0) 
    ? petState.xp_next_level 
    : 100; // 如果後端還沒給數值，顯示 100 作為基準

  const imageSource = petLevel >= 5 && pet.upgradeImage ? pet.upgradeImage : pet.image;
  const safeAccent = pet.accent ?? '#FACC15';
  //const xpCurrent = petState?.xp ?? 0;
  //const xpNext = petState?.xp_next_level ?? 100;
  const xpProgress = xpNext > 0 ? Math.min(xpCurrent / xpNext, 1) : 0;
  const xpPercent = Math.round(xpProgress * 100);
  const xpRemaining = Math.max(0, xpNext - xpCurrent);
  const CARD_WIDTH = SCREEN_W * 0.82;
  const PAGE_WIDTH = CARD_WIDTH - 48; // 卡片左右 padding 各 24

  // 分享處理邏輯
  const handleShare = async () => {
    try {
      // 擷取 viewShotRef 所綁定的元件範圍
      const uri = await captureRef(viewShotRef, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
      });
     
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          dialogTitle: `Share your ${pet.name}!`,
        });
      } else {
        Alert.alert('無法分享', '此裝置不支援分享功能');
      }
    } catch (err) {
      console.log('Share Error: ', err);
      Alert.alert('錯誤', '分享失敗，請再試一次');
    }
  };

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, { backgroundColor: surfaces.modalBackdrop }]}> 
        <Pressable style={styles.backdrop} onPress={onClose} />

        {/* 卡片本體*/}
        <View
          ref={viewShotRef}
          collapsable={false}
          style={[
            styles.card,
            {
              backgroundColor: surfaces.modalSheetBg,
              borderColor: surfaces.dividerStrong
            }
          ]}
        >
         
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Text style={[styles.closeBtnText, { color: colors.inkSoft }]}>✕</Text>
          </TouchableOpacity>

          {/* 加上 flexShrink: 1 確保它能在 maxHeight 內正常運作不消失 */}
          <View style={[styles.pagesContainer, { flexShrink: 1 }]}>
            <ScrollView
              horizontal
              pagingEnabled
              snapToInterval={PAGE_WIDTH}
              decelerationRate="fast"
              showsHorizontalScrollIndicator={false}
              nestedScrollEnabled
              directionalLockEnabled={true}
              scrollEventThrottle={16}
              bounces={false}
              onMomentumScrollEnd={(event) => {
                const index = Math.round(event.nativeEvent.contentOffset.x / PAGE_WIDTH);
                setPageIndex(index);
              }}
              contentContainerStyle={{ width: PAGE_WIDTH * 2, height: '100%' }}
              style={{ width: PAGE_WIDTH, height: '100%' }}
            >
<View style={[styles.page, { width: PAGE_WIDTH, height: '100%' }]}> 
                <ScrollView style={{ width: PAGE_WIDTH }} showsVerticalScrollIndicator={false} nestedScrollEnabled contentContainerStyle={styles.scrollContent}>
                 
                  <View style={[styles.levelBadge, { borderColor: surfaces.dividerStrong, backgroundColor: 'transparent' }]}>
                    <Text style={[styles.levelText, { color: colors.ink }]}>Lv. {petLevel}</Text>
                  </View>

            <Image
              source={imageSource}
              style={styles.petImage}
              contentFit="contain"
              transition={300}
            />

            <Text style={[styles.petName, { color: colors.ink }]}>{pet.id.toUpperCase()}</Text>
            {pet.type && pet.role && (
              <Text style={[styles.petRole, { color: colors.inkSoft }]}>{pet.type} · {pet.role}</Text>
            )}

            {/* 進度條 */}
            <View style={styles.xpSection}>
              <View style={styles.xpMetaRow}>
                <Text style={styles.xpMetaLabel}>Lv.{petLevel}</Text>
                <Text style={styles.xpMetaValue}>
                  {petLevel >= 5 ? 'MAX' : `${xpCurrent} / ${xpNext} XP`}
                </Text>
              </View>
              <View style={[styles.xpTrack, { backgroundColor: 'rgba(0,0,0,0.08)' }]}>
                <View
                  style={[
                    styles.xpFill,
                    { width: `${petLevel >= 5 ? 100 : xpPercent}%`, backgroundColor: safeAccent }
                  ]}
                />
              </View>
              <Text style={[styles.xpHint, { color: colors.inkSoft }]}>
                {petLevel >= 5 ? '已達最高等級 🏆' : xpRemaining === 0 ? '準備升級 ✨' : `再 ${xpRemaining} XP 升到 Lv.${petLevel + 1}`}
              </Text>
            </View>

            <View style={[styles.divider, { backgroundColor: surfaces.dividerStrong }]} />

            {pet.quote && (
              <Text style={[styles.quoteText, { color: colors.inkFaint }]}>{pet.quote}</Text>
            )}
          </ScrollView>
              </View>

              <View style={[styles.page, { width: PAGE_WIDTH, height: '100%' }]}> 
                <ScrollView style={{ width: PAGE_WIDTH }} showsVerticalScrollIndicator={false} nestedScrollEnabled contentContainerStyle={[styles.scrollContent, { paddingTop: 0 }] }>

                  {/* Evolution Tree */}
                  <Text style={[styles.sectionTitle, { color: colors.ink, marginTop: 20, marginBottom: 8 }]}>進化路線圖</Text>
                  <View style={styles.evoRow}>
                    <View style={styles.evoItem}>
                      <PetRenderer pet={pet} size={160} interactive={false} level={Math.min(petLevel, 5)} scaleMultiplier={1.4} />
                      <Text style={[styles.evoLabel, { color: colors.ink }]}>當前型態</Text>
                    </View>

                    <View style={styles.evoArrow}>
                      <Text style={[styles.evoArrowText, { color: colors.inkSoft }]}>→</Text>
                    </View>

                    <View style={styles.evoItem}>
                      <View style={styles.upgradeWrap}>
                        {/* 3D 模型或 2D 圖片渲染區塊 */}
                        {(pet.UpgradeModelComponent || pet.upgradeImage) ? (
                          <View pointerEvents={petLevel < 5 ? 'none' : 'auto'} style={petLevel < 5 ? { opacity: 0.15 } : {}}>
                            <PetRenderer pet={pet} size={160} interactive={false} level={5} force2D={false} silhouette={petLevel < 5} scaleMultiplier={1.4} />
                          </View>
                        ) : (
                          <Image 
                            source={pet.upgradeImage ?? pet.image} 
                            style={[styles.upgradeImage, petLevel < 5 && { opacity: 0.8 }]} 
                            contentFit="contain" 
                            // expo-image 的 tintColor 可將去背圖塗成單色
                            tintColor={petLevel < 5 ? '#9CA3AF' : undefined} 
                          />
                        )}

                        {/* 疊加神秘問號，增強「未解鎖」的期待感 */}
                        {petLevel < 5 && (
                          <View style={[StyleSheet.absoluteFill, { justifyContent: 'center', alignItems: 'center' }]}>
                            <Text style={{ fontSize: 64, fontWeight: '900', color: colors.inkSoft, opacity: 0.7 }}>?</Text>
                          </View>
                        )}
                      </View>

                      <Text style={[styles.evoLabel, { color: colors.ink }]}> 
                        {petLevel >= 5 ? '已解鎖' : '神秘型態'}
                      </Text>

                      {petLevel < 5 && (
                        <Text style={[styles.evoHint, { color: colors.inkSoft }]}>達到 Lv.5 解鎖</Text>
                      )}
                    </View>
                  </View>

                  <View style={[styles.divider, { backgroundColor: surfaces.dividerStrong, marginVertical: 18 }]} />
                  <View style={styles.detailsContainer}>
                    {pet.details?.map((detail, index) => (
                      <View key={index} style={styles.detailRow}>
                        <Text style={styles.detailIcon}>🐾</Text>
                        <View style={styles.detailTextContainer}>
                          <Text style={[styles.detailLabel, { color: colors.ink }]}>{detail.label}</Text>
                          <Text style={[styles.detailText, { color: colors.inkSoft }]}>{detail.text}</Text>
                        </View>
                      </View>
                    ))}
                  </View>
                </ScrollView>
              </View>
            </ScrollView>

            </View>

          {/* 分享按鈕：點擊觸發上面的 handleShare */}
          <TouchableOpacity
            style={[
              styles.shareBtn,
              {
                backgroundColor: surfaces.ctaBg,
                shadowColor: surfaces.shadowColor
              }
            ]}
            onPress={handleShare}
          >
            <Text style={[styles.shareBtnText, { color: surfaces.ctaText }]}>分享</Text>
          </TouchableOpacity>

          {/* 分頁點點（絕對定位，不會隨內部捲動移動） */}
          <View style={styles.pageDotsAbsolute} pointerEvents="none">
            <View style={[styles.pageDot, pageIndex === 0 && styles.pageDotActive]} />
            <View style={[styles.pageDot, pageIndex === 1 && styles.pageDotActive]} />
          </View>

        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: SCREEN_W * 0.82,
    maxHeight: SCREEN_H * 0.72,
    borderRadius: 28,
    padding: 24,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 12,
  },
  pagesContainer: {
    width: '100%',
    alignItems: 'center',
  },
  page: {
    flex: 0,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  scrollContent: {
    alignItems: 'center',
    paddingBottom: 20,
  },
  closeBtn: {
    position: 'absolute',
    top: 16,
    right: 20,
    zIndex: 10,
    padding: 4,
  },
  closeBtnText: {
    fontSize: 22,
    fontWeight: '600',
  },
  levelBadge: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    marginTop: 10,
    marginBottom: 10,
  },
  levelText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  petImage: {
    width: 140,
    height: 140,
    marginBottom: 12,
  },
  petName: {
    fontFamily: 'Fraunces_500Medium',
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  petRole: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 16,
    letterSpacing: 0.5,
  },
  divider: {
    width: '100%',
    height: 1,
    marginVertical: 16,
  },
  quoteText: {
    fontSize: 14,
    fontStyle: 'italic',
    textAlign: 'center',
    marginBottom: 20,
    paddingHorizontal: 10,
    lineHeight: 22,
  },
  detailsContainer: {
    width: '100%',
    paddingHorizontal: 4,
  },
  detailRow: {
    flexDirection: 'row',
    marginBottom: 16,
    alignItems: 'flex-start',
  },
  detailIcon: {
    fontSize: 16,
    marginRight: 10,
    marginTop: 2,
  },
  detailTextContainer: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  detailText: {
    fontSize: 14,
    lineHeight: 22,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
  },
  sectionValue: {
    fontSize: 15,
    lineHeight: 24,
    textAlign: 'center',
  },
  pageDots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 10,
  },
  pageDotsAbsolute: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 96,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pageDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#d1d5db',
    marginHorizontal: 4,
  },
  pageDotActive: {
    backgroundColor: '#111827',
  },
  xpSection: {
    width: '100%',
    marginBottom: 18,
  },
  xpMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  xpMetaLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  xpMetaValue: {
    fontSize: 13,
    color: '#6b7280',
  },
  xpTrack: {
    width: '100%',
    height: 10,
    borderRadius: 9999,
    overflow: 'hidden',
  },
  xpFill: {
    height: '100%',
    borderRadius: 9999,
  },
  xpHint: {
    marginTop: 8,
    fontSize: 12,
    lineHeight: 18,
  },
  evoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 8,
    marginTop: 4,
    marginBottom: 8,
  },
  evoItem: {
    alignItems: 'center',
    flex: 0.45,
  },
  evoLabel: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '700',
  },
  evoHint: {
    marginTop: 6,
    fontSize: 12,
    textAlign: 'center',
  },
  evoArrow: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  evoArrowText: {
    fontSize: 28,
    fontWeight: '700',
  },
  upgradeWrap: {
    maxWidth: 180,
    width: '100%',
    height: 180,
    justifyContent: 'center',
    alignItems: 'center',
  },
  silhouetteOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 8,
  },
  upgradeImage: {
    width: 180,
    height: 180,
    marginBottom: 6,
  },
  shareBtn: {
    paddingVertical: 14,
    paddingHorizontal: 40,
    borderRadius: 9999,
    alignSelf: 'center',
    marginTop: 12,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 6,
  },
  shareBtnText: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 1,
  },
});