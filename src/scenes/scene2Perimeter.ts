import { normToScreen } from '../assets';
import type { AssetBank } from '../assets';
import type { AtmosphereSystem } from '../atmosphere';
import type { GameAudio } from '../audio';
import type { GameState, PointerInfo, SceneRect } from '../types';
import type { UIController } from '../ui';

const SALT_COUNT = 32;
const ELLIPSE_CX = 0.49;
const ELLIPSE_CY = 0.605;
const ELLIPSE_RX = 0.265;
const ELLIPSE_RY = 0.140;

interface WardSpec {
  id: 'GED' | 'PAL' | 'DRUX';
  nx: number;
  ny: number;
  points: [number, number][]; // relative -1..1 stroke path
}

const WARD_SPECS: WardSpec[] = [
  {
    id: 'GED',
    nx: 0.355,
    ny: 0.615,
    points: [
      [-0.7, -0.7],
      [0.7, -0.7],
      [0.0, 0.0],
      [0.7, 0.7],
      [-0.7, 0.7],
    ],
  },
  {
    id: 'PAL',
    nx: 0.49,
    ny: 0.650,
    points: [
      [0.0, -0.8],
      [0.75, 0.0],
      [0.0, 0.8],
      [-0.75, 0.0],
      [0.0, -0.8],
    ],
  },
  {
    id: 'DRUX',
    nx: 0.625,
    ny: 0.615,
    points: [
      [-0.7, 0.7],
      [0.0, -0.8],
      [0.7, 0.7],
      [-0.65, -0.15],
      [0.65, -0.15],
    ],
  },
];

export class Scene2Perimeter {
  private whisperTimer = 4.0;
  private activeWardIndex = -1;

  getSaltNodePos(idx: number): { nx: number; ny: number } {
    const a = (idx / SALT_COUNT) * Math.PI * 2;
    return {
      nx: ELLIPSE_CX + Math.cos(a) * ELLIPSE_RX,
      ny: ELLIPSE_CY + Math.sin(a) * ELLIPSE_RY,
    };
  }

  isComplete(state: GameState): boolean {
    return state.scene2.saltComplete && state.scene2.wards.every((w) => w.complete);
  }

  pumpBellows(state: GameState, rect: SceneRect, audio: GameAudio, atmo: AtmosphereSystem, ui: UIController): void {
    state.scene2.lanternWarmth = Math.min(100, state.scene2.lanternWarmth + 26);
    state.scene2.bellowsPumps++;
    audio.play('bellows', 0.85);
    const lp = normToScreen(rect, 0.79, 0.75);
    atmo.spawnBurst(lp.x, lp.y - 12, 16, '#ffc966', 'spark', 90);
    ui.showToast('You pump the bellows—amber flame roars back against the sub-zero chill.', 2.6);
  }

  pourOil(state: GameState, rect: SceneRect, audio: GameAudio, atmo: AtmosphereSystem, ui: UIController): void {
    state.scene2.lanternWarmth = Math.min(100, state.scene2.lanternWarmth + 42);
    state.scene2.oilPours++;
    audio.play('oilPour', 0.85);
    const lp = normToScreen(rect, 0.79, 0.75);
    atmo.spawnBurst(lp.x, lp.y - 8, 22, '#ffae42', 'spark', 105);
    ui.showToast('Bay-laurel oil fills the brass reservoir, driving back the frost.', 2.8);
  }

