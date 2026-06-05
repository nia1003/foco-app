// ─────────────────────────────────────────────
// Root Layout — Session 恢復、路由守衛與資產預載
// ─────────────────────────────────────────────
import '../global.css';
import { useEffect, useRef, useState } from 'react'; // 加入 useState
import { LogBox } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Asset } from 'expo-asset';
import { PETS } from '@/constants/pets';

// Supabase SDK logs this internally before our handler clears the stale token.
// The app already handles it correctly (clears AsyncStorage + redirects to login).
LogBox.ignoreLogs([
  'AuthApiError: Invalid Refresh Token',
  'Invalid Refresh Token',
  'Refresh Token Not Found',
]);
import { useFonts } from 'expo-font';
import {
  Fraunces_400Regular,
  Fraunces_500Medium,
  Fraunces_600SemiBold,
} from '@expo-google-fonts/fraunces';
import { useAuthStore } from '@/stores/authStore';
import { usePreferencesStore } from '@/stores/preferencesStore';
import { audioService } from '@/services/audioService';
import { ensureNotificationPermissions } from '@/lib/notifications';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SoundProvider } from '@/components/SoundProvider';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const { isAuthenticated, isLoading, restoreSession } = useAuthStore();
  const darkMode = usePreferencesStore((s) => s.darkMode);
  const hydratePrefs = usePreferencesStore((s) => s.hydrate);

  const splashHiddenRef = useRef(false);

  // 新增：追蹤圖片是否下載完畢
  const [assetsLoaded, setAssetsLoaded] = useState(false);

  const [fontsLoaded] = useFonts({
    Fraunces_400Regular,
    Fraunces_500Medium,
    Fraunces_600SemiBold,
  });

  // 新增：預載所有寵物圖片
  useEffect(() => {
    async function preloadAssets() {
      try {
        const petAssets = PETS.flatMap((pet) => {
          const items = [];
          if (pet.image) items.push(pet.image);
          if (pet.upgradeImage) items.push(pet.upgradeImage);
          return items;
        });
        
        await Asset.loadAsync(petAssets);
      } catch (e) {
        console.warn('預載寵物圖片失敗:', e);
      } finally {
        setAssetsLoaded(true);
      }
    }

    preloadAssets();
  }, []);

  // 初始化 Audio + 恢復 Token Session
  useEffect(() => {
    audioService.init();
    ensureNotificationPermissions().catch(() => {});
    hydratePrefs();
    restoreSession();
  }, [restoreSession, hydratePrefs]);

  // 統整條件：必須 Auth 確認完、字體載完、圖片載完
  const isAppReady = !isLoading && fontsLoaded && assetsLoaded;

  // 路由守衛：isAppReady 達成後決定跳去哪
  useEffect(() => {
    if (!isAppReady) return; // 確保所有資源都到位才執行

    if (!splashHiddenRef.current) {
      splashHiddenRef.current = true;
      SplashScreen.hideAsync().catch(() => {});
    }

    const inAuthGroup = segments[0] === '(auth)';

    // These screens appear AFTER OTP verification — the user is already
    // authenticated at this point but must finish onboarding. Never kick
    // them out to /(app)/home before they complete setup.
    const ONBOARDING_SCREENS = new Set([
      'verify', 'profile', 'focus-type', 'consent', 'pet', 'done',
    ]);
    const currentAuthScreen = (segments as string[])[1];
    const inOnboarding = inAuthGroup && !!currentAuthScreen && ONBOARDING_SCREENS.has(currentAuthScreen);

    if (isAuthenticated && inAuthGroup && !inOnboarding) {
      // Authenticated user on a pre-auth screen (index / login / signup) → go home
      router.replace('/(app)/home');
    } else if (!isAuthenticated && !inAuthGroup) {
      // Unauthenticated user in the app → back to login
      router.replace('/(auth)');
    }
  }, [isAuthenticated, isAppReady, segments, router]);

  // 阻擋渲染
  if (!isAppReady) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <SoundProvider>
          <StatusBar style={darkMode ? 'light' : 'dark'} />
          <Stack screenOptions={{ headerShown: false }} />
        </SoundProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}