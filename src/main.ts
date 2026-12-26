import { computeSceneRect, loadAssets, normToScreen, screenToNorm, type AssetBank } from './assets';
import { AtmosphereSystem } from './atmosphere';
import { GameAudio } from './audio';
import { Scene1Desk } from './scenes/scene1Desk';
import { Scene2Perimeter } from './scenes/scene2Perimeter';
import { Scene3Binding } from './scenes/scene3Binding';
import { Scene4Seal } from './scenes/scene4Seal';
import type { GameState, PointerInfo, SceneId, SceneRect } from './types';
import { UIController } from './ui';

function createInitialState(): GameState {
  return {
    screen: 'title',
    scene: 'title',
    score: 0,
    lives: 1,
    player: { x: 0.5, y: 0.5, warmth: 100 },
    elapsed: 0,
    paused: false,
    modalOpen: false,
    inventory: {
      journalRead: false,
      key: false,
      salt: false,
      chalk: false,
      lantern: false,
      watchInspected: false,
      compassInspected: false,
    },
    scene2: {
      saltNodes: new Array(32).fill(false),
      saltComplete: false,
      wards: [
        { id: 'GED', label: 'GED', progress: 0, complete: false, sparkTimer: 0 },
        { id: 'PAL', label: 'PAL', progress: 0, complete: false, sparkTimer: 0 },
        { id: 'DRUX', label: 'DRUX', progress: 0, complete: false, sparkTimer: 0 },
      ],
      lanternWarmth: 100,
      oilPours: 0,
      bellowsPumps: 0,
    },
    scene3: {
      shroudProgress: 0,
      shroudComplete: false,
      chainsCoiled: 0,
      chainDragProgress: 0,
      padlocksSnapped: [false, false, false],
      keyInserted: false,
      keyTurnProgress: 0,
      bindingComplete: false,
      whisperTimer: 2.5,
    },
    scene4: {
      doorClosed: false,
      doorDragProgress: 0,
      boltsSlid: [false, false],
      boltDragProgress: [0, 0],
      recordsPacked: false,
      briefcaseLocked: false,
      briefcaseDials: [1, 8, 9],
      lanternPickedUp: false,
    },
  };
}

