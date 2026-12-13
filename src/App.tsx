import { useEffect, useSyncExternalStore } from 'react';
import { gameStore } from './state/game-store';
import { TopNavBar } from './ui/components/TopNavBar';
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

  if (state.screen === 'gameplay') {
    return <GameplayScreen state={state} />;
  }

  return (
    <div className="h-full w-full flex flex-col bg-[#0B1220] text-slate-100 overflow-hidden">
      <TopNavBar state={state} />
      <main className="flex-1 min-h-0 overflow-y-auto bfs-scroll">
        {state.screen === 'menu' && <MainMenuScreen state={state} />}
        {state.screen === 'modes' && <ModeSelectScreen state={state} />}
        {state.screen === 'levels' && <LevelSelectScreen state={state} />}
        {state.screen === 'weapons' && <WeaponInventoryScreen state={state} />}
        {state.screen === 'statistics' && <StatisticsScreen state={state} />}
        {state.screen === 'achievements' && <AchievementsScreen state={state} />}
        {state.screen === 'settings' && <SettingsScreen state={state} />}
        {state.screen === 'help' && <HowToPlayScreen />}
      </main>
    </div>
  );
}
