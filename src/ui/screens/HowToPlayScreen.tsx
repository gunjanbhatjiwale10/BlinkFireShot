import { gameStore } from '../../state/game-store';

export function HowToPlayScreen() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-extrabold text-slate-50">How to Play</h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Core rules, firing arc constraints, controls, and tactical tips for BlinkFireShot.
        </p>
      </div>

      <div className="space-y-5">
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6">
          <h2 className="font-display text-lg font-bold text-amber-400">
            01. Fixed Bottom Rail & Upper 180° Firing Arc
          </h2>
          <p className="mt-2 text-sm text-slate-300 leading-relaxed">
            Your gun carriage stays locked to the horizontal rail at the bottom of the arena and
            moves smoothly left and right between the boundary bumpers. Your barrel rotates
            independently to aim anywhere across the <strong>upper 180 degrees</strong> above the
            horizontal rail line. Attempting to shoot below the rail plane is rejected and consumes
            no ammunition.
          </p>
        </section>

        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6">
          <h2 className="font-display text-lg font-bold text-amber-400">
            02. One Input, One Projectile
          </h2>
          <p className="mt-2 text-sm text-slate-300 leading-relaxed">
            Every normal shooting input emits <strong>exactly one projectile</strong> that can
            register at most one target hit. Even advanced weapons like Double Barrel (alternating
            barrels) and Rapid Shooter (hold-to-repeat) strictly fire one projectile per shot event.
            Watch your magazine count and press Reload before a dense wave arrives.
          </p>
        </section>

        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6">
          <h2 className="font-display text-lg font-bold text-amber-400">
            03. 360° Target Arrivals & Limited-Radius Grenades
          </h2>
          <p className="mt-2 text-sm text-slate-300 leading-relaxed">
            Targets can enter from the top, sides, diagonals, or lower edges. Lower-origin targets
            always arc visibly upward into the reachable upper firing region before becoming an
            escape threat. Use Grenades (<strong className="text-slate-100">G</strong>) when targets
            cluster together—each grenade affects eligible targets inside its bounded blast radius
            and replenishes automatically after landing consecutive hit milestones.
          </p>
        </section>

        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6">
          <h2 className="font-display text-lg font-bold text-slate-100">Controls Summary</h2>
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div>
              <h3 className="font-semibold text-slate-200 mb-2">Desktop</h3>
              <ul className="space-y-2 text-slate-300 text-xs">
                <li className="flex justify-between border-b border-slate-800 pb-1.5">
                  <span>Move Left / Right</span>
                  <span className="font-mono text-amber-300">A / D or Arrow Keys</span>
                </li>
                <li className="flex justify-between border-b border-slate-800 pb-1.5">
                  <span>Aim Barrel</span>
                  <span className="font-mono text-amber-300">Mouse Move</span>
                </li>
                <li className="flex justify-between border-b border-slate-800 pb-1.5">
                  <span>Shoot (1 Projectile)</span>
                  <span className="font-mono text-amber-300">Left Click</span>
                </li>
                <li className="flex justify-between border-b border-slate-800 pb-1.5">
                  <span>Reload Magazine</span>
                  <span className="font-mono text-amber-300">R</span>
                </li>
                <li className="flex justify-between border-b border-slate-800 pb-1.5">
                  <span>Throw Grenade</span>
                  <span className="font-mono text-amber-300">G</span>
                </li>
                <li className="flex justify-between">
                  <span>Pause / Resume</span>
                  <span className="font-mono text-amber-300">Escape or Space</span>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-slate-200 mb-2">Mobile & Touch</h3>
              <ul className="space-y-2 text-slate-300 text-xs">
                <li className="flex justify-between border-b border-slate-800 pb-1.5">
                  <span>Move Along Rail</span>
                  <span className="text-amber-300">Left/Right Pads or Drag Rail</span>
                </li>
                <li className="flex justify-between border-b border-slate-800 pb-1.5">
                  <span>Aim & Fire</span>
                  <span className="text-amber-300">Touch Arena + Fire Button</span>
                </li>
                <li className="flex justify-between border-b border-slate-800 pb-1.5">
                  <span>Reload / Grenade</span>
                  <span className="text-amber-300">Dedicated Action Buttons</span>
                </li>
                <li className="flex justify-between">
                  <span>Pause</span>
                  <span className="text-amber-300">Top-Right Pause Control</span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        <div className="pt-2">
          <button
            type="button"
            onClick={() => gameStore.navigate('modes')}
            className="px-6 py-3 text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg cursor-pointer"
          >
            Pick a Mode and Play
          </button>
        </div>
      </div>
    </div>
  );
}
