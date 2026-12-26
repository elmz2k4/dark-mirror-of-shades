import { normToScreen } from '../assets';
import type { AssetBank } from '../assets';
import type { AtmosphereSystem } from '../atmosphere';
import type { GameAudio } from '../audio';
import type { GameState, PointerInfo, SceneRect } from '../types';
import type { UIController } from '../ui';

const BOLT_Y = [0.36, 0.62];

export class Scene4Seal {
  private draggingDoor = false;
  private draggingBolt = -1;

  update(
    dt: number,
    state: GameState,
    pointer: PointerInfo,
    rect: SceneRect,
    audio: GameAudio,
    ui: UIController,
    atmo: AtmosphereSystem,
    onFinish: () => void
  ): void {
    void dt;
    const s4 = state.scene4;
    if (state.modalOpen) return;

    // Step 4A: Slam the heavy iron-banded timber door shut
    if (!s4.doorClosed) {
      if (pointer.justDown && pointer.nx > 0.33 && pointer.nx < 0.68 && pointer.ny > 0.22 && pointer.ny < 0.80) {
        this.draggingDoor = true;
      }
      if (this.draggingDoor && pointer.down) {
        const push = Math.max(0, pointer.dx * 0.0065);
        s4.doorDragProgress = Math.min(1, s4.doorDragProgress + push);
        if (s4.doorDragProgress >= 0.88) {
          this.slamDoor(state, rect, audio, atmo, ui);
        }
      }
      if (pointer.justUp && this.draggingDoor) {
        // Also allow a crisp click on the open door to slam it shut
        if (s4.doorDragProgress < 0.15) {
          this.slamDoor(state, rect, audio, atmo, ui);
        }
        this.draggingDoor = false;
      }
      return;
    }

    // Step 4B: Slide the two heavy iron strap-bolts across the door
    if (!s4.boltsSlid[0] || !s4.boltsSlid[1]) {
      if (pointer.justDown) {
        for (let i = 0; i < 2; i++) {
          if (s4.boltsSlid[i]) continue;
          if (pointer.nx > 0.48 && pointer.nx < 0.70 && Math.abs(pointer.ny - BOLT_Y[i]) < 0.095) {
            this.draggingBolt = i;
            break;
          }
        }
      }
      if (this.draggingBolt >= 0 && pointer.down) {
        const i = this.draggingBolt;
        const slide = Math.max(0, pointer.dx * 0.009);
        s4.boltDragProgress[i] = Math.min(1, s4.boltDragProgress[i] + slide);
        if (slide > 0.01) audio.play('boltSlide', 0.55, 0.05, 300);
        if (s4.boltDragProgress[i] >= 0.88) {
          this.lockBolt(i, state, rect, audio, atmo, ui);
          this.draggingBolt = -1;
        }
      }
      if (pointer.justUp && this.draggingBolt >= 0) {
        const i = this.draggingBolt;
        if (s4.boltDragProgress[i] < 0.15) {
          this.lockBolt(i, state, rect, audio, atmo, ui);
        }
        this.draggingBolt = -1;
      }
      return;
    }

    // Step 4C: Put journal & serpentine key into the leather briefcase & spin the 3-combination lock
    if (!s4.briefcaseLocked) {
      if (pointer.justDown && Math.hypot(pointer.nx - 0.81, pointer.ny - 0.58) < 0.14) {
        s4.recordsPacked = true;
        audio.play('pickup', 0.8);
        ui.openBriefcaseModal(() => {
          s4.briefcaseLocked = true;
          state.score += 200;
          const bp = normToScreen(rect, 0.81, 0.58);
          atmo.spawnBurst(bp.x, bp.y, 20, '#f2c96d', 'spark', 85);
          ui.showToast('The journal and key are locked away. Pick up your brass lantern to depart.');
        });
      }
      return;
    }

    // Step 4D: Pick up the brass lantern and turn to the staircase
    if (!s4.lanternPickedUp) {
      if (pointer.justDown && Math.hypot(pointer.nx - 0.265, pointer.ny - 0.73) < 0.13) {
        s4.lanternPickedUp = true;
        state.score += 250;
        audio.play('pickup', 0.88);
        audio.play('watchTick', 0.7);
        ui.showToast('You lift the brass lantern and descend into the winter fog...');
        onFinish();
      }
    }
  }

  private slamDoor(
    state: GameState,
    rect: SceneRect,
    audio: GameAudio,
    atmo: AtmosphereSystem,
    ui: UIController
  ): void {
    state.scene4.doorClosed = true;
    state.scene4.doorDragProgress = 1;
    state.score += 120;
    audio.play('doorSlam', 0.98);
    atmo.triggerShake(11);
    const dp = normToScreen(rect, 0.58, 0.50);
    atmo.spawnBurst(dp.x, dp.y, 24, '#cbd5e1', 'salt', 110);
    ui.showToast('The heavy iron-banded timber door slams shut! Slide both iron strap-bolts into place.');
  }

  private lockBolt(
    idx: number,
    state: GameState,
    rect: SceneRect,
    audio: GameAudio,
    atmo: AtmosphereSystem,
    ui: UIController
  ): void {
    state.scene4.boltsSlid[idx] = true;
    state.scene4.boltDragProgress[idx] = 1;
    state.score += 100;
    audio.play('boltSlide', 0.95);
    atmo.triggerShake(5);
    const bp = normToScreen(rect, 0.64, BOLT_Y[idx]);
    atmo.spawnBurst(bp.x, bp.y, 16, '#f0c467', 'spark', 75);
    if (state.scene4.boltsSlid[0] && state.scene4.boltsSlid[1]) {
      ui.showToast('The attic is bolted shut. Now seal the journal and serpentine key inside the leather briefcase.');
    } else {
      ui.showToast('Iron strap-bolt driven home. Slide the second bolt.');
    }
  }

