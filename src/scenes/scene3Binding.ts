import { normToScreen } from '../assets';
import type { AssetBank } from '../assets';
import type { AtmosphereSystem } from '../atmosphere';
import type { GameAudio } from '../audio';
import type { GameState, PointerInfo, SceneRect } from '../types';
import type { UIController } from '../ui';

const CHAIN_PATHS: { yLeft: number; yRight: number }[] = [
  { yLeft: 0.31, yRight: 0.41 },
  { yLeft: 0.47, yRight: 0.44 },
  { yLeft: 0.58, yRight: 0.54 },
];

const PADLOCK_POS: [number, number][] = [
  [0.495, 0.36],
  [0.535, 0.46],
  [0.47, 0.565],
];

const LOCK_NX = 0.50;
const LOCK_NY = 0.72;

export class Scene3Binding {
  private draggingShroud = false;
  private draggingChain = false;
  private turningKey = false;

  update(
    dt: number,
    state: GameState,
    pointer: PointerInfo,
    rect: SceneRect,
    audio: GameAudio,
    ui: UIController,
    atmo: AtmosphereSystem
  ): void {
    const s3 = state.scene3;

    // Spectral whispers grow louder near the uncovered mirror
    if (!s3.shroudComplete && !state.modalOpen) {
      s3.whisperTimer -= dt;
      if (s3.whisperTimer <= 0) {
        s3.whisperTimer = 4.2 + Math.random() * 2.8;
        audio.play('whisper', 0.85, 0.08, 1200);
      }
    }

    if (state.modalOpen) return;

    // Phase 3A: Heave the heavy crimson velvet shroud up and over the obsidian arch
    if (!s3.shroudComplete) {
      if (pointer.justDown) {
        const nearPile = Math.hypot(pointer.nx - 0.22, pointer.ny - 0.72) < 0.16;
        const nearMirror = pointer.nx > 0.34 && pointer.nx < 0.66 && pointer.ny > 0.18 && pointer.ny < 0.82;
        if (nearPile || nearMirror) {
          this.draggingShroud = true;
        }
      }
      if (this.draggingShroud && pointer.down) {
        const lift = Math.max(0, -pointer.dy * 0.0042) + Math.max(0, pointer.dx * 0.0028);
        if (lift > 0.002) {
          s3.shroudProgress = Math.min(1, s3.shroudProgress + lift);
          audio.play('velvetHeave', 0.65, 0.08, 420);
        }
        // Also allow dragging directly onto the top of the mirror arch
        if (pointer.nx > 0.38 && pointer.nx < 0.62 && pointer.ny < 0.34) {
          s3.shroudProgress = Math.min(1, s3.shroudProgress + dt * 1.45);
        }
        if (s3.shroudProgress >= 0.98) {
          s3.shroudProgress = 1;
          s3.shroudComplete = true;
          this.draggingShroud = false;
          state.score += 200;
          audio.play('velvetHeave', 0.92);
          atmo.triggerShake(6);
          const mp = normToScreen(rect, 0.5, 0.32);
          atmo.spawnBurst(mp.x, mp.y, 24, '#c23645', 'spark', 95);
          ui.showToast('Crimson velvet blinds the obsidian glass! The whispers dull to a muffled hum. Now coil the iron chains.');
        }
      }
      if (pointer.justUp) {
        this.draggingShroud = false;
      }
      return;
    }

    // Phase 3B: Drag and coil 3 heavy rusted iron chains across the shrouded frame
    if (s3.chainsCoiled < 3) {
      const curPath = CHAIN_PATHS[s3.chainsCoiled];
      if (pointer.justDown) {
        if (pointer.nx > 0.28 && pointer.nx < 0.72 && Math.abs(pointer.ny - curPath.yLeft) < 0.18) {
          this.draggingChain = true;
        }
      }
      if (this.draggingChain && pointer.down) {
        const pull = Math.abs(pointer.dx) * 0.0052 + Math.abs(pointer.dy) * 0.0018;
        if (pull > 0.003) {
          s3.chainDragProgress = Math.min(1, s3.chainDragProgress + pull);
          audio.play('chainClank', 0.7, 0.1, 260);
        }
        if (s3.chainDragProgress >= 0.95) {
          s3.chainsCoiled++;
          s3.chainDragProgress = 0;
          this.draggingChain = false;
          state.score += 120;
          audio.play('chainClank', 0.95);
          atmo.triggerShake(7);
          const cp = normToScreen(rect, 0.5, (curPath.yLeft + curPath.yRight) * 0.5);
          atmo.spawnBurst(cp.x, cp.y, 18, '#d4a853', 'spark', 85);
          if (s3.chainsCoiled === 3) {
            ui.showToast('All three cold-iron chains are drawn taut! Snap the three combination padlocks shut.');
          } else {
            ui.showToast(`Iron chain ${s3.chainsCoiled} of 3 coiled around the frame.`);
          }
        }
      }
      if (pointer.justUp) {
        this.draggingChain = false;
      }
      return;
    }

    // Phase 3C: Snap the 3 combination padlocks (Click, click, click)
    if (s3.padlocksSnapped.some((p) => !p)) {
      if (pointer.justDown) {
        for (let i = 0; i < 3; i++) {
          if (s3.padlocksSnapped[i]) continue;
          const [px, py] = PADLOCK_POS[i];
          if (Math.hypot(pointer.nx - px, pointer.ny - py) < 0.075) {
            s3.padlocksSnapped[i] = true;
            state.score += 90;
            audio.play('padlockSnap', 0.95, 0.04, 60);
            atmo.triggerShake(4);
            const sp = normToScreen(rect, px, py);
            atmo.spawnBurst(sp.x, sp.y, 20, '#f5cc6b', 'spark', 90);
            const snapped = s3.padlocksSnapped.filter(Boolean).length;
            if (snapped === 3) {
              ui.showToast('Click, click, click! Now insert and turn the Serpentine Key in the lower anchor lock.');
            } else {
              ui.showToast(`Padlock ${snapped} of 3 snapped shut.`);
            }
            break;
          }
        }
      }
      return;
    }

    // Phase 3D: The Final Turn — insert and turn the serpentine brass key at the anchor lock
    if (!s3.bindingComplete) {
      if (pointer.justDown && Math.hypot(pointer.nx - LOCK_NX, pointer.ny - LOCK_NY) < 0.11) {
        const kp = normToScreen(rect, LOCK_NX, LOCK_NY);
        if (!s3.keyInserted) {
          s3.keyInserted = true;
          s3.keyTurnProgress = Math.max(s3.keyTurnProgress, 0.15);
          audio.play('keyHum', 0.85);
          atmo.spawnBurst(kp.x, kp.y, 12, '#f5cc6b', 'spark', 75);
          ui.showToast('Serpentine Key seated! Hold or click again to turn the anchor lock.');
        } else {
          // Each click also ratchets the key forward so repeated clicks work as well as holding
          s3.keyTurnProgress = Math.min(1, s3.keyTurnProgress + 0.34);
          audio.play('keyTurn', 0.82, 0.04, 120);
          atmo.spawnBurst(kp.x, kp.y, 10, '#f5cc6b', 'spark', 70);
        }
        this.turningKey = true;
      }
      if (this.turningKey && pointer.down) {
        s3.keyTurnProgress = Math.min(1, s3.keyTurnProgress + dt * 1.25 + Math.hypot(pointer.dx, pointer.dy) * 0.004);
        audio.play('keyTurn', 0.72, 0.04, 420);
      }
      if (s3.keyTurnProgress >= 1) {
        s3.keyTurnProgress = 1;
        s3.bindingComplete = true;
        this.turningKey = false;
        state.score += 250;
        audio.play('wardChime', 0.95);
        atmo.triggerShake(10);
        const kp = normToScreen(rect, LOCK_NX, LOCK_NY);
        atmo.spawnBurst(kp.x, kp.y, 38, '#f7d272', 'spark', 140);
        atmo.spawnBurst(kp.x, kp.y, 26, '#c084fc', 'spark', 120);
        ui.showToast('A deep iron resonance grounds the mirror! Retreat to the heavy attic door.');
      }
      if (pointer.justUp) {
        this.turningKey = false;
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
    ctx.drawImage(assets.bgScene3, rect.x, rect.y, rect.w, rect.h);
    const s3 = state.scene3;

    // 1. Rippling black mercury & fleeting grey City of Whispering Mist before shroud covers it
    if (!s3.shroudComplete) {
      const ml = rect.x + 0.425 * rect.w;
      const mt = rect.y + 0.21 * rect.h;
      const mw = 0.15 * rect.w;
      const mh = 0.56 * rect.h;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(ml, mt, mw, mh, [mw * 0.5, mw * 0.5, 6, 6]);
      ctx.clip();

      // Liquid black-mercury ripples
      for (let i = 0; i < 6; i++) {
        const yOff = mt + ((time * 28 + i * mh * 0.18) % mh);
        ctx.strokeStyle = `rgba(195, 178, 226, ${0.18 + Math.sin(time * 2 + i) * 0.08})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ml, yOff);
        ctx.bezierCurveTo(
          ml + mw * 0.33,
          yOff + Math.sin(time * 3 + i) * 14,
          ml + mw * 0.66,
          yOff - Math.cos(time * 2.5 + i) * 14,
          ml + mw,
          yOff
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Crimson Velvet Shroud (folded at bottom-left, sweeping up and over the arch)
    const shroudW = rect.w * 0.28;
    const shroudH = rect.h * 0.74;
    const startX = rect.x + 0.20 * rect.w;
    const startY = rect.y + 0.73 * rect.h;
    const endX = rect.x + 0.50 * rect.w;
    const endY = rect.y + 0.48 * rect.h;

    const p = s3.shroudProgress;
    const curX = startX + (endX - startX) * p;
    const curY = startY + (endY - startY) * p - Math.sin(p * Math.PI) * rect.h * 0.12;
    const curW = shroudW * (0.52 + 0.48 * p);
    const curH = shroudH * (0.36 + 0.64 * p);

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 22;
    ctx.drawImage(assets.spriteShroud, curX - curW * 0.5, curY - curH * 0.5, curW, curH);
    ctx.restore();

    if (!s3.shroudComplete) {
      // Animated upward drag arrow guide
      const ax = rect.x + 0.26 * rect.w;
      const ay = rect.y + 0.62 * rect.h;
      const bx = rect.x + 0.46 * rect.w;
      const by = rect.y + 0.25 * rect.h;
      ctx.save();
      ctx.strokeStyle = `rgba(235, 192, 108, ${0.55 + Math.sin(time * 4) * 0.25})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(rect.x + 0.28 * rect.w, rect.y + 0.32 * rect.h, bx, by);
      ctx.stroke();
      ctx.restore();
      this.drawPromptPill(ctx, startX, startY - curH * 0.52, 'DRAG CRIMSON SHROUD OVER MIRROR ↑');
    }

    // 3. Heavy Rusted Iron Chains across the shrouded mirror
    if (s3.shroudComplete) {
      for (let i = 0; i < 3; i++) {
        const path = CHAIN_PATHS[i];
        const pL = normToScreen(rect, 0.37, path.yLeft);
        const pR = normToScreen(rect, 0.63, path.yRight);

        if (i < s3.chainsCoiled) {
          this.drawIronChain(ctx, pL.x, pL.y, pR.x, pR.y, 1);
        } else if (i === s3.chainsCoiled) {
          // Highlight guide for next chain
          ctx.save();
          ctx.strokeStyle = `rgba(224, 182, 98, ${0.5 + Math.sin(time * 4) * 0.25})`;
          ctx.lineWidth = 4;
          ctx.setLineDash([9, 9]);
          ctx.beginPath();
          ctx.moveTo(pL.x, pL.y);
          ctx.lineTo(pR.x, pR.y);
          ctx.stroke();
          ctx.restore();

          if (s3.chainDragProgress > 0.02) {
            this.drawIronChain(ctx, pL.x, pL.y, pR.x, pR.y, s3.chainDragProgress);
          }

          this.drawPromptPill(ctx, (pL.x + pR.x) * 0.5, pL.y - 24, `DRAG IRON CHAIN ${i + 1}/3 →`);
        }
      }
    }

    // 4. Three Combination Padlocks
    if (s3.chainsCoiled >= 3) {
      for (let i = 0; i < 3; i++) {
        const [px, py] = PADLOCK_POS[i];
        const pos = normToScreen(rect, px, py);
        const sz = rect.h * 0.095;
        const locked = s3.padlocksSnapped[i];

        ctx.save();
        ctx.globalAlpha = locked ? 1 : 0.72 + Math.sin(time * 4.5 + i) * 0.2;
        if (!locked) {
          ctx.strokeStyle = '#f2c96d';
          ctx.lineWidth = 2.4;
          ctx.shadowColor = '#f2c96d';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, sz * 0.56, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.drawImage(assets.spritePadlock, pos.x - sz * 0.5, pos.y - sz * 0.5, sz, sz);
        ctx.restore();
      }
    }

    // 5. Lower Anchor Lock Escutcheon + Serpentine Orichalcum Key
    if (s3.padlocksSnapped.every(Boolean)) {
      const lp = normToScreen(rect, LOCK_NX, LOCK_NY);
      const r = rect.h * 0.056;
      const pulse = 1 + Math.sin(time * 4.2) * 0.06;

      ctx.save();
      // Forged iron & brass anchoring lock plate
      const plateGrad = ctx.createRadialGradient(lp.x - r * 0.25, lp.y - r * 0.25, r * 0.1, lp.x, lp.y, r * 0.92);
      plateGrad.addColorStop(0, '#5a4427');
      plateGrad.addColorStop(0.55, '#2b2016');
      plateGrad.addColorStop(1, '#120d0a');
      ctx.fillStyle = plateGrad;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(lp.x, lp.y, r * 0.88, 0, Math.PI * 2);
      ctx.fill();

      // Inner brass bezel
      ctx.shadowBlur = 0;
      ctx.strokeStyle = s3.bindingComplete ? '#c084fc' : '#b88b43';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(lp.x, lp.y, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();

      // Gothic keyhole slot in the center of the brass plate
      ctx.fillStyle = '#070506';
      ctx.strokeStyle = 'rgba(242, 201, 109, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(lp.x, lp.y - r * 0.14, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(lp.x - r * 0.08, lp.y - r * 0.02);
      ctx.lineTo(lp.x + r * 0.08, lp.y - r * 0.02);
      ctx.lineTo(lp.x + r * 0.14, lp.y + r * 0.34);
      ctx.lineTo(lp.x - r * 0.14, lp.y + r * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Pulsing outer highlight ring
      ctx.strokeStyle = s3.bindingComplete ? '#c084fc' : '#f2c96d';
      ctx.lineWidth = 3;
      ctx.shadowColor = s3.bindingComplete ? '#a855f7' : '#f2c96d';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(lp.x, lp.y, r * (s3.bindingComplete ? 1.02 : pulse), 0, Math.PI * 2);
      ctx.stroke();

      // Turn progress arc while turning the key
      if (s3.keyInserted && !s3.bindingComplete && s3.keyTurnProgress > 0) {
        ctx.strokeStyle = '#ffe28a';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.shadowColor = '#f7d272';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(
          lp.x,
          lp.y,
          r * 1.16,
          -Math.PI * 0.5,
          -Math.PI * 0.5 + s3.keyTurnProgress * Math.PI * 2
        );
        ctx.stroke();
      }

      // Centered rotating Serpentine Key once inserted
      if (s3.keyInserted || s3.bindingComplete) {
        const kh = rect.h * 0.14;
        const kw = kh * 0.52;
        ctx.save();
        ctx.translate(lp.x, lp.y);
        ctx.rotate(s3.keyTurnProgress * Math.PI * 0.5);
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = 12;
        ctx.drawImage(assets.spriteKey, -kw * 0.5, -kh * 0.5, kw, kh);
        ctx.restore();
      }
      ctx.restore();

      // Persistent high-contrast prompt pill above the keyhole
      const promptY = lp.y - r * 1.35 - 16;
      if (s3.bindingComplete) {
        this.drawPromptPill(ctx, lp.x, promptY, 'MIRROR ANCHORED ✓', '#e9d5ff', 'rgba(192, 132, 252, 0.8)');
      } else if (s3.keyInserted) {
        const pct = Math.min(99, Math.round(s3.keyTurnProgress * 100));
        this.drawPromptPill(ctx, lp.x, promptY, `HOLD OR CLICK TO TURN KEY (${pct}%)`);
      } else {
        this.drawPromptPill(ctx, lp.x, promptY, 'CLICK TO INSERT & TURN SERPENTINE KEY');
      }
    }
  }

  private drawPromptPill(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    label: string,
    textColor = '#f7e5bc',
    borderColor = 'rgba(212, 168, 83, 0.72)'
  ): void {
    ctx.save();
    ctx.font = '700 13px Spectral, Georgia, serif';
    const w = ctx.measureText(label).width + 22;
    const h = 28;
    const viewW = ctx.canvas.clientWidth || 1280;
    const viewH = ctx.canvas.clientHeight || 720;
    const bx = Math.max(12, Math.min(viewW - w - 12, x - w * 0.5));
    const by = Math.max(64, Math.min(viewH - h - 76, y - h * 0.5));

    ctx.fillStyle = 'rgba(12, 10, 10, 0.90)';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.2;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.roundRect(bx, by, w, h, 3);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, bx + w * 0.5, by + h * 0.5 + 1);
    ctx.restore();
  }

  private drawIronChain(
    ctx: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    progress: number
  ): void {
    const links = 15;
    const count = Math.max(1, Math.floor(links * progress));
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 8;
    for (let i = 0; i < count; i++) {
      const t = i / (links - 1);
      const x = x0 + (x1 - x0) * t;
      const sag = Math.sin(t * Math.PI) * 16;
      const y = y0 + (y1 - y0) * t + sag;
      const angle = Math.atan2(y1 - y0, x1 - x0) + (i % 2 === 0 ? 0.18 : -0.18);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.strokeStyle = i % 2 === 0 ? '#5c4b41' : '#7b6557';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(218, 178, 130, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, -1, 10, 4, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
}
