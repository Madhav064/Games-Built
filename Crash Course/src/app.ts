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

}
