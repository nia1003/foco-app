import React, { Suspense, useState, useCallback, useEffect, useRef } from 'react';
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
}

export function PetRenderer({ 
  pet, size, interactive = true, style, force2D = false, level = 1, scaleMultiplier = 1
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
        
        {/* 2D 實體圖層 */}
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

        {/* 3D 容器層 */}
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
              
              {/* 🌟 換成我們客製化的 FloatingWrapper */}
              <FloatingWrapper position={pet.position || [0, 0, 0]} scale={safeScale as any} rotation={pet.rotation || [0, 0, 0]}>
                <ActiveModelComponent key={`model-${pet.id}`} />
              </FloatingWrapper>

            </Suspense>
          </Canvas>
        </View>

      </View>
    );
  }

  // 純 2D 圖片渲染
  return (
    <View style={[{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }, style]}>
      <Image key={`2d-${pet.id}-${level}`} source={activeImage} style={{ width: size * 0.8, height: size * 0.8 }} resizeMode="contain" />
    </View>
  );
}