  update(
    dt: number,
    state: GameState,
    pointer: PointerInfo,
    rect: SceneRect,
    audio: GameAudio,
    ui: UIController,
    atmo: AtmosphereSystem
  ): void {
    const s2 = state.scene2;

    // Sub-zero chill steadily drains lantern warmth while perimeter is incomplete
    if (!this.isComplete(state) && !state.modalOpen) {
      s2.lanternWarmth = Math.max(12, s2.lanternWarmth - dt * 2.6);
      state.player.warmth = s2.lanternWarmth;
    }

    // Spectral whispers grow louder near the mirror
    this.whisperTimer -= dt;
    if (this.whisperTimer <= 0 && !this.isComplete(state)) {
      this.whisperTimer = 6.5 + Math.random() * 4.5;
      audio.play('whisper', 0.55, 0.08, 1200);
    }

    for (const w of s2.wards) {
      if (w.sparkTimer > 0) w.sparkTimer = Math.max(0, w.sparkTimer - dt);
    }

    if (state.modalOpen) return;

    // Clicking the brass lantern directly feeds warmth
    if (pointer.justDown) {
      const dLantern = Math.hypot(pointer.nx - 0.79, pointer.ny - 0.75);
      if (dLantern < 0.085) {
        this.pumpBellows(state, rect, audio, atmo, ui);
        return;
      }
    }

    // Phase 2A: Click/drag to trace the consecrated sea salt circle
    if (!s2.saltComplete && pointer.down) {
      let newlyLit = 0;
      for (let i = 0; i < SALT_COUNT; i++) {
        if (s2.saltNodes[i]) continue;
        const n = this.getSaltNodePos(i);
        const dist = Math.hypot(pointer.nx - n.nx, (pointer.ny - n.ny) * 1.45);
        if (dist < 0.068) {
          s2.saltNodes[i] = true;
          newlyLit++;
          const sp = normToScreen(rect, n.nx, n.ny);
          atmo.spawnBurst(sp.x, sp.y, 4, '#eef7ff', 'salt', 45);
        }
      }
      if (newlyLit > 0) {
        audio.play('saltHiss', 0.65, 0.1, 130);
        const count = s2.saltNodes.filter(Boolean).length;
        if (count >= Math.floor(SALT_COUNT * 0.88)) {
          s2.saltNodes.fill(true);
          s2.saltComplete = true;
          state.score += 200;
          audio.play('wardChime', 0.8);
          atmo.triggerShake(4);
          ui.showToast('The salt circle hisses and locks! Now trace the three Enochian wards: GED, PAL, DRUX.');
        }
      }
    }

    // Phase 2B: Trace the 3 Enochian glyphs (GED, PAL, DRUX) with silver-nitrate chalk
    if (s2.saltComplete && !this.isComplete(state)) {
      if (pointer.justDown) {
        this.activeWardIndex = -1;
        let bestDist = 0.078;
        for (let i = 0; i < WARD_SPECS.length; i++) {
          if (s2.wards[i].complete) continue;
          const ws = WARD_SPECS[i];
          const d = Math.hypot(pointer.nx - ws.nx, pointer.ny - ws.ny);
          if (d < bestDist) {
            bestDist = d;
            this.activeWardIndex = i;
          }
        }
      }

      if (pointer.down && this.activeWardIndex >= 0) {
        const w = s2.wards[this.activeWardIndex];
        const ws = WARD_SPECS[this.activeWardIndex];
        const moveDist = Math.hypot(pointer.dx, pointer.dy);
        const nearWard = Math.hypot(pointer.nx - ws.nx, pointer.ny - ws.ny) < 0.095;
        if (nearWard && (moveDist > 1.2 || pointer.justDown)) {
          w.progress = Math.min(1, w.progress + Math.max(0.055, moveDist * 0.0055));
          audio.play('chalkScrape', 0.62, 0.12, 120);
          const sp = normToScreen(rect, pointer.nx, pointer.ny);
          atmo.spawnBurst(sp.x, sp.y, 2, '#d8b4ff', 'spark', 35);

          if (w.progress >= 1 && !w.complete) {
            w.complete = true;
            w.sparkTimer = 1.6;
            state.score += 150;
            audio.play('wardChime', 0.92, 0.04, 80);
            atmo.triggerShake(5);
            const wp = normToScreen(rect, ws.nx, ws.ny);
            atmo.spawnBurst(wp.x, wp.y, 26, '#f6cf6e', 'spark', 110);
            atmo.spawnBurst(wp.x, wp.y, 22, '#c084fc', 'spark', 95);
            this.activeWardIndex = -1;

            if (this.isComplete(state)) {
              ui.showToast('All three Seals of Solomon pulse with violet fire! The boundary holds.');
            } else {
              ui.showToast(`Ward ${w.id} inscribed—a golden-violet pulse grounds the floorboards.`);
            }
          }
        }
      }

      if (pointer.justUp) {
        this.activeWardIndex = -1;
      }
    }
  }

