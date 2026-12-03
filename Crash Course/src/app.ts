// App: owns the frame loop and switches between menu (demo ride behind the menus), playing,
// paused and results. Screens talk to it through the AppApi interface.

import { audio, type UiSound } from './audio';
import { mixer } from './audio/mixer';
import { LEVELS } from './content/levels';
import { getRider } from './content/riders';
import { getVehicle } from './content/vehicles';
import { clearInput, initInput, readControls, setControlOverride, type Controls } from './core/input';
import { levelRecord, profile, save } from './core/save';
import { autopilot } from './game/bot';
import { CameraRig } from './game/camera';
import { settleRun } from './game/economy';
import { Run } from './game/run';
import { PHYSICS_STEP, TUNE } from './game/tuning';
import { XrayDirector } from './game/xray';
import { Fx } from './render/fx';
import { Renderer } from './render/renderer';
import type { AppApi, ShopTab } from './ui/app-api';
import { Hud } from './ui/hud';
import { icon } from './ui/icons';
import { router } from './ui/router';
import { leaderboardScreen } from './ui/screens/leaderboard';
import { mainMenu } from './ui/screens/main-menu';
import { pauseMenu, resultsCard } from './ui/screens/modals';
import { settingsScreen } from './ui/screens/settings';
import { shop } from './ui/screens/shop';
import { stageSelect } from './ui/screens/stage-select';
import { TouchControls } from './ui/touch';

type Mode = 'menu' | 'playing' | 'paused' | 'results';
const IDLE: Controls = { gas: false, brake: false, leanBack: false, leanFwd: false };

export class App implements AppApi {
  private readonly renderer = new Renderer(document.getElementById('game') as HTMLCanvasElement);
  private readonly fx = new Fx();
  private readonly xray = new XrayDirector();
  private readonly rig = new CameraRig();
  private readonly hud = new Hud(() => this.pause());
  private readonly touch = new TouchControls();
  private run!: Run;
  private mode: Mode = 'menu';
  private demo = false;
  private levelIndex = 0;
  private acc = 0;
  private last = performance.now();
  /** Seconds since the run ended (to time the results card / demo restart). */
  private endedFor = 0;
  /** Dev only: stops physics so art can be inspected (see __game.pose). */
  private frozen = false;
  private focus: 'vehicle' | 'head' = 'vehicle';
  /** Controls used on the last physics step (for the engine sound). */
  private lastControls: Controls = IDLE;

  start(): void {
    audio.init();
    initInput((code) => this.onKey(code));
    this.applySettings();
    this.uiSounds();
    const params = new URLSearchParams(location.search);
    if (params.has('level')) this.play(Math.max(0, Math.min(LEVELS.length - 1, Number(params.get('level')) - 1)));
    else this.goMenu();
    requestAnimationFrame((t) => this.frame(t));
    if (import.meta.env.DEV) this.devTools();
  }

  // ---------------- AppApi ----------------

  play(i: number): void {
    this.frozen = false;
    this.levelIndex = i;
    this.newRun(i, false);
    this.mode = 'playing';
    const v = getVehicle(profile.vehicle);
    audio.music(LEVELS[i].music);
    audio.setMood('normal');
    audio.startRide(v.sound.engine, v.sound.body);
    router.modal(null);
    router.show(null);
    this.hud.show(i + 1, LEVELS[i].name);
    this.touch.setVisible(true);
    clearInput();
  }

  retry(): void { this.play(this.levelIndex); }

  resume(): void {
    if (this.mode !== 'paused') return;
    this.mode = 'playing';
    audio.setMood('normal');
    audio.ui('pauseOut');
    router.modal(null);
    router.show(null);
    this.touch.setVisible(true);
    this.last = performance.now();
  }

  nextLevelIndex(): number {
    for (let i = 0; i < LEVELS.length; i++) if (this.isUnlocked(i) && levelRecord(LEVELS[i].id).stars === 0) return i;
    return Math.min(this.levelIndex, LEVELS.length - 1);
  }

  isUnlocked(i: number): boolean {
    return i === 0 || levelRecord(LEVELS[i - 1].id).stars > 0;
  }

  currentLevelIndex(): number { return this.levelIndex; }

  goMenu(): void {
    this.toMenuMode();
    router.show(mainMenu(this));
  }

