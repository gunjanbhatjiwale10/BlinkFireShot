import { gameStore } from '../../state/game-store';

export function HowToPlayScreen() {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-50">
          How to Play
        </h2>
        <p className="text-xs text-slate-400">
          Core rules, upper 180° firing arc, and controls summary
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Core Gameplay Rules */}
        <div className="space-y-2.5">
          <section className="bg-slate-950/65 border border-slate-800 rounded-lg p-3.5">
            <h3 className="font-display text-sm font-bold text-amber-400">
              01. Fixed Bottom Rail & Upper 180° Firing Arc
            </h3>
            <p className="mt-1 text-xs text-slate-300 leading-relaxed">
              Your gun moves smoothly left and right along the fixed bottom rail. The barrel rotates
              independently across the <strong>upper 180 degrees</strong> above the rail plane;
              shots aimed below the rail are rejected without consuming ammo.
            </p>
          </section>

          <section className="bg-slate-950/65 border border-slate-800 rounded-lg p-3.5">
            <h3 className="font-display text-sm font-bold text-amber-400">
              02. One Input, One Projectile & Six Balanced Weapons
            </h3>
            <p className="mt-1 text-xs text-slate-300 leading-relaxed">
              Every normal shot emits <strong>exactly one projectile</strong> that registers at most
              one target hit. Four starter weapons are available immediately in both worlds, and two
              mastery blasters unlock via <strong>Sharp Shooter</strong> (25 unique levels at ≥85%
              accuracy) and <strong>Master Marksman</strong> (100 unique levels at ≥90% accuracy).
            </p>
          </section>

          <section className="bg-slate-950/65 border border-slate-800 rounded-lg p-3.5">
            <h3 className="font-display text-sm font-bold text-amber-400">
              03. Four Modes, Difficulty Presets & Grenades
            </h3>
            <p className="mt-1 text-xs text-slate-300 leading-relaxed">
              Play 500 campaign levels plus <strong>Survival Rush</strong> (5:00 timed) and{' '}
              <strong>Endless Marathon</strong>. Easy/Normal/Hard adjust target speed & escape limits
              without changing scoring math. Grenades (<strong className="text-slate-100">G</strong>)
              tag clustered targets within a bounded blast radius.
            </p>
          </section>
        </div>

        {/* Controls Reference */}
        <section className="bg-slate-950/65 border border-slate-800 rounded-lg p-3.5 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <h3 className="font-display text-sm font-bold text-slate-100">Controls Summary</h3>

            <div>
              <h4 className="text-xs font-semibold text-amber-300 mb-1.5">Desktop</h4>
              <ul className="space-y-1.5 text-slate-300 text-xs">
                <li className="flex justify-between border-b border-slate-800/80 pb-1">
                  <span>Move Left / Right</span>
                  <span className="font-mono text-amber-300">A / D or Arrows</span>
                </li>
                <li className="flex justify-between border-b border-slate-800/80 pb-1">
                  <span>Aim Barrel</span>
                  <span className="font-mono text-amber-300">Mouse Move</span>
                </li>
                <li className="flex justify-between border-b border-slate-800/80 pb-1">
                  <span>Shoot (1 Projectile)</span>
                  <span className="font-mono text-amber-300">Left Click</span>
                </li>
                <li className="flex justify-between border-b border-slate-800/80 pb-1">
                  <span>Reload / Grenade</span>
                  <span className="font-mono text-amber-300">R / G</span>
                </li>
                <li className="flex justify-between">
                  <span>Pause / Resume</span>
                  <span className="font-mono text-amber-300">Escape or Space</span>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-amber-300 mb-1.5">
                Mobile & Tablet Touch / Motion
              </h4>
              <ul className="space-y-1.5 text-slate-300 text-xs">
                <li className="flex justify-between border-b border-slate-800/80 pb-1">
                  <span>Move Along Rail</span>
                  <span className="text-amber-300">Pads, Drag Rail, or Tilt</span>
                </li>
                <li className="flex justify-between border-b border-slate-800/80 pb-1">
                  <span>Aim & Fire</span>
                  <span className="text-amber-300">Touch Arena + FIRE Button</span>
                </li>
                <li className="flex justify-between">
                  <span>Calibrate Tilt / Reload / Pause</span>
                  <span className="text-amber-300">Settings, Pause & Top HUD</span>
                </li>
              </ul>
            </div>
          </div>

          <button
            type="button"
            onClick={() => gameStore.playFromMenu()}
            className="w-full py-2 px-4 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors cursor-pointer"
          >
            Jump Into Play Now
          </button>
        </section>
      </div>
    </div>
  );
}
