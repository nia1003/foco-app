import React, { Suspense, useState, useCallback, useEffect, useRef } from 'react';
import { Image, View, StyleProp, ViewStyle, StyleSheet } from 'react-native';
import { Canvas, useFrame } from '@react-three/fiber';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { BlurView } from 'expo-blur';
import type { Pet } from '@/constants/pets';

// 加入 setTimeout 緩衝，防止 React 無限迴圈報錯
function ModelLoadNotifier({ onLoaded }: { onLoaded: () => void }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onLoaded();
    }, 50);
    return () => clearTimeout(timer);
  }, [onLoaded]);
  return null;
}

// 浮動動畫
function FloatingWrapper({ children, position, scale, rotation }: any) {
  const groupRef = useRef<any>(null);
  useFrame((state) => {
    if (groupRef.current) {
      // 乘以 2.5 控制速度，0.15 控制浮動高度
      const floatOffset = Math.sin(state.clock.elapsedTime * 2.5) * 0.15;
      groupRef.current.position.y = (position?.[1] || 0) + floatOffset;
    }
  });
  return (
    <group ref={groupRef} position={position} scale={scale} rotation={rotation}>
      {children}
    </group>
  );
}

interface PetRendererProps {
  pet: Pet;
  size: number;
  interactive?: boolean;
  style?: StyleProp<ViewStyle>; 
  force2D?: boolean;
  level?: number;
  scaleMultiplier?: number;
  silhouette?: boolean;
}

export function PetRenderer({ 
  pet, size, interactive = true, style, force2D = false, level = 1, scaleMultiplier = 1, silhouette = false
}: PetRendererProps) {
  
  const isEvolved = level >= 5;
  const activeImage = (isEvolved && pet.upgradeImage) ? pet.upgradeImage : pet.image;
  const ActiveModelComponent = (isEvolved && pet.UpgradeModelComponent) ? pet.UpgradeModelComponent : pet.ModelComponent;

  const [isModelReady, setIsModelReady] = useState(false);

  useEffect(() => {
    setIsModelReady(false);
  }, [pet.id, level]);

  const handleModelLoaded = useCallback(() => {
    setIsModelReady(true);
  }, []);

  if (!force2D && ActiveModelComponent) {
    const finalScale = (pet.scale || 1) * scaleMultiplier;
    const safeScale = typeof finalScale === 'number' ? [finalScale, finalScale, finalScale] : (finalScale || [1, 1, 1]);

    return (
      <View style={[{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }, style]}>
        {/* 2D placeholder while 3D model loads */}
        {!isModelReady && (
          <View style={[StyleSheet.absoluteFill, { justifyContent: 'center', alignItems: 'center', zIndex: 10 }]}>
            <Image
              key={`placeholder-${pet.id}-${level}`}
              source={activeImage}
              style={{ width: size * 0.5, height: size * 0.5 }} 
              resizeMode="contain"
            />
          </View>
        )}

        {/* 3D canvas container */}
        <View 
          style={{ 
            position: 'absolute', 
            width: isModelReady ? '100%' : 0, 
            height: isModelReady ? '100%' : 0, 
            overflow: 'hidden',
            zIndex: 1 
          }}
        >
          <Canvas 
            dpr={1} 
            gl={{ antialias: false, powerPreference: "high-performance" }}
            key={`canvas-${pet.id}-${level}`}
            style={{ width: '100%', height: '100%' }}
            camera={{ position: [0, 2, 6], fov: 45 }}
          >
            <ambientLight intensity={3} />
            <directionalLight position={[10, 10, 10]} intensity={1.0} />
            <directionalLight position={[-10, 10, -10]} intensity={1.0} />
            
            <Suspense fallback={null}>
              <ModelLoadNotifier onLoaded={handleModelLoaded} />
              {/* 如果外層傳入 silhouette，使用 scene.overrideMaterial 來渲染黑色剪影 */}
              { silhouette ? <SilhouetteOverride /> : null }
              <FloatingWrapper position={pet.position || [0, 0, 0]} scale={safeScale as any} rotation={pet.rotation || [0, 0, 0]}>
                <ActiveModelComponent key={`model-${pet.id}`} />
              </FloatingWrapper>

            </Suspense>
          </Canvas>
          {silhouette && isModelReady && (
            <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill} />
          )}
        </View>

      </View>
    );
  }

  // 純 2D 圖片渲染
  return (
    <View style={[{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }, style]}>
      <Image key={`2d-${pet.id}-${level}`} source={activeImage} style={{ width: size * 0.8, height: size * 0.8 }} resizeMode="contain" />
      {silhouette && (
        <BlurView intensity={30} tint="dark" style={[StyleSheet.absoluteFill, { borderRadius: 8 }]} />
      )}
    </View>
  );
}

function SilhouetteOverride() {
  const { scene } = useThree();
  useEffect(() => {
    const prev = (scene as any).overrideMaterial;
    // 使用灰色剪影讓使用者無法辨識細節
    const mat = new THREE.MeshBasicMaterial({ color: 0x333333 });
    (scene as any).overrideMaterial = mat;
    return () => {
      (scene as any).overrideMaterial = prev;
      mat.dispose();
    };
  }, [scene]);
  return null;
}