  goStages(): void { this.toMenuMode(); router.show(stageSelect(this)); }
  goShop(tab?: ShopTab): void { this.toMenuMode(); router.show(shop(this, tab)); }
  goLeaderboard(levelIndex = this.levelIndex): void { this.toMenuMode(); router.show(leaderboardScreen(this, levelIndex)); }

  goSettings(onClose?: () => void): void {
    const fromPause = this.mode === 'paused';
    const close = onClose ?? (fromPause
      ? () => { router.show(null); router.modal(pauseMenu(this)); }
      : () => this.goMenu());
    if (!fromPause) this.toMenuMode();
    router.modal(null);
    router.show(settingsScreen(this, close));
  }

  applySettings(): void {
    const s = profile.settings;
    this.renderer.setQuality(s.quality);
    this.touch.setMode(s.touch);
    this.rig.shakeEnabled = s.shake;
    this.xray.reduceFlashes = s.reduceFlashes;
    audio.setLevels(s.sfxVolume, s.musicVolume, s.muted);
    document.querySelectorAll<HTMLElement>('[data-mute]').forEach((b) => {
      b.setAttribute('aria-pressed', String(s.muted));
      b.setAttribute('aria-label', s.muted ? 'Unmute' : 'Mute');
      b.innerHTML = icon(s.muted ? 'mute' : 'sound', 20);
    });
    document.querySelectorAll<HTMLElement>('[data-toggle="muted"]').forEach((b) => b.setAttribute('aria-checked', String(s.muted)));
  }

  private toggleMute(): void {
    profile.settings.muted = !profile.settings.muted;
    save();
    this.applySettings();
    if (!profile.settings.muted) audio.ui('toggle');
  }

  /** One delegated listener gives every button its click sound (data-sfx="none" opts out). */
  private uiSounds(): void {
    document.addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!el) return;
      if (el.matches('[data-mute]')) { this.toggleMute(); return; }
      if (el.dataset.sfx === 'none' || el.disabled) return;
      const id: UiSound = el.matches('[data-back]') ? 'back'
        : el.matches('.switch') ? 'toggle'
        : el.matches('.seg button, [data-tab], [data-board], [data-prev], [data-next]') ? 'tick'
        : 'click';
      audio.ui(id);
    }, true);
  }

  // ---------------- internals ----------------

  private pause(): void {
    if (this.mode !== 'playing') return;
    this.mode = 'paused';
    audio.setMood('pause');
    audio.ui('pauseIn');
    this.touch.setVisible(false);
    clearInput();
    router.modal(pauseMenu(this));
  }

  private toMenuMode(): void {
    router.modal(null);
    this.hud.hide();
    this.touch.setVisible(false);
    if (this.mode !== 'menu' || !this.demo) {
      this.mode = 'menu';
      this.newRun(0, true);
    }
    audio.endRide();
    audio.music('lobby');
    audio.setMood('normal');
  }

  private newRun(i: number, demo: boolean): void {
    this.demo = demo;
    this.fx.clear();
    this.xray.reset();
    this.endedFor = 0;
    this.acc = 0;
    this.run = new Run(
      { level: LEVELS[i], rider: getRider(profile.rider), vehicle: getVehicle(profile.vehicle), upgrades: profile.upgrades },
      this.fx,
      {
        onFracture: (parts) => {
          this.rig.kick(0.18);
          if (!this.demo) { this.xray.trigger(parts); audio.fracture(parts); }
        },
        onBigHit: (s) => this.rig.kick(s),
        // The menu's demo ride stays silent.
        onImpact: (kind, s) => { if (!this.demo) audio.impact(kind, s); },
        onPop: () => { if (!this.demo) audio.pop(); },
        onKnockout: () => { if (!this.demo) audio.knockout(); },
        onEject: () => { if (!this.demo) audio.eject(); },
        onPad: () => { if (!this.demo) audio.pad(); },
        onFinish: () => { if (!this.demo) audio.finish(); },
      },
    );
    this.updateBias();
    this.rig.snapTo(this.run, this.renderer.scaleFor());
  }

  private updateBias(): void {
    const s = this.renderer.scaleFor();
    const { w, h } = this.renderer;
    const menu = this.mode === 'menu';
    const narrow = w <= 640;
    this.rig.bias.x = menu && !narrow ? -(w * 0.2) / s : 0;
    this.rig.bias.y = menu && narrow ? (h * 0.22) / s : 0;
  }

}
