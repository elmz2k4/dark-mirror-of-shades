import type { GameAudio } from './audio';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'snow' | 'spark' | 'salt' | 'ember' | 'mist';
}

interface ShadowPhantom {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  height: number;
  alpha: number;
  timer: number;
  duration: number;
}

export class AtmosphereSystem {
  particles: Particle[] = [];
  shakeMag = 0;
  flicker = 1;
  lightningFlash = 0;
  private time = 0;
  private nextPhantomIn = 8.5;
  private nextLightningIn = 14;
  private phantom: ShadowPhantom = {
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    height: 220,
    alpha: 0,
    timer: 0,
    duration: 0.9,
  };

  triggerShake(magnitude: number): void {
    this.shakeMag = Math.max(this.shakeMag, magnitude);
  }

  spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    kind: Particle['kind'] = 'spark',
    speed = 90
  ): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 260) this.particles.shift();
      const angle = Math.random() * Math.PI * 2;
      const mag = (0.3 + Math.random() * 0.9) * speed;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag - (kind === 'spark' ? 28 : 8),
        life: 0,
        maxLife: 0.45 + Math.random() * 0.65,
        size: kind === 'salt' ? 2 + Math.random() * 2.5 : 2.5 + Math.random() * 3.5,
        color,
        kind,
      });
    }
  }

  update(dt: number, viewW: number, viewH: number, frostLevel: number, audio: GameAudio, allowPhantoms: boolean): void {
    this.time += dt;
    this.shakeMag = Math.max(0, this.shakeMag - dt * 28);
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.4);

    // Organic lantern candlelight flicker
    let baseFlicker =
      0.92 +
      Math.sin(this.time * 7.3) * 0.04 +
      Math.sin(this.time * 17.1) * 0.025 +
      Math.sin(this.time * 29.7) * 0.015;

    // Periodic shadow shift phantom darting past
    if (allowPhantoms) {
      this.nextPhantomIn -= dt;
      if (this.nextPhantomIn <= 0 && !this.phantom.active) {
        const fromLeft = Math.random() < 0.5;
        this.phantom.active = true;
        this.phantom.timer = 0;
        this.phantom.duration = 0.72 + Math.random() * 0.35;
        this.phantom.x = fromLeft ? -120 : viewW + 120;
        this.phantom.y = viewH * (0.48 + Math.random() * 0.16);
        this.phantom.vx = (fromLeft ? 1 : -1) * (viewW * 1.45);
        this.phantom.height = viewH * (0.42 + Math.random() * 0.18);
        this.nextPhantomIn = 11 + Math.random() * 10;
        audio.play('shadowWhoosh', 0.42, 0.12, 1200);
      }
    }

    if (this.phantom.active) {
      this.phantom.timer += dt;
      this.phantom.x += this.phantom.vx * dt;
      const p = this.phantom.timer / this.phantom.duration;
      this.phantom.alpha = Math.sin(Math.min(1, p) * Math.PI) * 0.52;
      // Candlelight gutters sharply as phantom darts past
      baseFlicker *= 0.62 + Math.sin(this.time * 48) * 0.18;
      if (p >= 1) {
        this.phantom.active = false;
      }
    }
    this.flicker = Math.max(0.35, Math.min(1.12, baseFlicker));

    // Distant winter storm lightning flicker
    this.nextLightningIn -= dt;
    if (this.nextLightningIn <= 0) {
      this.lightningFlash = 0.34;
      this.nextLightningIn = 16 + Math.random() * 18;
    }

    // Ambient drifting frost motes / snow dust
    const targetMotes = Math.floor(24 + frostLevel * 42);
    if (this.particles.length < targetMotes && Math.random() < dt * 16) {
      this.particles.push({
        x: Math.random() * viewW,
        y: -10,
        vx: -14 - Math.random() * 22,
        vy: 16 + Math.random() * 26,
        life: 0,
        maxLife: 4.5 + Math.random() * 4.5,
        size: 1.5 + Math.random() * 2.2,
        color: 'rgba(205, 228, 246, 0.72)',
        kind: 'snow',
      });
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.kind === 'spark') {
        pt.vx *= 0.96;
        pt.vy += 45 * dt;
      } else if (pt.kind === 'salt') {
        pt.vx *= 0.92;
        pt.vy += 90 * dt;
      } else if (pt.kind === 'snow') {
        pt.x += Math.sin(this.time * 1.8 + i) * 8 * dt;
      }
      if (pt.life >= pt.maxLife || pt.y > viewH + 20) {
        this.particles.splice(i, 1);
      }
    }
  }

  renderOverlay(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    lanternScreenPos: { x: number; y: number },
    lanternWarmth: number, // 0..100
    frostLevel: number // 0..1
  ): void {
    // 1. Phantom shadow silhouette darting across the room
    if (this.phantom.active && this.phantom.alpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.phantom.alpha;
      const g = ctx.createRadialGradient(
        this.phantom.x,
        this.phantom.y,
        10,
        this.phantom.x,
        this.phantom.y,
        this.phantom.height * 0.58
      );
      g.addColorStop(0, 'rgba(4, 3, 8, 0.92)');
      g.addColorStop(0.55, 'rgba(8, 6, 16, 0.55)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(
        this.phantom.x,
        this.phantom.y,
        this.phantom.height * 0.24,
        this.phantom.height * 0.58,
        this.phantom.vx > 0 ? 0.14 : -0.14,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();
    }

    // 2. Warm flickering brass lantern radial glow
    const warmthNorm = Math.max(0.18, Math.min(1, lanternWarmth / 100));
    const glowRadius = Math.max(viewW, viewH) * (0.34 + 0.26 * warmthNorm) * this.flicker;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const warmGrad = ctx.createRadialGradient(
      lanternScreenPos.x,
      lanternScreenPos.y,
      6,
      lanternScreenPos.x,
      lanternScreenPos.y,
      glowRadius
    );
    warmGrad.addColorStop(0, `rgba(255, 212, 128, ${0.42 * warmthNorm * this.flicker})`);
    warmGrad.addColorStop(0.38, `rgba(226, 142, 54, ${0.20 * warmthNorm * this.flicker})`);
    warmGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = warmGrad;
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.restore();

    // 3. Storm lightning flash from window side
    if (this.lightningFlash > 0.01) {
      ctx.save();
      const lg = ctx.createRadialGradient(viewW * 0.12, viewH * 0.34, 10, viewW * 0.12, viewH * 0.34, viewW * 0.65);
      lg.addColorStop(0, `rgba(195, 222, 255, ${this.lightningFlash})`);
      lg.addColorStop(1, 'rgba(195, 222, 255, 0)');
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }

    // 4. Chiaroscuro vignette + creeping sub-zero frost border
    const darkness = 0.28 + (1 - warmthNorm) * 0.28 + (1 - this.flicker) * 0.12;
    const vig = ctx.createRadialGradient(
      viewW * 0.5,
      viewH * 0.5,
      Math.min(viewW, viewH) * 0.28,
      viewW * 0.5,
      viewH * 0.5,
      Math.max(viewW, viewH) * 0.72
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, `rgba(4, 5, 10, ${Math.min(0.82, darkness)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, viewW, viewH);

    if (frostLevel > 0.04) {
      const fAlpha = Math.min(0.75, frostLevel * 0.72);
      const frostGrad = ctx.createRadialGradient(
        viewW * 0.5,
        viewH * 0.5,
        Math.min(viewW, viewH) * (0.48 - frostLevel * 0.2),
        viewW * 0.5,
        viewH * 0.5,
        Math.max(viewW, viewH) * 0.68
      );
      frostGrad.addColorStop(0, 'rgba(166, 208, 238, 0)');
      frostGrad.addColorStop(0.7, `rgba(148, 196, 230, ${fAlpha * 0.32})`);
      frostGrad.addColorStop(1, `rgba(188, 226, 250, ${fAlpha})`);
      ctx.fillStyle = frostGrad;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    // 5. Particles
    for (const pt of this.particles) {
      const alpha = Math.max(0, 1 - pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      if (pt.kind === 'spark') {
        ctx.shadowColor = pt.color;
        ctx.shadowBlur = 10;
      }
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
