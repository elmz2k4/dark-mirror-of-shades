import { normToScreen } from '../assets';
import type { AssetBank } from '../assets';
import type { AtmosphereSystem } from '../atmosphere';
import type { GameAudio } from '../audio';
import type { GameState, PointerInfo, SceneRect } from '../types';
import type { UIController } from '../ui';

interface DeskHotspot {
  id: 'journal' | 'key' | 'compass' | 'watch' | 'salt' | 'chalk' | 'lantern' | 'mirror';
  label: string;
  nx: number;
  ny: number;
  r: number; // normalized radius
}

const HOTSPOTS: DeskHotspot[] = [
  { id: 'key', label: 'Serpentine Orichalcum Key', nx: 0.485, ny: 0.75, r: 0.055 },
  { id: 'journal', label: 'Voyages & Esoterica (1888–1894)', nx: 0.43, ny: 0.76, r: 0.085 },
  { id: 'compass', label: 'Brass Compass', nx: 0.695, ny: 0.695, r: 0.045 },
  { id: 'watch', label: 'Pocket Watch', nx: 0.768, ny: 0.805, r: 0.045 },
  { id: 'salt', label: 'Consecrated Sea Salt', nx: 0.84, ny: 0.765, r: 0.058 },
  { id: 'chalk', label: 'Silver-Nitrate Chalk Pouch', nx: 0.235, ny: 0.77, r: 0.062 },
  { id: 'lantern', label: 'Brass Oil Lantern', nx: 0.765, ny: 0.56, r: 0.075 },
  { id: 'mirror', label: 'Approach the Mirror', nx: 0.51, ny: 0.36, r: 0.095 },
];

export class Scene1Desk {
  private hoveredId: DeskHotspot['id'] | null = null;
  private tickTimer = 2.4;

  isReadyToAdvance(state: GameState): boolean {
    const inv = state.inventory;
    return inv.journalRead && inv.key && inv.salt && inv.chalk && inv.lantern;
  }

  private isHotspotActive(state: GameState, id: DeskHotspot['id']): boolean {
    const inv = state.inventory;
    if (id === 'key') return !inv.key;
    if (id === 'salt') return !inv.salt;
    if (id === 'chalk') return !inv.chalk;
    if (id === 'lantern') return !inv.lantern;
    if (id === 'mirror') return this.isReadyToAdvance(state);
    return true;
  }

