import { useEffect, useSyncExternalStore } from 'react';
import { gameStore } from './state/game-store';
import { OverlayModal } from './ui/components/OverlayModal';
import { UnlockNotificationOverlay } from './ui/components/UnlockNotificationOverlay';
import { AchievementsScreen } from './ui/screens/AchievementsScreen';
import { GameplayScreen } from './ui/screens/GameplayScreen';
import { HowToPlayScreen } from './ui/screens/HowToPlayScreen';
import { LevelSelectScreen } from './ui/screens/LevelSelectScreen';
import { LoadingScreen } from './ui/screens/LoadingScreen';
import { MainMenuScreen } from './ui/screens/MainMenuScreen';
import { ModeSelectScreen } from './ui/screens/ModeSelectScreen';
import { SettingsScreen } from './ui/screens/SettingsScreen';
import { StatisticsScreen } from './ui/screens/StatisticsScreen';
import { WeaponInventoryScreen } from './ui/screens/WeaponInventoryScreen';

export default function App() {
  const state = useSyncExternalStore(gameStore.subscribe, gameStore.getSnapshot);

  useEffect(() => {
    void gameStore.bootstrap();
  }, []);

  if (state.screen === 'loading') {
    return <LoadingScreen state={state} />;
  }

  const isModalOpen =
    state.screen === 'modes' ||
    state.screen === 'levels' ||
    state.screen === 'weapons' ||
    state.screen === 'statistics' ||
    state.screen === 'achievements' ||
    state.screen === 'settings' ||
    state.screen === 'help';

  return (
    <div className="relative h-dvh w-screen bg-[#080E1A] text-slate-100 overflow-hidden select-none">
      {/* Persistent Full-Screen Live Phaser 4 Arena + Docked Score HUD */}
      <GameplayScreen state={state} />

      {/* Compact Floating Arcade Menu Over Live Arena */}
      {state.screen === 'menu' && <MainMenuScreen state={state} />}

      {/* Compact Tabbed Overlay Modals Over Live Arena (Zero Outer Page Scroll) */}
      {isModalOpen && (
        <OverlayModal state={state}>
          {state.screen === 'modes' && <ModeSelectScreen state={state} />}
          {state.screen === 'levels' && <LevelSelectScreen state={state} />}
          {state.screen === 'weapons' && <WeaponInventoryScreen state={state} />}
          {state.screen === 'statistics' && <StatisticsScreen state={state} />}
          {state.screen === 'achievements' && <AchievementsScreen state={state} />}
          {state.screen === 'settings' && <SettingsScreen state={state} />}
          {state.screen === 'help' && <HowToPlayScreen />}
        </OverlayModal>
      )}

      {/* Celebratory Achievement Notification + Weapon Reveal Overlay */}
      <UnlockNotificationOverlay state={state} />
    </div>
  );
}
