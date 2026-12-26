import type { GameAudio } from './audio';
import type { GameState, SceneId } from './types';

export interface ModalConfig {
  title: string;
  bodyHtml: string;
  parchment?: boolean;
  visualHtml?: string;
  actions: { label: string; primary?: boolean; onClick: () => void }[];
  onClose?: () => void;
}

export class UIController {
  private titleOverlay = document.getElementById('title-overlay') as HTMLDivElement;
  private endingOverlay = document.getElementById('ending-overlay') as HTMLDivElement;
  private hud = document.getElementById('hud') as HTMLDivElement;
  private sceneTag = document.getElementById('hud-scene-tag') as HTMLDivElement;
  private objectiveText = document.getElementById('hud-objective') as HTMLDivElement;
  private lanternMeter = document.getElementById('lantern-meter') as HTMLDivElement;
  private lanternFill = document.getElementById('lantern-fill') as HTMLDivElement;
  private btnJournal = document.getElementById('btn-journal') as HTMLButtonElement;
  private btnMute = document.getElementById('btn-mute') as HTMLButtonElement;
  private toastEl = document.getElementById('narrative-toast') as HTMLDivElement;
  private satchelBar = document.getElementById('satchel-bar') as HTMLDivElement;
  private ctaRow = document.getElementById('scene-cta-row') as HTMLDivElement;
  private modal = document.getElementById('inspect-modal') as HTMLDivElement;
  private modalBox = document.getElementById('modal-box') as HTMLDivElement;
  private modalTitle = document.getElementById('modal-title') as HTMLHeadingElement;
  private modalVisual = document.getElementById('modal-visual') as HTMLDivElement;
  private modalBody = document.getElementById('modal-body') as HTMLDivElement;
  private modalActions = document.getElementById('modal-actions') as HTMLDivElement;
  private endingNote = document.getElementById('ending-note') as HTMLDivElement;

  private toastTimer = 0;
  private modalCloseCb: (() => void) | null = null;
  private watchAnimRaf = 0;
  private lastCtaKey = '';

