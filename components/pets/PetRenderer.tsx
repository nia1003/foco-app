import React, { Suspense, useRef, useState, useCallback, useEffect } from 'react';
import { Image, View, StyleProp, ViewStyle, StyleSheet } from 'react-native';
import { Canvas, useFrame } from '@react-three/fiber';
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

// 負責處理 3D 模型呼吸與上下浮動動畫的包裝元件
function FloatingWrapper({ children, position, scale, rotation }: any) {
  const groupRef = useRef<any>(null);

  useFrame((state) => {
    if (groupRef.current) {
      const floatOffset = Math.sin(state.clock.elapsedTime * 3) * 0.06;
      groupRef.current.position.y = (position?.[1] || 0) + floatOffset;
    }
  });

  const safeScale = typeof scale === 'number' ? [scale, scale, scale] : (scale || [1, 1, 1]);

  return (
    <group 
      ref={groupRef} 
      position={position || [0, 0, 0]} 
      scale={safeScale} 
      rotation={rotation || [0, 0, 0]}
    >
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
}

export function PetRenderer({ 
  pet, size, interactive = true, style, force2D = false, level = 1, scaleMultiplier = 1
}: PetRendererProps) {
  
  const isEvolved = level >= 5;
  const activeImage = (isEvolved && pet.upgradeImage) ? pet.upgradeImage : pet.image;
  const ActiveModelComponent = (isEvolved && pet.UpgradeModelComponent) ? pet.UpgradeModelComponent : pet.ModelComponent;

  // 追蹤 3D 是否載入完畢
  const [isModelReady, setIsModelReady] = useState(false);

  // 當切換寵物或升級時，立刻重置為未載入狀態，防止舊寵物殘影
  useEffect(() => {
    setIsModelReady(false);
  }, [pet.id, level]);

  const handleModelLoaded = useCallback(() => {
    setIsModelReady(true);
  }, []);

  if (!force2D && ActiveModelComponent) {
    const finalScale = (pet.scale || 1) * scaleMultiplier;

    return (
      <View style={[{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }, style]}>
        
        {/* 1. 2D 實體替身圖層 */}
        {!isModelReady && (
          <View style={[StyleSheet.absoluteFill, { justifyContent: 'center', alignItems: 'center', zIndex: 10 }]}>
            <Image
              // 給 2D 替身加上唯一的 key，防止 RN 快取上一張圖片
              key={`placeholder-${pet.id}-${level}`}
              source={activeImage}
              style={{ width: size * 0.5, height: size * 0.5 }} 
              resizeMode="contain"
            />
          </View>
        )}

        {/* 2. 3D 畫布容器層 */}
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
            // 給 Canvas 加上唯一的 key
            key={`canvas-${pet.id}-${level}`}
            style={{ width: '100%', height: '100%' }}
            camera={{ position: [0, 2, 6], fov: 45 }}
          >
            <ambientLight intensity={3} />
            <directionalLight position={[10, 10, 10]} intensity={1.0} />
            <directionalLight position={[-10, 10, -10]} intensity={1.0} />
            
            <Suspense fallback={null}>
              <ModelLoadNotifier onLoaded={handleModelLoaded} />
              <FloatingWrapper position={pet.position} scale={finalScale} rotation={pet.rotation}>
                <ActiveModelComponent key={`model-${pet.id}`} />
              </FloatingWrapper>
            </Suspense>
          </Canvas>
        </View>

      </View>
    );
  }

  // 純 2D 備用方案
  return (
    <View style={[{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }, style]}>
      <Image key={`2d-${pet.id}-${level}`} source={activeImage} style={{ width: size * 0.8, height: size * 0.8 }} resizeMode="contain" />
    </View>
  );
}