  render(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    rect: SceneRect,
    assets: AssetBank,
    time: number
  ): void {
    ctx.drawImage(assets.bgScene4, rect.x, rect.y, rect.w, rect.h);
    const s4 = state.scene4;

    // 1. Render closed heavy iron-banded timber door leaf over doorway once slammed (or during drag)
    if (s4.doorClosed || s4.doorDragProgress > 0.04) {
      const doorX = rect.x + 0.505 * rect.w;
      const doorY = rect.y + 0.228 * rect.h;
      const fullW = 0.165 * rect.w;
      const doorH = 0.555 * rect.h;
      const curW = fullW * (s4.doorClosed ? 1 : s4.doorDragProgress);

      ctx.save();
      // Dark weathered timber planks
      const woodGrad = ctx.createLinearGradient(doorX, doorY, doorX + curW, doorY);
      woodGrad.addColorStop(0, '#2a2018');
      woodGrad.addColorStop(0.5, '#3a2c20');
      woodGrad.addColorStop(1, '#231a13');
      ctx.fillStyle = woodGrad;
      ctx.fillRect(doorX, doorY, curW, doorH);

      // Vertical plank seams
      ctx.strokeStyle = 'rgba(10, 7, 5, 0.72)';
      ctx.lineWidth = 2;
      for (let i = 1; i < 4; i++) {
        const px = doorX + (curW * i) / 4;
        ctx.beginPath();
        ctx.moveTo(px, doorY);
        ctx.lineTo(px, doorY + doorH);
        ctx.stroke();
      }

      // Three forged iron cross-bands with rivets
      ctx.fillStyle = '#25262a';
      for (const bandY of [0.18, 0.52, 0.84]) {
        const by = doorY + doorH * bandY;
        ctx.fillRect(doorX, by, curW, 14);
        ctx.fillStyle = '#504b46';
        for (let r = 0; r < 4; r++) {
          ctx.beginPath();
          ctx.arc(doorX + curW * (0.14 + r * 0.24), by + 7, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#25262a';
      }

      ctx.strokeStyle = '#14100d';
      ctx.lineWidth = 4;
      ctx.strokeRect(doorX, doorY, curW, doorH);
      ctx.restore();
    } else {
      // Prompt over the open door
      const dp = normToScreen(rect, 0.44, 0.48);
      this.drawBeacon(ctx, dp.x, dp.y, 'SLAM DOOR SHUT →', time);
    }

    // 2. Heavy forged iron strap-bolts on the closed door
    if (s4.doorClosed) {
      for (let i = 0; i < 2; i++) {
        const locked = s4.boltsSlid[i];
        const prog = locked ? 1 : s4.boltDragProgress[i];
        const base = normToScreen(rect, 0.54, BOLT_Y[i]);
        const slidePx = prog * rect.w * 0.09;

        ctx.save();
        // Bracket track
        ctx.fillStyle = '#18181b';
        ctx.strokeStyle = locked ? '#d4a853' : '#6c665f';
        ctx.lineWidth = 2;
        ctx.fillRect(base.x - 10, base.y - 10, rect.w * 0.14, 20);
        ctx.strokeRect(base.x - 10, base.y - 10, rect.w * 0.14, 20);

        // Sliding iron bar
        ctx.fillStyle = locked ? '#7c6b53' : '#535760';
        ctx.fillRect(base.x - 6 + slidePx, base.y - 6, rect.w * 0.08, 12);
        // Handle knob
        ctx.fillStyle = locked ? '#e5ba62' : '#c79a4b';
        ctx.beginPath();
        ctx.arc(base.x + 10 + slidePx, base.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (!locked) {
          this.drawBeacon(ctx, base.x + rect.w * 0.05, base.y - 24, `SLIDE BOLT ${i + 1} →`, time);
        }
      }
    }

    // 3. Briefcase beacon after both bolts are slid
    if (s4.boltsSlid[0] && s4.boltsSlid[1] && !s4.briefcaseLocked) {
      const bp = normToScreen(rect, 0.81, 0.55);
      this.drawBeacon(ctx, bp.x, bp.y, 'PACK & LOCK BRIEFCASE', time);
    }

    // 4. Lantern beacon after briefcase is locked
    if (s4.briefcaseLocked && !s4.lanternPickedUp) {
      const lp = normToScreen(rect, 0.265, 0.67);
      this.drawBeacon(ctx, lp.x, lp.y, 'TAKE LANTERN & DEPART', time);
    }
  }

  private drawBeacon(ctx: CanvasRenderingContext2D, x: number, y: number, label: string, time: number): void {
    ctx.save();
    const r = 13 + Math.sin(time * 3.8) * 2.5;
    ctx.strokeStyle = 'rgba(232, 188, 102, 0.92)';
    ctx.lineWidth = 2.2;
    ctx.shadowColor = '#e5b254';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.font = '700 13px Spectral, Georgia, serif';
    const w = ctx.measureText(label).width + 20;
    const h = 26;
    const viewW = ctx.canvas.clientWidth || 1280;
    const viewH = ctx.canvas.clientHeight || 720;
    const bx = Math.max(12, Math.min(viewW - w - 12, x - w * 0.5));
    const by = Math.max(64, Math.min(viewH - h - 76, y - r - h - 6));
    ctx.fillStyle = 'rgba(12, 10, 10, 0.88)';
    ctx.strokeStyle = 'rgba(212, 168, 83, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, w, h, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f6e7c5';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, bx + w * 0.5, by + h * 0.5 + 1);
    ctx.restore();
  }
}