  constructor(
    private state: GameState,
    private audio: GameAudio,
    private onStart: () => void,
    private onReplay: () => void,
    private onOpenJournal: () => void
  ) {
    const startBtn = document.getElementById('btn-start') as HTMLButtonElement;
    startBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onStart();
    });
    this.titleOverlay.addEventListener('click', () => {
      if (this.state.scene === 'title') this.onStart();
    });

    this.btnMute.addEventListener('click', () => {
      const muted = this.audio.toggleMute();
      this.btnMute.textContent = muted ? 'Sound: Off' : 'Sound: On';
    });

    this.btnJournal.addEventListener('click', () => {
      this.onOpenJournal();
    });

    document.getElementById('btn-cta-amazon')?.addEventListener('click', () => {
      this.audio.play('page', 0.65);
      this.endingNote.textContent =
        'Search "The Dark Mirror of Shades" on Amazon / Kindle Direct Publishing to continue Julian Blackwood’s story.';
      window.open('https://link.amazon/B09IygqbS', '_blank', 'noopener,noreferrer');
    });

    document.getElementById('btn-cta-site')?.addEventListener('click', () => {
      this.audio.play('page', 0.65);
      this.endingNote.textContent =
        'Visit patrickbarberwritings.com for chapters, lore notes, and upcoming releases.';
      window.open('https://patrickbarberwritings.com', '_blank', 'noopener,noreferrer');
    });

    document.getElementById('btn-replay')?.addEventListener('click', () => {
      this.endingNote.textContent = '';
      this.onReplay();
    });
  }

  showToast(message: string, duration = 4.6): void {
    this.toastEl.textContent = message;
    this.toastEl.classList.add('visible');
    this.toastTimer = duration;
  }

  updateToast(dt: number): void {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toastEl.classList.remove('visible');
      }
    }
  }

  openModal(cfg: ModalConfig): void {
    this.closeModal(false);
    this.state.modalOpen = true;
    this.modalBox.classList.toggle('parchment', Boolean(cfg.parchment));
    this.modalTitle.textContent = cfg.title;
    this.modalVisual.innerHTML = cfg.visualHtml ?? '';
    this.modalBody.innerHTML = cfg.bodyHtml;
    this.modalActions.innerHTML = '';
    this.modalCloseCb = cfg.onClose ?? null;

    for (const act of cfg.actions) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = act.primary ? 'gothic-btn' : 'gothic-btn secondary';
      btn.textContent = act.label;
      btn.addEventListener('click', () => act.onClick());
      this.modalActions.appendChild(btn);
    }

    this.modal.classList.remove('hidden');
  }

  closeModal(runCallback = true): void {
    if (this.watchAnimRaf) {
      cancelAnimationFrame(this.watchAnimRaf);
      this.watchAnimRaf = 0;
    }
    this.modal.classList.add('hidden');
    this.state.modalOpen = false;
    if (runCallback && this.modalCloseCb) {
      const cb = this.modalCloseCb;
      this.modalCloseCb = null;
      cb();
    } else {
      this.modalCloseCb = null;
    }
  }

  openJournalModal(): void {
    this.audio.play('page', 0.85);
    this.state.inventory.journalRead = true;
    this.openModal({
      title: 'Voyages & Esoterica (1888–1894)',
      parchment: true,
      bodyHtml: `
        <p style="margin-top:0; font-size:0.92em; opacity:0.8;"><strong>Cape Despair — December 1894</strong><br/>
        Transcribed from the 1612 ledger of Lord George Blackwood:</p>
        <div class="modal-quote">
          “Crimson Velvet to blind the eye, Cold Iron chains to bind the frame, Three Seals of Solomon to ground the threshold.”
        </div>
        <p style="margin-bottom:0;">
          <strong>Perimeter Wards:</strong> Ring the obsidian arch in consecrated sea salt, then inscribe the three Enochian glyphs — <strong>GED</strong>, <strong>PAL</strong>, and <strong>DRUX</strong> — in silver-nitrate chalk. Feed the brass lantern with bay-laurel oil lest the sub-zero glass snuff the flame.
        </p>
      `,
      actions: [
        {
          label: 'Close Journal',
          primary: true,
          onClick: () => {
            this.audio.play('page', 0.65);
            this.closeModal();
          },
        },
      ],
    });
  }

  openPocketWatchModal(): void {
    this.audio.play('watchTick', 0.85);
    this.state.inventory.watchInspected = true;
    this.openModal({
      title: 'Captain’s Brass Pocket Watch',
      visualHtml: `<canvas id="watch-canvas" width="160" height="160" style="width:140px;height:140px;"></canvas>`,
      bodyHtml: `
        <p style="text-align:center; margin:0;">
          The brass casing is rimed with frost. Beneath the cracked crystal, the slender second hand <strong>stutters counter-clockwise</strong>—dragging time backward toward the glass.
        </p>
      `,
      actions: [
        {
          label: 'Put Away',
          primary: true,
          onClick: () => this.closeModal(),
        },
      ],
    });

    const c = document.getElementById('watch-canvas') as HTMLCanvasElement | null;
    if (!c) return;
    const g = c.getContext('2d');
    if (!g) return;
    let angle = -Math.PI / 2;
    let accum = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      accum += dt;
      if (accum >= 0.42) {
        accum = 0;
        angle -= (Math.PI / 30) * (Math.random() < 0.35 ? 2 : 1);
        this.audio.play('watchTick', 0.45, 0.08, 350);
      }
      g.clearRect(0, 0, 160, 160);
      g.save();
      g.translate(80, 80);
      g.fillStyle = '#2b2014';
      g.beginPath();
      g.arc(0, 0, 72, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#d4a853';
      g.lineWidth = 6;
      g.stroke();

      g.fillStyle = '#e7dcc2';
      g.beginPath();
      g.arc(0, 0, 62, 0, Math.PI * 2);
      g.fill();

      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        g.strokeStyle = '#241910';
        g.lineWidth = i % 3 === 0 ? 3 : 1.5;
        g.beginPath();
        g.moveTo(Math.cos(a) * 50, Math.sin(a) * 50);
        g.lineTo(Math.cos(a) * 58, Math.sin(a) * 58);
        g.stroke();
      }
      // Hour & minute hands
      g.strokeStyle = '#1e1610';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(-0.6) * 32, Math.sin(-0.6) * 32);
      g.stroke();
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(-2.1) * 44, Math.sin(-2.1) * 44);
      g.stroke();

      // Stuttering backward second hand
      const jitter = Math.sin(now * 0.03) * 0.05;
      g.strokeStyle = '#8b1e28';
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(angle + jitter) * 52, Math.sin(angle + jitter) * 52);
      g.stroke();

      g.fillStyle = '#b98d3c';
      g.beginPath();
      g.arc(0, 0, 5, 0, Math.PI * 2);
      g.fill();
      g.restore();
      this.watchAnimRaf = requestAnimationFrame(tick);
    };
    this.watchAnimRaf = requestAnimationFrame(tick);
  }

  openCompassModal(): void {
    this.audio.play('pickup', 0.65);
    this.state.inventory.compassInspected = true;
    this.openModal({
      title: 'Mariner’s Brass Compass',
      visualHtml: `<canvas id="compass-canvas" width="160" height="160" style="width:140px;height:140px;"></canvas>`,
      bodyHtml: `
        <p style="text-align:center; margin:0;">
          North means nothing in this attic. The magnetized needle <strong>shivers violently toward the obsidian mirror</strong>, pulled by an unseen dimensional tide.
        </p>
      `,
      actions: [
        {
          label: 'Set Down',
          primary: true,
          onClick: () => this.closeModal(),
        },
      ],
    });

    const c = document.getElementById('compass-canvas') as HTMLCanvasElement | null;
    if (!c) return;
    const g = c.getContext('2d');
    if (!g) return;
    const draw = (now: number) => {
      g.clearRect(0, 0, 160, 160);
      g.save();
      g.translate(80, 80);
      g.fillStyle = '#251d14';
      g.beginPath();
      g.arc(0, 0, 72, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#c89b44';
      g.lineWidth = 6;
      g.stroke();

      g.fillStyle = '#dfd2b5';
      g.beginPath();
      g.arc(0, 0, 62, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = '#2a1f15';
      g.font = '700 14px Spectral, Georgia, serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('N', 0, -48);
      g.fillText('S', 0, 48);
      g.fillText('E', 48, 0);
      g.fillText('W', -48, 0);

      // Needle pointing up-left toward the mirror, shivering violently
      const shiver =
        -Math.PI * 0.56 +
        Math.sin(now * 0.042) * 0.12 +
        Math.sin(now * 0.097) * 0.07;
      g.rotate(shiver);
      g.fillStyle = '#8b1e28';
      g.beginPath();
      g.moveTo(0, -46);
      g.lineTo(7, 0);
      g.lineTo(-7, 0);
      g.closePath();
      g.fill();
      g.fillStyle = '#2b2a29';
      g.beginPath();
      g.moveTo(0, 42);
      g.lineTo(7, 0);
      g.lineTo(-7, 0);
      g.closePath();
      g.fill();
      g.fillStyle = '#d4a853';
      g.beginPath();
      g.arc(0, 0, 5, 0, Math.PI * 2);
      g.fill();
      g.restore();
      this.watchAnimRaf = requestAnimationFrame(draw);
    };
    this.watchAnimRaf = requestAnimationFrame(draw);
  }

  openKeyInspectModal(onTake: () => void): void {
    this.audio.play('keyHum', 0.85);
    this.openModal({
      title: 'Serpentine Orichalcum Key',
      visualHtml: `<img src="assets/sprites/serpentine_key.png" alt="Serpentine Key" style="height:150px; filter:drop-shadow(0 0 14px rgba(212,168,83,0.45));" />`,
      bodyHtml: `
        <p style="text-align:center; margin:0;">
          Cast from ancient tarnished orichalcum. The coiled twin-serpent bow is ice-cold, yet the <strong>pre-Sumerian glyphs along its shaft hum faintly</strong> against your gloved palm.
        </p>
      `,
      actions: [
        {
          label: 'Take Serpentine Key',
          primary: true,
          onClick: () => {
            onTake();
            this.closeModal();
          },
        },
      ],
    });
  }

  openBriefcaseModal(onSealed: () => void): void {
    const dials = this.state.scene4.briefcaseDials;
    let spins = 0;

    const renderDials = () => {
      const container = document.getElementById('dial-container');
      if (!container) return;
      container.innerHTML = '';
      for (let i = 0; i < 3; i++) {
        const unit = document.createElement('div');
        unit.className = 'dial-unit';
        const up = document.createElement('button');
        up.className = 'dial-btn';
        up.textContent = '▲';
        up.addEventListener('click', () => {
          dials[i] = (dials[i] + 1) % 10;
          spins++;
          this.audio.play('dialClick', 0.8, 0.05, 40);
          renderDials();
        });
        const val = document.createElement('div');
        val.className = 'dial-val';
        val.textContent = String(dials[i]);
        const dn = document.createElement('button');
        dn.className = 'dial-btn';
        dn.textContent = '▼';
        dn.addEventListener('click', () => {
          dials[i] = (dials[i] + 9) % 10;
          spins++;
          this.audio.play('dialClick', 0.8, 0.05, 40);
          renderDials();
        });
        unit.append(up, val, dn);
        container.appendChild(unit);
      }
    };

    this.openModal({
      title: 'Brass-Cornered Leather Briefcase',
      bodyHtml: `
        <p style="text-align:center; margin-top:0;">
          You lay <em>Voyages &amp; Esoterica</em> and the Serpentine Orichalcum Key inside the velvet lining and snap the lid shut.<br/>
          <strong>Spin the three brass combination dials</strong> to scramble and lock the records forever.
        </p>
        <div class="dial-row" id="dial-container"></div>
      `,
      actions: [
        {
          label: 'Lock Briefcase',
          primary: true,
          onClick: () => {
            if (spins === 0) {
              // Auto-scramble one turn if player clicks immediately
              dials[0] = (dials[0] + 3) % 10;
              dials[1] = (dials[1] + 7) % 10;
              dials[2] = (dials[2] + 5) % 10;
            }
            this.audio.play('padlockSnap', 0.9);
            onSealed();
            this.closeModal();
          },
        },
      ],
    });
    renderDials();
  }

  syncHud(sceneActions: { label: string; primary?: boolean; onClick: () => void }[]): void {
    const s = this.state;
    this.titleOverlay.classList.toggle('hidden', s.scene !== 'title');
    this.endingOverlay.classList.toggle('hidden', s.scene !== 'ending');
    this.hud.classList.toggle('hidden', s.scene === 'title' || s.scene === 'ending');

    this.btnJournal.classList.toggle('hidden', !s.inventory.journalRead || s.scene === 'scene4');

    const showWarmth = s.scene === 'scene2';
    this.lanternMeter.classList.toggle('visible', showWarmth);
    if (showWarmth) {
      this.lanternFill.style.width = `${Math.max(0, Math.min(100, s.scene2.lanternWarmth))}%`;
    }

    const titles: Record<SceneId, string> = {
      title: 'PROLOGUE',
      scene1: 'I · THE CAPTAIN’S LOG (THE DESK)',
      scene2: 'II · THE PERIMETER (THE FLOOR)',
      scene3: 'III · THE BINDING (THE MIRROR)',
      scene4: 'IV · THE SEAL (THE EXIT)',
      ending: 'THE LAST ENTRY',
    };
    this.sceneTag.textContent = titles[s.scene];

    // Objective text
    if (s.scene === 'scene1') {
      const inv = s.inventory;
      if (!inv.journalRead) {
        this.objectiveText.textContent = 'Inspect the open journal to read the 1612 containment instructions.';
      } else if (!inv.key || !inv.salt || !inv.chalk || !inv.lantern) {
        this.objectiveText.textContent = 'Gather the Serpentine Key, Sea Salt, Chalk Pouch, and Brass Lantern.';
      } else {
        this.objectiveText.textContent = 'Tools ready. Approach the obsidian mirror to draw the perimeter.';
      }
    } else if (s.scene === 'scene2') {
      if (!s.scene2.saltComplete) {
        this.objectiveText.textContent = 'Drag around the floor ring to pour the consecrated sea salt circle. Keep the lantern fed.';
      } else if (s.scene2.wards.some((w) => !w.complete)) {
        const rem = s.scene2.wards.filter((w) => !w.complete).map((w) => w.id).join(', ');
        this.objectiveText.textContent = `Trace the remaining Enochian wards in chalk: ${rem}. Guard the lantern flame!`;
      } else {
        this.objectiveText.textContent = 'The perimeter holds. Step up to the mirror to blind and bind it.';
      }
    } else if (s.scene === 'scene3') {
      if (!s.scene3.shroudComplete) {
        this.objectiveText.textContent = 'Drag the crimson velvet shroud up and over the obsidian arch to blind the glass.';
      } else if (s.scene3.chainsCoiled < 3) {
        this.objectiveText.textContent = `Drag heavy iron chains across the shrouded frame (${s.scene3.chainsCoiled}/3).`;
      } else if (s.scene3.padlocksSnapped.some((p) => !p)) {
        const count = s.scene3.padlocksSnapped.filter(Boolean).length;
        this.objectiveText.textContent = `Snap the three combination padlocks shut (${count}/3).`;
      } else if (!s.scene3.bindingComplete) {
        this.objectiveText.textContent = 'Click or hold the lower anchor lock to insert and turn the Serpentine Key.';
      } else {
        this.objectiveText.textContent = 'The mirror is bound. Retreat to the heavy iron-banded attic door.';
      }
    } else if (s.scene === 'scene4') {
      if (!s.scene4.doorClosed) {
        this.objectiveText.textContent = 'Drag or click the heavy iron-banded attic door to slam it shut.';
      } else if (!s.scene4.boltsSlid[0] || !s.scene4.boltsSlid[1]) {
        this.objectiveText.textContent = 'Slide both heavy iron strap-bolts across the door to bar the threshold.';
      } else if (!s.scene4.briefcaseLocked) {
        this.objectiveText.textContent = 'Place the journal & serpentine key into the leather briefcase and spin the lock.';
      } else {
        this.objectiveText.textContent = 'Pick up your brass lantern and descend the staircase into the fog.';
      }
    }

    // Satchel bar (shown in Scenes 1-3)
    if (s.scene === 'scene1' || s.scene === 'scene2' || s.scene === 'scene3') {
      const items = [
        { label: '1612 Notes', owned: s.inventory.journalRead },
        { label: 'Serpentine Key', owned: s.inventory.key },
        { label: 'Sea Salt', owned: s.inventory.salt },
        { label: 'Silver Chalk', owned: s.inventory.chalk },
        { label: 'Brass Lantern', owned: s.inventory.lantern },
      ];
      this.satchelBar.innerHTML = items
        .map(
          (it) =>
            `<span class="satchel-pill ${it.owned ? 'owned' : ''}"><span class="satchel-dot"></span>${it.label}</span>`
        )
        .join('');
      this.satchelBar.style.display = 'flex';
    } else {
      this.satchelBar.style.display = 'none';
    }

    // Contextual CTA buttons (only rebuild when key changes)
    const ctaKey = sceneActions.map((a) => a.label).join('|');
    if (ctaKey !== this.lastCtaKey) {
      this.lastCtaKey = ctaKey;
      this.ctaRow.innerHTML = '';
      for (const act of sceneActions) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = act.primary ? 'gothic-btn' : 'gothic-btn secondary';
        b.textContent = act.label;
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          act.onClick();
        });
        this.ctaRow.appendChild(b);
      }
    }
  }
}
