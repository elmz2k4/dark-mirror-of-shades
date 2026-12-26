export type SceneId = 'title' | 'scene1' | 'scene2' | 'scene3' | 'scene4' | 'ending';

export interface InventoryState {
  journalRead: boolean;
  key: boolean;
  salt: boolean;
  chalk: boolean;
  lantern: boolean;
  watchInspected: boolean;
  compassInspected: boolean;
}

export interface Scene2State {
  saltNodes: boolean[];
  saltComplete: boolean;
  wards: {
    id: 'GED' | 'PAL' | 'DRUX';
    label: string;
    progress: number; // 0..1
    complete: boolean;
    sparkTimer: number;
  }[];
  lanternWarmth: number; // 0..100
  oilPours: number;
  bellowsPumps: number;
}

export interface Scene3State {
  shroudProgress: number; // 0..1
  shroudComplete: boolean;
  chainsCoiled: number; // 0..3
  chainDragProgress: number; // 0..1 for current chain
  padlocksSnapped: [boolean, boolean, boolean];
  keyInserted: boolean;
  keyTurnProgress: number; // 0..1
  bindingComplete: boolean;
  whisperTimer: number;
}

export interface Scene4State {
  doorClosed: boolean;
  doorDragProgress: number; // 0..1
  boltsSlid: [boolean, boolean];
  boltDragProgress: [number, number];
  recordsPacked: boolean;
  briefcaseLocked: boolean;
  briefcaseDials: [number, number, number];
  lanternPickedUp: boolean;
}

export interface GameState {
  screen: 'title' | 'playing' | 'gameover';
  scene: SceneId;
  score: number;
  lives: number;
  player: { x: number; y: number; warmth: number };
  elapsed: number;
  paused: boolean;
  modalOpen: boolean;
  inventory: InventoryState;
  scene2: Scene2State;
  scene3: Scene3State;
  scene4: Scene4State;
}

export interface PointerInfo {
  x: number;
  y: number;
  nx: number; // normalized 0..1 within scene image rect
  ny: number;
  down: boolean;
  justDown: boolean;
  justUp: boolean;
  dx: number;
  dy: number;
}

export interface SceneRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface GameHandle {
  state: GameState;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startGame(): void;
  skipToScene(scene: SceneId): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