  update(
    dt: number,
    state: GameState,
    pointer: PointerInfo,
    rect: SceneRect,
    audio: GameAudio,
    ui: UIController,
    atmo: AtmosphereSystem,
    onAdvance: () => void
  ): void {
    // Subtle backward pocket-watch tick ambience
    this.tickTimer -= dt;
    if (this.tickTimer <= 0) {
      this.tickTimer = 3.2 + Math.random() * 1.4;
      audio.play('watchTick', 0.22, 0.05, 800);
    }

    if (state.modalOpen) {
      this.hoveredId = null;
      return;
    }

    // Check hovered hotspot (prioritize key before journal so key is easy to grab)
    this.hoveredId = null;
    for (const hs of HOTSPOTS) {
      if (!this.isHotspotActive(state, hs.id)) continue;
      const dx = pointer.nx - hs.nx;
      const dy = (pointer.ny - hs.ny) * (rect.h / Math.max(1, rect.w));
      if (Math.hypot(dx, dy) <= hs.r) {
        this.hoveredId = hs.id;
        break;
      }
    }

    if (pointer.justDown && this.hoveredId) {
      const hs = HOTSPOTS.find((h) => h.id === this.hoveredId)!;
      const pos = normToScreen(rect, hs.nx, hs.ny);

      switch (hs.id) {
        case 'journal':
          ui.openJournalModal();
          state.score += 50;
          break;
        case 'key':
          ui.openKeyInspectModal(() => {
            state.inventory.key = true;
            state.score += 100;
            audio.play('pickup', 0.85);
            atmo.spawnBurst(pos.x, pos.y, 18, '#f0c869', 'spark', 75);
            ui.showToast('Picked up the Serpentine Orichalcum Key. Its pre-Sumerian glyphs hum softly.');
          });
          break;
        case 'compass':
          ui.openCompassModal();
          state.score += 40;
          break;
        case 'watch':
          ui.openPocketWatchModal();
          state.score += 40;
          break;
        case 'salt':
          state.inventory.salt = true;
          state.score += 80;
          audio.play('saltHiss', 0.75);
          atmo.spawnBurst(pos.x, pos.y, 20, '#e8f4ff', 'salt', 85);
          ui.showToast('Collected the bowl of consecrated sea salt.');
          break;
        case 'chalk':
          state.inventory.chalk = true;
          state.score += 80;
          audio.play('pickup', 0.85);
          atmo.spawnBurst(pos.x, pos.y, 16, '#dbe8f5', 'salt', 70);
          ui.showToast('Took the leather pouch of silver-nitrate chalk.');
          break;
        case 'lantern':
          state.inventory.lantern = true;
          state.score += 80;
          audio.play('bellows', 0.65);
          atmo.spawnBurst(pos.x, pos.y, 18, '#ffb852', 'spark', 80);
          ui.showToast('Readied the brass oil lantern against the creeping frost.');
          break;
        case 'mirror':
          audio.play('whisper', 0.65);
          onAdvance();
          break;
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
    // Draw Scene 1 background (uploaded workstation POV)
    ctx.drawImage(assets.bgScene1, rect.x, rect.y, rect.w, rect.h);

    // Hide the Serpentine Key from the open journal once collected into inventory
    if (state.inventory.key) {
      ctx.drawImage(
        assets.patchScene1Key,
        rect.x + 0.401786 * rect.w,
        rect.y + 0.644841 * rect.h,
        0.145833 * rect.w,
        0.230159 * rect.h
      );
    }

    // Hide the consecrated sea salt bowl from the desk once collected
    if (state.inventory.salt) {
      ctx.drawImage(
        assets.patchScene1Salt,
        rect.x + 0.761533 * rect.w,
        rect.y + 0.671296 * rect.h,
        0.164062 * rect.w,
        0.216931 * rect.h
      );
    }

    // Draw the Chalk Pouch sprite on the left wooden desk edge until collected
    if (!state.inventory.chalk) {
      const cp = normToScreen(rect, 0.235, 0.77);
      const sz = rect.h * 0.175;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 18;
      ctx.drawImage(assets.spriteChalk, cp.x - sz * 0.5, cp.y - sz * 0.5, sz, sz);
      ctx.restore();
    }

    // Subtle shimmering violet portal glow on the distant mirror
    const mp = normToScreen(rect, 0.515, 0.39);
    const pulse = 0.7 + Math.sin(time * 2.6) * 0.3;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const mg = ctx.createRadialGradient(mp.x, mp.y, 4, mp.x, mp.y, rect.h * 0.14);
    mg.addColorStop(0, `rgba(164, 118, 224, ${0.32 * pulse})`);
    mg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mp.x, mp.y, rect.h * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Draw subtle diegetic brass hotspot beacons
    for (const hs of HOTSPOTS) {
      if (!this.isHotspotActive(state, hs.id)) continue;
      // Don't draw a beacon for already-inspected watch/compass unless hovered
      if (hs.id === 'watch' && state.inventory.watchInspected && this.hoveredId !== 'watch') continue;
      if (hs.id === 'compass' && state.inventory.compassInspected && this.hoveredId !== 'compass') continue;
      if (hs.id === 'journal' && state.inventory.journalRead && this.hoveredId !== 'journal') continue;

      const p = normToScreen(rect, hs.nx, hs.ny);
      const isHover = this.hoveredId === hs.id;
      const ringR = (isHover ? 18 : 13) + Math.sin(time * 3.4 + hs.nx * 10) * 2.2;

      ctx.save();
      ctx.strokeStyle = hs.id === 'mirror' ? 'rgba(218, 174, 255, 0.92)' : 'rgba(232, 188, 102, 0.88)';
      ctx.lineWidth = isHover ? 2.6 : 1.8;
      ctx.shadowColor = hs.id === 'mirror' ? '#b882ff' : '#e5b254';
      ctx.shadowBlur = isHover ? 14 : 8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = isHover ? 'rgba(255, 232, 178, 0.95)' : 'rgba(232, 188, 102, 0.75)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, isHover ? 4.5 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (isHover || hs.id === 'mirror') {
        this.drawLabelPill(ctx, p.x, p.y - ringR - 14, hs.label);
      }
    }
  }

  private drawLabelPill(ctx: CanvasRenderingContext2D, x: number, y: number, text: string): void {
    ctx.save();
    ctx.font = '700 14px Spectral, Georgia, serif';
    const w = ctx.measureText(text).width + 22;
    const h = 28;
    const rx = Math.max(12, Math.min(ctx.canvas.width / (window.devicePixelRatio || 1) - w - 12, x - w * 0.5));
    const ry = Math.max(58, y - h * 0.5);

    ctx.fillStyle = 'rgba(12, 10, 10, 0.88)';
    ctx.strokeStyle = 'rgba(212, 168, 83, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(rx, ry, w, h, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f5e8cb';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, rx + w * 0.5, ry + h * 0.5 + 1);
    ctx.restore();
  }
}