  render(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    rect: SceneRect,
    assets: AssetBank,
    time: number
  ): void {
    ctx.drawImage(assets.bgScene2, rect.x, rect.y, rect.w, rect.h);

    const s2 = state.scene2;
    const cx = rect.x + ELLIPSE_CX * rect.w;
    const cy = rect.y + ELLIPSE_CY * rect.h;
    const rx = ELLIPSE_RX * rect.w;
    const ry = ELLIPSE_RY * rect.h;

    // 1. Faint dashed guide ring before salt is complete
    if (!s2.saltComplete) {
      ctx.save();
      ctx.strokeStyle = `rgba(210, 232, 248, ${0.32 + Math.sin(time * 3) * 0.12})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 10]);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Render poured consecrated sea salt nodes + glowing segments
    ctx.save();
    for (let i = 0; i < SALT_COUNT; i++) {
      if (!s2.saltNodes[i]) continue;
      const a = this.getSaltNodePos(i);
      const b = this.getSaltNodePos((i + 1) % SALT_COUNT);
      const pa = normToScreen(rect, a.nx, a.ny);
      const pb = normToScreen(rect, b.nx, b.ny);

      if (s2.saltNodes[(i + 1) % SALT_COUNT]) {
        ctx.strokeStyle = s2.saltComplete ? 'rgba(235, 246, 255, 0.92)' : 'rgba(225, 240, 252, 0.85)';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.shadowColor = s2.saltComplete ? '#b492ff' : '#d8eeff';
        ctx.shadowBlur = s2.saltComplete ? 14 : 6;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(240, 248, 255, 0.9)';
        ctx.beginPath();
        ctx.arc(pa.x, pa.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // 3. Render the Three Enochian Wards (GED, PAL, DRUX) once salt ring is complete
    if (s2.saltComplete) {
      for (let i = 0; i < WARD_SPECS.length; i++) {
        const ws = WARD_SPECS[i];
        const w = s2.wards[i];
        const center = normToScreen(rect, ws.nx, ws.ny);
        const rad = rect.h * 0.056;

        ctx.save();
        // Outer circle medallion
        ctx.strokeStyle = w.complete
          ? 'rgba(196, 138, 255, 0.95)'
          : `rgba(218, 180, 104, ${0.55 + Math.sin(time * 3.5 + i) * 0.25})`;
        ctx.lineWidth = w.complete ? 3.2 : 2;
        ctx.shadowColor = w.complete ? '#a855f7' : '#d4a853';
        ctx.shadowBlur = w.complete ? 18 : 8;
        ctx.beginPath();
        ctx.ellipse(center.x, center.y, rad * 1.15, rad * 0.72, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Faint trace guide
        ctx.strokeStyle = 'rgba(235, 224, 198, 0.34)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ws.points.forEach(([px, py], idx) => {
          const sx = center.x + px * rad * 0.78;
          const sy = center.y + py * rad * 0.48;
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.stroke();

        // Traced glowing chalk stroke
        if (w.progress > 0.02) {
          const totalSegs = ws.points.length - 1;
          const exact = w.progress * totalSegs;
          ctx.strokeStyle = w.complete ? '#f7d87c' : '#e8dcff';
          ctx.lineWidth = w.complete ? 4.5 : 4;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.shadowColor = w.complete ? '#c084fc' : '#ffffff';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          for (let s = 0; s < totalSegs; s++) {
            const segT = Math.max(0, Math.min(1, exact - s));
            if (segT <= 0) break;
            const [x0, y0] = ws.points[s];
            const [x1, y1] = ws.points[s + 1];
            const sx0 = center.x + x0 * rad * 0.78;
            const sy0 = center.y + y0 * rad * 0.48;
            const sx1 = center.x + (x0 + (x1 - x0) * segT) * rad * 0.78;
            const sy1 = center.y + (y0 + (y1 - y0) * segT) * rad * 0.48;
            if (s === 0) ctx.moveTo(sx0, sy0);
            ctx.lineTo(sx1, sy1);
          }
          ctx.stroke();
        }

        // Ward name label underneath
        ctx.font = '700 14px Spectral, Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = w.complete ? '#f6d884' : '#e8dcc0';
        ctx.shadowColor = '#000';
        ctx.shadowBlur = 6;
        ctx.fillText(w.complete ? `${ws.id} ✓` : `TRACE ${ws.id}`, center.x, center.y + rad * 0.96);
        ctx.restore();
      }
    }

    // 4. Lantern interaction prompt if warmth drops below 55%
    if (s2.lanternWarmth < 55 && !this.isComplete(state)) {
      const lp = normToScreen(rect, 0.79, 0.62);
      ctx.save();
      ctx.font = '700 14px Spectral, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffcf70';
      ctx.shadowColor = '#000';
      ctx.shadowBlur = 8;
      ctx.fillText('FLAME FADING — FEED LANTERN', lp.x, lp.y);
      ctx.restore();
    }
  }
}