async function boot(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');

  const state = createInitialState();
  const audio = new GameAudio();
  const atmo = new AtmosphereSystem();

  const scene1 = new Scene1Desk();
  const scene2 = new Scene2Perimeter();
  const scene3 = new Scene3Binding();
  const scene4 = new Scene4Seal();

  let assets: AssetBank | null = null;
  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let sceneRect: SceneRect = { x: 0, y: 0, w: viewW, h: viewH };
  let fadeAlpha = 0;
  let endingTickTimer = 1.1;

  const pointer: PointerInfo = {
    x: viewW * 0.5,
    y: viewH * 0.5,
    nx: 0.5,
    ny: 0.5,
    down: false,
    justDown: false,
    justUp: false,
    dx: 0,
    dy: 0,
  };

  const transitionTo = (next: SceneId): void => {
    state.scene = next;
    fadeAlpha = 1;
    if (next === 'title') {
      state.screen = 'title';
    } else if (next === 'ending') {
      state.screen = 'gameover';
    } else {
      state.screen = 'playing';
    }
    if (next === 'scene1') {
      ui.showToast('December 1894. Read the 1612 ancestral notes and gather your binding tools.', 5);
    } else if (next === 'scene2') {
      ui.showToast('Drag around the floorboards to trace the salt circle. Keep the brass lantern fed!', 5);
    } else if (next === 'scene3') {
      ui.showToast('The mirror ripples like black mercury. Heave the crimson velvet shroud up and over the arch.', 5);
    } else if (next === 'scene4') {
      ui.showToast('Slam the iron-banded attic door, slide both strap-bolts, and lock the records in the briefcase.', 5);
    }
  };

  const resetAll = (): void => {
    const fresh = createInitialState();
    Object.assign(state, fresh);
    ui.closeModal(false);
    transitionTo('scene1');
  };

  const startGame = (): void => {
    audio.unlockAndStartBgm();
    audio.play('page', 0.75);
    if (state.scene === 'title') {
      transitionTo('scene1');
    }
  };

  const ui = new UIController(
    state,
    audio,
    startGame,
    () => {
      audio.unlockAndStartBgm();
      resetAll();
    },
    () => ui.openJournalModal()
  );

  // Resize handler
  const handleResize = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(viewW * dpr));
    canvas.height = Math.max(1, Math.floor(viewH * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  window.addEventListener('resize', handleResize);
  handleResize();

  // Unified Pointer / Touch Input
  const updatePointerPos = (clientX: number, clientY: number): void => {
    pointer.dx += clientX - pointer.x;
    pointer.dy += clientY - pointer.y;
    pointer.x = clientX;
    pointer.y = clientY;
    const norm = screenToNorm(sceneRect, clientX, clientY);
    pointer.nx = norm.nx;
    pointer.ny = norm.ny;
    state.player.x = Math.round(norm.nx * 1000) / 1000;
    state.player.y = Math.round(norm.ny * 1000) / 1000;
  };

  canvas.addEventListener('pointerdown', (e) => {
    audio.unlockAndStartBgm();
    canvas.setPointerCapture(e.pointerId);
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.dx = 0;
    pointer.dy = 0;
    updatePointerPos(e.clientX, e.clientY);
    pointer.down = true;
    pointer.justDown = true;
  });

  canvas.addEventListener('pointermove', (e) => {
    updatePointerPos(e.clientX, e.clientY);
  });

  const endPointer = (e: PointerEvent): void => {
    updatePointerPos(e.clientX, e.clientY);
    pointer.down = false;
    pointer.justUp = true;
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && state.scene === 'title') {
      e.preventDefault();
      startGame();
    } else if (e.key === 'Escape' && state.modalOpen) {
      ui.closeModal();
    }
  });

  const getActiveBg = (): HTMLImageElement | null => {
    if (!assets) return null;
    switch (state.scene) {
      case 'title':
        return assets.bgTitle;
      case 'scene1':
        return assets.bgScene1;
      case 'scene2':
        return assets.bgScene2;
      case 'scene3':
        return assets.bgScene3;
      case 'scene4':
      case 'ending':
        return assets.bgScene4;
    }
  };

  const stepSimulation = (dt: number): void => {
    if (state.paused) return;
    state.elapsed += dt;
    fadeAlpha = Math.max(0, fadeAlpha - dt * 3.4);
    ui.updateToast(dt);

    const bg = getActiveBg();
    if (bg) {
      sceneRect = computeSceneRect(viewW, viewH, bg.naturalWidth || 1344, bg.naturalHeight || 756);
      const norm = screenToNorm(sceneRect, pointer.x, pointer.y);
      pointer.nx = norm.nx;
      pointer.ny = norm.ny;
    }

    const frostLevel =
      state.scene === 'scene2'
        ? Math.max(0.08, 1 - state.scene2.lanternWarmth / 100)
        : state.scene === 'scene3' && !state.scene3.shroudComplete
          ? 0.28
          : 0.14;

    atmo.update(dt, viewW, viewH, frostLevel, audio, state.scene !== 'ending');

    const ctaButtons: { label: string; primary?: boolean; onClick: () => void }[] = [];

    if (state.scene === 'scene1') {
      scene1.update(dt, state, pointer, sceneRect, audio, ui, atmo, () => transitionTo('scene2'));
      if (scene1.isReadyToAdvance(state)) {
        ctaButtons.push({
          label: 'Approach the Mirror →',
          primary: true,
          onClick: () => {
            audio.play('whisper', 0.65);
            transitionTo('scene2');
          },
        });
      }
    } else if (state.scene === 'scene2') {
      scene2.update(dt, state, pointer, sceneRect, audio, ui, atmo);
      if (!scene2.isComplete(state)) {
        ctaButtons.push(
          {
            label: 'Pump Bellows',
            onClick: () => scene2.pumpBellows(state, sceneRect, audio, atmo, ui),
          },
          {
            label: 'Pour Bay-Laurel Oil',
            onClick: () => scene2.pourOil(state, sceneRect, audio, atmo, ui),
          }
        );
      } else {
        ctaButtons.push({
          label: 'Step Up to the Mirror →',
          primary: true,
          onClick: () => {
            audio.play('whisper', 0.8);
            transitionTo('scene3');
          },
        });
      }
    } else if (state.scene === 'scene3') {
      scene3.update(dt, state, pointer, sceneRect, audio, ui, atmo);
      if (state.scene3.bindingComplete) {
        ctaButtons.push({
          label: 'Retreat to Attic Door →',
          primary: true,
          onClick: () => {
            audio.play('pickup', 0.7);
            transitionTo('scene4');
          },
        });
      }
    } else if (state.scene === 'scene4') {
      scene4.update(dt, state, pointer, sceneRect, audio, ui, atmo, () => {
        setTimeout(() => transitionTo('ending'), 750);
      });
    } else if (state.scene === 'ending') {
      endingTickTimer -= dt;
      if (endingTickTimer <= 0) {
        endingTickTimer = 1.25;
        audio.play('watchTick', 0.42, 0.04, 600);
      }
    }

    ui.syncHud(ctaButtons);

    // Clear per-frame pointer edges
    pointer.justDown = false;
    pointer.justUp = false;
    pointer.dx = 0;
    pointer.dy = 0;
  };

  const renderFrame = (): void => {
    ctx.fillStyle = '#070607';
    ctx.fillRect(0, 0, viewW, viewH);

    if (!assets) return;

    ctx.save();
    if (atmo.shakeMag > 0.2) {
      const sx = (Math.random() - 0.5) * atmo.shakeMag * 2;
      const sy = (Math.random() - 0.5) * atmo.shakeMag * 2;
      ctx.translate(sx, sy);
    }

    let lanternNorm = { nx: 0.88, ny: 0.72 };
    let lanternWarmth = 88;
    let frostLevel = 0.14;

    if (state.scene === 'title') {
      ctx.drawImage(assets.bgTitle, sceneRect.x, sceneRect.y, sceneRect.w, sceneRect.h);
      lanternNorm = { nx: 0.88, ny: 0.72 };
      frostLevel = 0.2;
    } else if (state.scene === 'scene1') {
      scene1.render(ctx, state, sceneRect, assets, state.elapsed);
      lanternNorm = { nx: 0.765, ny: 0.55 };
    } else if (state.scene === 'scene2') {
      scene2.render(ctx, state, sceneRect, assets, state.elapsed);
      lanternNorm = { nx: 0.79, ny: 0.75 };
      lanternWarmth = state.scene2.lanternWarmth;
      frostLevel = Math.max(0.08, 1 - lanternWarmth / 100);
    } else if (state.scene === 'scene3') {
      scene3.render(ctx, state, sceneRect, assets, state.elapsed);
      lanternNorm = { nx: 0.88, ny: 0.77 };
      frostLevel = state.scene3.shroudComplete ? 0.12 : 0.28;
    } else if (state.scene === 'scene4' || state.scene === 'ending') {
      scene4.render(ctx, state, sceneRect, assets, state.elapsed);
      lanternNorm = { nx: 0.26, ny: 0.78 };
      frostLevel = 0.18;
    }

    const lanternPos = normToScreen(sceneRect, lanternNorm.nx, lanternNorm.ny);
    atmo.renderOverlay(ctx, viewW, viewH, lanternPos, lanternWarmth, frostLevel);
    ctx.restore();

    if (fadeAlpha > 0.01) {
      ctx.fillStyle = `rgba(4, 4, 6, ${fadeAlpha})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }
  };

  // Expose deterministic handle for automated verification
  window.game = {
    state,
    sim(seconds: number) {
      const steps = Math.max(1, Math.round(seconds * 60));
      const dt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        stepSimulation(dt);
      }
      renderFrame();
    },
    pause() {
      state.paused = true;
    },
    resume() {
      state.paused = false;
    },
    startGame,
    skipToScene(scene: SceneId) {
      if (scene !== 'title') {
        state.inventory.journalRead = true;
        state.inventory.key = true;
        state.inventory.salt = true;
        state.inventory.chalk = true;
        state.inventory.lantern = true;
      }
      transitionTo(scene);
      renderFrame();
    },
  };

  // Load fonts, visual assets, and audio in parallel
  await Promise.all([
    document.fonts.ready.catch(() => undefined),
    loadAssets().then((bank) => {
      assets = bank;
    }),
    audio.init().catch(() => undefined),
  ]);

  let lastTime = performance.now();
  const loop = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    stepSimulation(dt);
    renderFrame();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

boot().catch((err) => {
  console.error('Boot error:', err);
});
