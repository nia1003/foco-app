import React, { useRef } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  ScrollView,
  Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { PETS } from '@/constants/pets';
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
  
  const pet = PETS.find((p) => p.id === petId);
  if (!pet) return null;

  const imageSource = petLevel >= 5 && pet.upgradeImage ? pet.upgradeImage : pet.image;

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
      <TouchableOpacity 
        style={[styles.overlay, { backgroundColor: surfaces.modalBackdrop }]} 
        activeOpacity={1} 
        onPress={onClose}
      >
        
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

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            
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

            <View style={[styles.divider, { backgroundColor: surfaces.dividerStrong }]} />

            {pet.quote && (
              <Text style={[styles.quoteText, { color: colors.inkFaint }]}>{pet.quote}</Text>
            )}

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

        </View>
      </TouchableOpacity>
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
    width: SCREEN_W * 0.85,
    maxHeight: SCREEN_H * 0.8,
    borderRadius: 28,
    padding: 24,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 12,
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