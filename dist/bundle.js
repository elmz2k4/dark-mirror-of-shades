(() => {
  // src/assets.ts
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
      img.src = src;
    });
  }
  async function loadAssets() {
    const [
      bgTitle,
      bgScene1,
      bgScene2,
      bgScene3,
      bgScene4,
      spriteChalk,
      spriteKey,
      spriteShroud,
      spritePadlock,
      patchScene1Key,
      patchScene1Salt
    ] = await Promise.all([
      loadImage("assets/backgrounds/title_keyart.jpg"),
      loadImage("assets/backgrounds/scene1_desk.jpg"),
      loadImage("assets/backgrounds/scene2_floor.png"),
      loadImage("assets/backgrounds/scene3_mirror.png"),
      loadImage("assets/backgrounds/scene4_door.png"),
      loadImage("assets/sprites/chalk_pouch.png"),
      loadImage("assets/sprites/serpentine_key.png"),
      loadImage("assets/sprites/velvet_shroud.png"),
      loadImage("assets/sprites/padlock.png"),
      loadImage("assets/sprites/scene1_patch_key.png"),
      loadImage("assets/sprites/scene1_patch_salt.png")
    ]);
    return {
      bgTitle,
      bgScene1,
      bgScene2,
      bgScene3,
      bgScene4,
      spriteChalk,
      spriteKey,
      spriteShroud,
      spritePadlock,
      patchScene1Key,
      patchScene1Salt
    };
  }
  function computeSceneRect(viewW, viewH, imgW, imgH) {
    const imgAspect = imgW / Math.max(1, imgH);
    const viewAspect = viewW / Math.max(1, viewH);
    let w;
    let h;
    if (viewAspect > imgAspect) {
      w = viewW;
      h = viewW / imgAspect;
    } else {
      h = viewH;
      w = viewH * imgAspect;
    }
    const x = (viewW - w) * 0.5;
    const y = (viewH - h) * 0.5;
    return { x, y, w, h };
  }
  function normToScreen(rect, nx, ny) {
    return {
      x: rect.x + nx * rect.w,
      y: rect.y + ny * rect.h
    };
  }
  function screenToNorm(rect, sx, sy) {
    return {
      nx: (sx - rect.x) / Math.max(1, rect.w),
      ny: (sy - rect.y) / Math.max(1, rect.h)
    };
  }

  // src/atmosphere.ts
  var AtmosphereSystem = class {
    particles = [];
    shakeMag = 0;
    flicker = 1;
    lightningFlash = 0;
    time = 0;
    nextPhantomIn = 8.5;
    nextLightningIn = 14;
    phantom = {
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      height: 220,
      alpha: 0,
      timer: 0,
      duration: 0.9
    };
    triggerShake(magnitude) {
      this.shakeMag = Math.max(this.shakeMag, magnitude);
    }
    spawnBurst(x, y, count, color, kind = "spark", speed = 90) {
      for (let i = 0; i < count; i++) {
        if (this.particles.length > 260) this.particles.shift();
        const angle = Math.random() * Math.PI * 2;
        const mag = (0.3 + Math.random() * 0.9) * speed;
        this.particles.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 14,
          vx: Math.cos(angle) * mag,
          vy: Math.sin(angle) * mag - (kind === "spark" ? 28 : 8),
          life: 0,
          maxLife: 0.45 + Math.random() * 0.65,
          size: kind === "salt" ? 2 + Math.random() * 2.5 : 2.5 + Math.random() * 3.5,
          color,
          kind
        });
      }
    }
    update(dt, viewW, viewH, frostLevel, audio, allowPhantoms) {
      this.time += dt;
      this.shakeMag = Math.max(0, this.shakeMag - dt * 28);
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.4);
      let baseFlicker = 0.92 + Math.sin(this.time * 7.3) * 0.04 + Math.sin(this.time * 17.1) * 0.025 + Math.sin(this.time * 29.7) * 0.015;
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
          audio.play("shadowWhoosh", 0.42, 0.12, 1200);
        }
      }
      if (this.phantom.active) {
        this.phantom.timer += dt;
        this.phantom.x += this.phantom.vx * dt;
        const p = this.phantom.timer / this.phantom.duration;
        this.phantom.alpha = Math.sin(Math.min(1, p) * Math.PI) * 0.52;
        baseFlicker *= 0.62 + Math.sin(this.time * 48) * 0.18;
        if (p >= 1) {
          this.phantom.active = false;
        }
      }
      this.flicker = Math.max(0.35, Math.min(1.12, baseFlicker));
      this.nextLightningIn -= dt;
      if (this.nextLightningIn <= 0) {
        this.lightningFlash = 0.34;
        this.nextLightningIn = 16 + Math.random() * 18;
      }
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
          color: "rgba(205, 228, 246, 0.72)",
          kind: "snow"
        });
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life += dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.kind === "spark") {
          pt.vx *= 0.96;
          pt.vy += 45 * dt;
        } else if (pt.kind === "salt") {
          pt.vx *= 0.92;
          pt.vy += 90 * dt;
        } else if (pt.kind === "snow") {
          pt.x += Math.sin(this.time * 1.8 + i) * 8 * dt;
        }
        if (pt.life >= pt.maxLife || pt.y > viewH + 20) {
          this.particles.splice(i, 1);
        }
      }
    }
    renderOverlay(ctx, viewW, viewH, lanternScreenPos, lanternWarmth, frostLevel) {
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
        g.addColorStop(0, "rgba(4, 3, 8, 0.92)");
        g.addColorStop(0.55, "rgba(8, 6, 16, 0.55)");
        g.addColorStop(1, "rgba(0, 0, 0, 0)");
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
      const warmthNorm = Math.max(0.18, Math.min(1, lanternWarmth / 100));
      const glowRadius = Math.max(viewW, viewH) * (0.34 + 0.26 * warmthNorm) * this.flicker;
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const warmGrad = ctx.createRadialGradient(
        lanternScreenPos.x,
        lanternScreenPos.y,
        6,
        lanternScreenPos.x,
        lanternScreenPos.y,
        glowRadius
      );
      warmGrad.addColorStop(0, `rgba(255, 212, 128, ${0.42 * warmthNorm * this.flicker})`);
      warmGrad.addColorStop(0.38, `rgba(226, 142, 54, ${0.2 * warmthNorm * this.flicker})`);
      warmGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = warmGrad;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
      if (this.lightningFlash > 0.01) {
        ctx.save();
        const lg = ctx.createRadialGradient(viewW * 0.12, viewH * 0.34, 10, viewW * 0.12, viewH * 0.34, viewW * 0.65);
        lg.addColorStop(0, `rgba(195, 222, 255, ${this.lightningFlash})`);
        lg.addColorStop(1, "rgba(195, 222, 255, 0)");
        ctx.fillStyle = lg;
        ctx.fillRect(0, 0, viewW, viewH);
        ctx.restore();
      }
      const darkness = 0.28 + (1 - warmthNorm) * 0.28 + (1 - this.flicker) * 0.12;
      const vig = ctx.createRadialGradient(
        viewW * 0.5,
        viewH * 0.5,
        Math.min(viewW, viewH) * 0.28,
        viewW * 0.5,
        viewH * 0.5,
        Math.max(viewW, viewH) * 0.72
      );
      vig.addColorStop(0, "rgba(0, 0, 0, 0)");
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
        frostGrad.addColorStop(0, "rgba(166, 208, 238, 0)");
        frostGrad.addColorStop(0.7, `rgba(148, 196, 230, ${fAlpha * 0.32})`);
        frostGrad.addColorStop(1, `rgba(188, 226, 250, ${fAlpha})`);
        ctx.fillStyle = frostGrad;
        ctx.fillRect(0, 0, viewW, viewH);
      }
      for (const pt of this.particles) {
        const alpha = Math.max(0, 1 - pt.life / pt.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        if (pt.kind === "spark") {
          ctx.shadowColor = pt.color;
          ctx.shadowBlur = 10;
        }
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  };

  // ../opt/pillowfort/web-kit/platform.ts
  var HOST_STORAGE_TIMEOUT_MS = 2e3;
  var timedOutStorages = /* @__PURE__ */ new WeakSet();
  function getPillowfort() {
    return globalThis.pillowfort;
  }
  function callHostStorage(storage, fn) {
    if (timedOutStorages.has(storage)) {
      return Promise.reject(new Error("Host storage timed out"));
    }
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        timedOutStorages.add(storage);
        console.warn(
          "[web-kit] host storage timed out; falling back to localStorage for this session."
        );
        reject(new Error("Host storage timed out"));
      }, HOST_STORAGE_TIMEOUT_MS);
      Promise.resolve().then(fn).then(
        (value) => {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            resolve(value);
          }
        },
        (err) => {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            reject(err);
          }
        }
      );
    });
  }
  function readLocalStorage(key, defaultValue) {
    try {
      const raw = globalThis.localStorage?.getItem(key);
      if (raw === null || raw === void 0) return defaultValue;
      return JSON.parse(raw);
    } catch {
      return defaultValue;
    }
  }
  function writeLocalStorage(key, value) {
    try {
      if (value === void 0) {
        globalThis.localStorage?.removeItem(key);
        return;
      }
      const serialized = JSON.stringify(value);
      if (serialized !== void 0) {
        globalThis.localStorage?.setItem(key, serialized);
      }
    } catch {
    }
  }
  async function loadState(key, defaultValue) {
    const storage = getPillowfort()?.storage;
    if (storage?.get) {
      try {
        const value = await callHostStorage(
          storage,
          () => storage.get(key, defaultValue)
        );
        return value === null || value === void 0 ? defaultValue : value;
      } catch {
      }
    }
    return readLocalStorage(key, defaultValue);
  }
  async function saveState(key, value) {
    const storage = getPillowfort()?.storage;
    if (storage?.set) {
      try {
        return await callHostStorage(storage, () => storage.set(key, value));
      } catch {
      }
    }
    writeLocalStorage(key, value);
    return value;
  }

  // ../opt/pillowfort/web-kit/audio.ts
  function clamp01(v) {
    return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;
  }
  async function readSavedMute(key) {
    const val = await loadState(key, null);
    return typeof val === "boolean" ? val : null;
  }
  function writeSavedMute(key, muted) {
    void saveState(key, muted);
  }
  function createAudio(options = {}) {
    let bgmVolume = clamp01(options.bgmVolume ?? 0.5);
    let sfxVolume = clamp01(options.sfxVolume ?? 0.8);
    let muted = Boolean(options.muted ?? false);
    const muteStorageKey = options.muteStorageKey;
    const defaultSfxMinGapMs = Math.max(0, options.defaultSfxMinGapMs ?? 40);
    const now = options.now ?? (() => performance.now());
    let ctx = null;
    let masterGain = null;
    let bgmGain = null;
    let sfxGain = null;
    let disposed = false;
    let muteExplicitlySet = false;
    const rawBytes = /* @__PURE__ */ new Map();
    const decoded = /* @__PURE__ */ new Map();
    const pendingLoads = /* @__PURE__ */ new Map();
    const registeredKeys = /* @__PURE__ */ new Set();
    const pendingDecodes = /* @__PURE__ */ new Map();
    const lastSfxAt = /* @__PURE__ */ new Map();
    let currentBgm = null;
    let pendingBgm = null;
    let loadingBgmKey = null;
    let bgmGeneration = 0;
    if (muteStorageKey) {
      void readSavedMute(muteStorageKey).then((saved) => {
        if (!disposed && !muteExplicitlySet && saved !== null) {
          muted = saved;
          syncGains();
        }
      });
    }
    function syncGains() {
      if (masterGain) masterGain.gain.value = muted ? 0 : 1;
      if (bgmGain) bgmGain.gain.value = bgmVolume;
      if (sfxGain) sfxGain.gain.value = sfxVolume;
    }
    function ensureContext() {
      if (disposed) return null;
      if (ctx) return ctx;
      const ctor = options.createContext ?? (() => {
        const AudioCtx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!AudioCtx) throw new Error("AudioContext unavailable");
        return new AudioCtx();
      });
      try {
        ctx = ctor();
        masterGain = ctx.createGain();
        bgmGain = ctx.createGain();
        sfxGain = ctx.createGain();
        bgmGain.connect(masterGain);
        sfxGain.connect(masterGain);
        masterGain.connect(ctx.destination);
        syncGains();
        return ctx;
      } catch {
        ctx = null;
        return null;
      }
    }
    async function fetchBytes(url) {
      try {
        const res = await fetch(String(url));
        if (!res.ok) return null;
        return await res.arrayBuffer();
      } catch {
        return null;
      }
    }
    async function resolveBuffer(keyOrUrl) {
      if (disposed) return null;
      const cached = decoded.get(keyOrUrl);
      if (cached) return cached;
      const inflight = pendingDecodes.get(keyOrUrl);
      if (inflight) return inflight;
      const task = (async () => {
        try {
          const pendingLoad = pendingLoads.get(keyOrUrl);
          if (pendingLoad) {
            await pendingLoad;
            if (disposed) return null;
            const afterLoad = decoded.get(keyOrUrl);
            if (afterLoad) return afterLoad;
          }
          const audioCtx = ensureContext();
          if (!audioCtx) return null;
          let bytes = rawBytes.get(keyOrUrl);
          if (!bytes) {
            if (registeredKeys.has(keyOrUrl)) return null;
            const fetched = await fetchBytes(keyOrUrl);
            if (!fetched || disposed) return null;
            bytes = fetched;
          }
          const buf = await audioCtx.decodeAudioData(bytes.slice(0));
          if (disposed) return null;
          rawBytes.delete(keyOrUrl);
          decoded.set(keyOrUrl, buf);
          return buf;
        } catch {
          rawBytes.delete(keyOrUrl);
          return null;
        } finally {
          pendingDecodes.delete(keyOrUrl);
        }
      })();
      pendingDecodes.set(keyOrUrl, task);
      return task;
    }
    function stopBgm(fadeMs = 0) {
      bgmGeneration++;
      pendingBgm = null;
      loadingBgmKey = null;
      if (!currentBgm) return;
      const active = currentBgm;
      currentBgm = null;
      try {
        if (fadeMs > 0 && ctx && active.gain.gain.linearRampToValueAtTime) {
          const t = ctx.currentTime;
          active.gain.gain.cancelScheduledValues?.(t);
          active.gain.gain.setValueAtTime?.(active.gain.gain.value, t);
          active.gain.gain.linearRampToValueAtTime(0, t + fadeMs / 1e3);
          active.source.stop(t + fadeMs / 1e3);
        } else {
          active.source.stop();
        }
      } catch {
      }
    }
    function startBgmNow(key, opts, gen) {
      loadingBgmKey = key;
      void resolveBuffer(key).then((buffer) => {
        if (gen === bgmGeneration && loadingBgmKey === key) {
          loadingBgmKey = null;
        }
        if (disposed || gen !== bgmGeneration || !buffer || !ctx || !bgmGain) {
          return;
        }
        if (ctx.state === "suspended") {
          pendingBgm = { key, opts };
          return;
        }
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        const targetVol = clamp01(opts.volume ?? 1);
        source.buffer = buffer;
        source.loop = opts.loop ?? true;
        source.connect(gain);
        gain.connect(bgmGain);
        const fadeMs = Math.max(0, opts.fadeMs ?? 0);
        if (fadeMs > 0 && gain.gain.linearRampToValueAtTime) {
          const t = ctx.currentTime;
          gain.gain.setValueAtTime?.(0, t);
          gain.gain.linearRampToValueAtTime(targetVol, t + fadeMs / 1e3);
        } else {
          gain.gain.value = targetVol;
        }
        source.onended = () => {
          if (currentBgm?.source === source) {
            currentBgm = null;
          }
        };
        source.start();
        currentBgm = { key, source, gain };
      });
    }
    function playBgm(keyOrUrl, opts = {}) {
      if (disposed) return;
      if (currentBgm?.key === keyOrUrl || loadingBgmKey === keyOrUrl) return;
      stopBgm(opts.fadeMs ?? 0);
      const gen = ++bgmGeneration;
      const audioCtx = ensureContext();
      if (!audioCtx || audioCtx.state === "suspended") {
        pendingBgm = { key: keyOrUrl, opts };
        return;
      }
      startBgmNow(keyOrUrl, opts, gen);
    }
    async function unlock() {
      if (disposed) return;
      const audioCtx = ensureContext();
      if (!audioCtx) return;
      if (audioCtx.state === "suspended") {
        try {
          await audioCtx.resume();
        } catch {
          return;
        }
      }
      if (audioCtx.state === "running") {
        abort.abort();
        if (pendingBgm && !disposed) {
          const { key, opts } = pendingBgm;
          pendingBgm = null;
          startBgmNow(key, opts, bgmGeneration);
        }
      }
    }
    const abort = new AbortController();
    const win = globalThis.window;
    if (win?.addEventListener) {
      const onGesture = () => {
        void unlock();
      };
      win.addEventListener("pointerdown", onGesture, { signal: abort.signal });
      win.addEventListener("keydown", onGesture, { signal: abort.signal });
    }
    return {
      get context() {
        return ctx;
      },
      get bgmGain() {
        return bgmGain;
      },
      get sfxGain() {
        return sfxGain;
      },
      unlock,
      async load(tracks) {
        if (disposed) return { loaded: [], failed: Object.keys(tracks) };
        const loaded = [];
        const failed = [];
        await Promise.all(
          Object.entries(tracks).map(([key, url]) => {
            registeredKeys.add(key);
            const task = (async () => {
              const bytes = await fetchBytes(url);
              if (!bytes || disposed) {
                failed.push(key);
                return;
              }
              if (ctx) {
                try {
                  const buf = await ctx.decodeAudioData(bytes.slice(0));
                  if (disposed) {
                    failed.push(key);
                    return;
                  }
                  decoded.set(key, buf);
                  loaded.push(key);
                  return;
                } catch {
                  failed.push(key);
                  return;
                }
              }
              rawBytes.set(key, bytes);
              loaded.push(key);
            })();
            const tracked = task.finally(() => {
              if (pendingLoads.get(key) === tracked) {
                pendingLoads.delete(key);
              }
            });
            pendingLoads.set(key, tracked);
            return tracked;
          })
        );
        return { loaded, failed };
      },
      playBgm,
      stopBgm,
      playSfx(keyOrUrl, opts = {}) {
        if (disposed || muted) return;
        const audioCtx = ensureContext();
        if (!audioCtx || audioCtx.state === "suspended" || !sfxGain) return;
        const minGap = opts.minGapMs ?? defaultSfxMinGapMs;
        const t = now();
        const prev = lastSfxAt.get(keyOrUrl);
        if (minGap > 0 && prev !== void 0 && t - prev < minGap) return;
        lastSfxAt.set(keyOrUrl, t);
        void resolveBuffer(keyOrUrl).then((buffer) => {
          if (disposed || muted || !buffer || !ctx || !sfxGain) return;
          const source = ctx.createBufferSource();
          const gain = ctx.createGain();
          source.buffer = buffer;
          const baseRate = opts.rate ?? 1;
          const jitter = opts.jitter ?? 0;
          if (source.playbackRate) {
            source.playbackRate.value = jitter > 0 ? Math.max(0.25, baseRate + (Math.random() * 2 - 1) * jitter) : baseRate;
          }
          gain.gain.value = clamp01(opts.volume ?? 1);
          source.connect(gain);
          gain.connect(sfxGain);
          source.start();
        });
      },
      setMuted(next) {
        muteExplicitlySet = true;
        muted = Boolean(next);
        syncGains();
        if (muteStorageKey) writeSavedMute(muteStorageKey, muted);
      },
      toggleMute() {
        muteExplicitlySet = true;
        muted = !muted;
        syncGains();
        if (muteStorageKey) writeSavedMute(muteStorageKey, muted);
        return muted;
      },
      isMuted: () => muted,
      setBgmVolume(volume) {
        bgmVolume = clamp01(volume);
        syncGains();
      },
      setSfxVolume(volume) {
        sfxVolume = clamp01(volume);
        syncGains();
      },
      dispose() {
        disposed = true;
        stopBgm();
        abort.abort();
        const toClose = ctx;
        ctx = null;
        masterGain = null;
        bgmGain = null;
        sfxGain = null;
        void toClose?.close?.().catch(() => {
        });
      }
    };
  }

  // src/audio.ts
  var SFX_URLS = {
    page: "assets/audio/sfx_page_turn.wav",
    keyHum: "assets/audio/sfx_key_hum.wav",
    pickup: "assets/audio/sfx_pickup.wav",
    watchTick: "assets/audio/sfx_watch_tick.wav",
    saltHiss: "assets/audio/sfx_salt_hiss.wav",
    chalkScrape: "assets/audio/sfx_chalk_scrape.wav",
    wardChime: "assets/audio/sfx_ward_chime.wav",
    bellows: "assets/audio/sfx_bellows.wav",
    oilPour: "assets/audio/sfx_oil_pour.wav",
    velvetHeave: "assets/audio/sfx_velvet_heave.wav",
    chainClank: "assets/audio/sfx_chain_clank.wav",
    padlockSnap: "assets/audio/sfx_padlock_snap.wav",
    keyTurn: "assets/audio/sfx_key_turn.wav",
    doorSlam: "assets/audio/sfx_door_slam.wav",
    boltSlide: "assets/audio/sfx_bolt_slide.wav",
    dialClick: "assets/audio/sfx_dial_click.wav",
    whisper: "assets/audio/sfx_whisper.wav",
    shadowWhoosh: "assets/audio/sfx_shadow_whoosh.wav"
  };
  var GameAudio = class {
    mgr;
    loaded = false;
    unlocked = false;
    constructor() {
      this.mgr = createAudio({
        bgmVolume: 0.48,
        sfxVolume: 0.78,
        muteStorageKey: "dark_mirror_prologue_muted",
        defaultSfxMinGapMs: 65
      });
    }
    async init() {
      if (this.loaded) return;
      this.loaded = true;
      await this.mgr.load({
        bgm: "assets/audio/attic_ambience.mp3",
        ...SFX_URLS
      });
    }
    unlockAndStartBgm() {
      if (!this.unlocked) {
        this.unlocked = true;
        void this.mgr.unlock();
        this.mgr.playBgm("bgm", { loop: true, volume: 0.48, fadeMs: 900 });
      }
    }
    play(key, volume = 0.8, jitter = 0.06, minGapMs = 70) {
      if (!this.unlocked) return;
      this.mgr.playSfx(key, { volume, jitter, minGapMs });
    }
    toggleMute() {
      const muted = this.mgr.toggleMute();
      return muted;
    }
    isMuted() {
      return this.mgr.isMuted();
    }
  };

  // src/scenes/scene1Desk.ts
  var HOTSPOTS = [
    { id: "key", label: "Serpentine Orichalcum Key", nx: 0.485, ny: 0.75, r: 0.055 },
    { id: "journal", label: "Voyages & Esoterica (1888\u20131894)", nx: 0.43, ny: 0.76, r: 0.085 },
    { id: "compass", label: "Brass Compass", nx: 0.695, ny: 0.695, r: 0.045 },
    { id: "watch", label: "Pocket Watch", nx: 0.768, ny: 0.805, r: 0.045 },
    { id: "salt", label: "Consecrated Sea Salt", nx: 0.84, ny: 0.765, r: 0.058 },
    { id: "chalk", label: "Silver-Nitrate Chalk Pouch", nx: 0.235, ny: 0.77, r: 0.062 },
    { id: "lantern", label: "Brass Oil Lantern", nx: 0.765, ny: 0.56, r: 0.075 },
    { id: "mirror", label: "Approach the Mirror", nx: 0.51, ny: 0.36, r: 0.095 }
  ];
  var Scene1Desk = class {
    hoveredId = null;
    tickTimer = 2.4;
    isReadyToAdvance(state) {
      const inv = state.inventory;
      return inv.journalRead && inv.key && inv.salt && inv.chalk && inv.lantern;
    }
    isHotspotActive(state, id) {
      const inv = state.inventory;
      if (id === "key") return !inv.key;
      if (id === "salt") return !inv.salt;
      if (id === "chalk") return !inv.chalk;
      if (id === "lantern") return !inv.lantern;
      if (id === "mirror") return this.isReadyToAdvance(state);
      return true;
    }
    update(dt, state, pointer, rect, audio, ui, atmo, onAdvance) {
      this.tickTimer -= dt;
      if (this.tickTimer <= 0) {
        this.tickTimer = 3.2 + Math.random() * 1.4;
        audio.play("watchTick", 0.22, 0.05, 800);
      }
      if (state.modalOpen) {
        this.hoveredId = null;
        return;
      }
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
        const hs = HOTSPOTS.find((h) => h.id === this.hoveredId);
        const pos = normToScreen(rect, hs.nx, hs.ny);
        switch (hs.id) {
          case "journal":
            ui.openJournalModal();
            state.score += 50;
            break;
          case "key":
            ui.openKeyInspectModal(() => {
              state.inventory.key = true;
              state.score += 100;
              audio.play("pickup", 0.85);
              atmo.spawnBurst(pos.x, pos.y, 18, "#f0c869", "spark", 75);
              ui.showToast("Picked up the Serpentine Orichalcum Key. Its pre-Sumerian glyphs hum softly.");
            });
            break;
          case "compass":
            ui.openCompassModal();
            state.score += 40;
            break;
          case "watch":
            ui.openPocketWatchModal();
            state.score += 40;
            break;
          case "salt":
            state.inventory.salt = true;
            state.score += 80;
            audio.play("saltHiss", 0.75);
            atmo.spawnBurst(pos.x, pos.y, 20, "#e8f4ff", "salt", 85);
            ui.showToast("Collected the bowl of consecrated sea salt.");
            break;
          case "chalk":
            state.inventory.chalk = true;
            state.score += 80;
            audio.play("pickup", 0.85);
            atmo.spawnBurst(pos.x, pos.y, 16, "#dbe8f5", "salt", 70);
            ui.showToast("Took the leather pouch of silver-nitrate chalk.");
            break;
          case "lantern":
            state.inventory.lantern = true;
            state.score += 80;
            audio.play("bellows", 0.65);
            atmo.spawnBurst(pos.x, pos.y, 18, "#ffb852", "spark", 80);
            ui.showToast("Readied the brass oil lantern against the creeping frost.");
            break;
          case "mirror":
            audio.play("whisper", 0.65);
            onAdvance();
            break;
        }
      }
    }
    render(ctx, state, rect, assets, time) {
      ctx.drawImage(assets.bgScene1, rect.x, rect.y, rect.w, rect.h);
      if (state.inventory.key) {
        ctx.drawImage(
          assets.patchScene1Key,
          rect.x + 0.401786 * rect.w,
          rect.y + 0.644841 * rect.h,
          0.145833 * rect.w,
          0.230159 * rect.h
        );
      }
      if (state.inventory.salt) {
        ctx.drawImage(
          assets.patchScene1Salt,
          rect.x + 0.761533 * rect.w,
          rect.y + 0.671296 * rect.h,
          0.164062 * rect.w,
          0.216931 * rect.h
        );
      }
      if (!state.inventory.chalk) {
        const cp = normToScreen(rect, 0.235, 0.77);
        const sz = rect.h * 0.175;
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.85)";
        ctx.shadowBlur = 18;
        ctx.drawImage(assets.spriteChalk, cp.x - sz * 0.5, cp.y - sz * 0.5, sz, sz);
        ctx.restore();
      }
      const mp = normToScreen(rect, 0.515, 0.39);
      const pulse = 0.7 + Math.sin(time * 2.6) * 0.3;
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const mg = ctx.createRadialGradient(mp.x, mp.y, 4, mp.x, mp.y, rect.h * 0.14);
      mg.addColorStop(0, `rgba(164, 118, 224, ${0.32 * pulse})`);
      mg.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(mp.x, mp.y, rect.h * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      for (const hs of HOTSPOTS) {
        if (!this.isHotspotActive(state, hs.id)) continue;
        if (hs.id === "watch" && state.inventory.watchInspected && this.hoveredId !== "watch") continue;
        if (hs.id === "compass" && state.inventory.compassInspected && this.hoveredId !== "compass") continue;
        if (hs.id === "journal" && state.inventory.journalRead && this.hoveredId !== "journal") continue;
        const p = normToScreen(rect, hs.nx, hs.ny);
        const isHover = this.hoveredId === hs.id;
        const ringR = (isHover ? 18 : 13) + Math.sin(time * 3.4 + hs.nx * 10) * 2.2;
        ctx.save();
        ctx.strokeStyle = hs.id === "mirror" ? "rgba(218, 174, 255, 0.92)" : "rgba(232, 188, 102, 0.88)";
        ctx.lineWidth = isHover ? 2.6 : 1.8;
        ctx.shadowColor = hs.id === "mirror" ? "#b882ff" : "#e5b254";
        ctx.shadowBlur = isHover ? 14 : 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = isHover ? "rgba(255, 232, 178, 0.95)" : "rgba(232, 188, 102, 0.75)";
        ctx.beginPath();
        ctx.arc(p.x, p.y, isHover ? 4.5 : 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (isHover || hs.id === "mirror") {
          this.drawLabelPill(ctx, p.x, p.y - ringR - 14, hs.label);
        }
      }
    }
    drawLabelPill(ctx, x, y, text) {
      ctx.save();
      ctx.font = "700 14px Spectral, Georgia, serif";
      const w = ctx.measureText(text).width + 22;
      const h = 28;
      const rx = Math.max(12, Math.min(ctx.canvas.width / (window.devicePixelRatio || 1) - w - 12, x - w * 0.5));
      const ry = Math.max(58, y - h * 0.5);
      ctx.fillStyle = "rgba(12, 10, 10, 0.88)";
      ctx.strokeStyle = "rgba(212, 168, 83, 0.65)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(rx, ry, w, h, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f5e8cb";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, rx + w * 0.5, ry + h * 0.5 + 1);
      ctx.restore();
    }
  };

  // src/scenes/scene2Perimeter.ts
  var SALT_COUNT = 32;
  var ELLIPSE_CX = 0.49;
  var ELLIPSE_CY = 0.605;
  var ELLIPSE_RX = 0.265;
  var ELLIPSE_RY = 0.14;
  var WARD_SPECS = [
    {
      id: "GED",
      nx: 0.355,
      ny: 0.615,
      points: [
        [-0.7, -0.7],
        [0.7, -0.7],
        [0, 0],
        [0.7, 0.7],
        [-0.7, 0.7]
      ]
    },
    {
      id: "PAL",
      nx: 0.49,
      ny: 0.65,
      points: [
        [0, -0.8],
        [0.75, 0],
        [0, 0.8],
        [-0.75, 0],
        [0, -0.8]
      ]
    },
    {
      id: "DRUX",
      nx: 0.625,
      ny: 0.615,
      points: [
        [-0.7, 0.7],
        [0, -0.8],
        [0.7, 0.7],
        [-0.65, -0.15],
        [0.65, -0.15]
      ]
    }
  ];
  var Scene2Perimeter = class {
    whisperTimer = 4;
    activeWardIndex = -1;
    getSaltNodePos(idx) {
      const a = idx / SALT_COUNT * Math.PI * 2;
      return {
        nx: ELLIPSE_CX + Math.cos(a) * ELLIPSE_RX,
        ny: ELLIPSE_CY + Math.sin(a) * ELLIPSE_RY
      };
    }
    isComplete(state) {
      return state.scene2.saltComplete && state.scene2.wards.every((w) => w.complete);
    }
    pumpBellows(state, rect, audio, atmo, ui) {
      state.scene2.lanternWarmth = Math.min(100, state.scene2.lanternWarmth + 26);
      state.scene2.bellowsPumps++;
      audio.play("bellows", 0.85);
      const lp = normToScreen(rect, 0.79, 0.75);
      atmo.spawnBurst(lp.x, lp.y - 12, 16, "#ffc966", "spark", 90);
      ui.showToast("You pump the bellows\u2014amber flame roars back against the sub-zero chill.", 2.6);
    }
    pourOil(state, rect, audio, atmo, ui) {
      state.scene2.lanternWarmth = Math.min(100, state.scene2.lanternWarmth + 42);
      state.scene2.oilPours++;
      audio.play("oilPour", 0.85);
      const lp = normToScreen(rect, 0.79, 0.75);
      atmo.spawnBurst(lp.x, lp.y - 8, 22, "#ffae42", "spark", 105);
      ui.showToast("Bay-laurel oil fills the brass reservoir, driving back the frost.", 2.8);
    }
    update(dt, state, pointer, rect, audio, ui, atmo) {
      const s2 = state.scene2;
      if (!this.isComplete(state) && !state.modalOpen) {
        s2.lanternWarmth = Math.max(12, s2.lanternWarmth - dt * 2.6);
        state.player.warmth = s2.lanternWarmth;
      }
      this.whisperTimer -= dt;
      if (this.whisperTimer <= 0 && !this.isComplete(state)) {
        this.whisperTimer = 6.5 + Math.random() * 4.5;
        audio.play("whisper", 0.55, 0.08, 1200);
      }
      for (const w of s2.wards) {
        if (w.sparkTimer > 0) w.sparkTimer = Math.max(0, w.sparkTimer - dt);
      }
      if (state.modalOpen) return;
      if (pointer.justDown) {
        const dLantern = Math.hypot(pointer.nx - 0.79, pointer.ny - 0.75);
        if (dLantern < 0.085) {
          this.pumpBellows(state, rect, audio, atmo, ui);
          return;
        }
      }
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
            atmo.spawnBurst(sp.x, sp.y, 4, "#eef7ff", "salt", 45);
          }
        }
        if (newlyLit > 0) {
          audio.play("saltHiss", 0.65, 0.1, 130);
          const count = s2.saltNodes.filter(Boolean).length;
          if (count >= Math.floor(SALT_COUNT * 0.88)) {
            s2.saltNodes.fill(true);
            s2.saltComplete = true;
            state.score += 200;
            audio.play("wardChime", 0.8);
            atmo.triggerShake(4);
            ui.showToast("The salt circle hisses and locks! Now trace the three Enochian wards: GED, PAL, DRUX.");
          }
        }
      }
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
            w.progress = Math.min(1, w.progress + Math.max(0.055, moveDist * 55e-4));
            audio.play("chalkScrape", 0.62, 0.12, 120);
            const sp = normToScreen(rect, pointer.nx, pointer.ny);
            atmo.spawnBurst(sp.x, sp.y, 2, "#d8b4ff", "spark", 35);
            if (w.progress >= 1 && !w.complete) {
              w.complete = true;
              w.sparkTimer = 1.6;
              state.score += 150;
              audio.play("wardChime", 0.92, 0.04, 80);
              atmo.triggerShake(5);
              const wp = normToScreen(rect, ws.nx, ws.ny);
              atmo.spawnBurst(wp.x, wp.y, 26, "#f6cf6e", "spark", 110);
              atmo.spawnBurst(wp.x, wp.y, 22, "#c084fc", "spark", 95);
              this.activeWardIndex = -1;
              if (this.isComplete(state)) {
                ui.showToast("All three Seals of Solomon pulse with violet fire! The boundary holds.");
              } else {
                ui.showToast(`Ward ${w.id} inscribed\u2014a golden-violet pulse grounds the floorboards.`);
              }
            }
          }
        }
        if (pointer.justUp) {
          this.activeWardIndex = -1;
        }
      }
    }
    render(ctx, state, rect, assets, time) {
      ctx.drawImage(assets.bgScene2, rect.x, rect.y, rect.w, rect.h);
      const s2 = state.scene2;
      const cx = rect.x + ELLIPSE_CX * rect.w;
      const cy = rect.y + ELLIPSE_CY * rect.h;
      const rx = ELLIPSE_RX * rect.w;
      const ry = ELLIPSE_RY * rect.h;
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
      ctx.save();
      for (let i = 0; i < SALT_COUNT; i++) {
        if (!s2.saltNodes[i]) continue;
        const a = this.getSaltNodePos(i);
        const b = this.getSaltNodePos((i + 1) % SALT_COUNT);
        const pa = normToScreen(rect, a.nx, a.ny);
        const pb = normToScreen(rect, b.nx, b.ny);
        if (s2.saltNodes[(i + 1) % SALT_COUNT]) {
          ctx.strokeStyle = s2.saltComplete ? "rgba(235, 246, 255, 0.92)" : "rgba(225, 240, 252, 0.85)";
          ctx.lineWidth = 7;
          ctx.lineCap = "round";
          ctx.shadowColor = s2.saltComplete ? "#b492ff" : "#d8eeff";
          ctx.shadowBlur = s2.saltComplete ? 14 : 6;
          ctx.beginPath();
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(pb.x, pb.y);
          ctx.stroke();
        } else {
          ctx.fillStyle = "rgba(240, 248, 255, 0.9)";
          ctx.beginPath();
          ctx.arc(pa.x, pa.y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      if (s2.saltComplete) {
        for (let i = 0; i < WARD_SPECS.length; i++) {
          const ws = WARD_SPECS[i];
          const w = s2.wards[i];
          const center = normToScreen(rect, ws.nx, ws.ny);
          const rad = rect.h * 0.056;
          ctx.save();
          ctx.strokeStyle = w.complete ? "rgba(196, 138, 255, 0.95)" : `rgba(218, 180, 104, ${0.55 + Math.sin(time * 3.5 + i) * 0.25})`;
          ctx.lineWidth = w.complete ? 3.2 : 2;
          ctx.shadowColor = w.complete ? "#a855f7" : "#d4a853";
          ctx.shadowBlur = w.complete ? 18 : 8;
          ctx.beginPath();
          ctx.ellipse(center.x, center.y, rad * 1.15, rad * 0.72, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = "rgba(235, 224, 198, 0.34)";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ws.points.forEach(([px, py], idx) => {
            const sx = center.x + px * rad * 0.78;
            const sy = center.y + py * rad * 0.48;
            if (idx === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          });
          ctx.stroke();
          if (w.progress > 0.02) {
            const totalSegs = ws.points.length - 1;
            const exact = w.progress * totalSegs;
            ctx.strokeStyle = w.complete ? "#f7d87c" : "#e8dcff";
            ctx.lineWidth = w.complete ? 4.5 : 4;
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            ctx.shadowColor = w.complete ? "#c084fc" : "#ffffff";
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
          ctx.font = "700 14px Spectral, Georgia, serif";
          ctx.textAlign = "center";
          ctx.fillStyle = w.complete ? "#f6d884" : "#e8dcc0";
          ctx.shadowColor = "#000";
          ctx.shadowBlur = 6;
          ctx.fillText(w.complete ? `${ws.id} \u2713` : `TRACE ${ws.id}`, center.x, center.y + rad * 0.96);
          ctx.restore();
        }
      }
      if (s2.lanternWarmth < 55 && !this.isComplete(state)) {
        const lp = normToScreen(rect, 0.79, 0.62);
        ctx.save();
        ctx.font = "700 14px Spectral, Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffcf70";
        ctx.shadowColor = "#000";
        ctx.shadowBlur = 8;
        ctx.fillText("FLAME FADING \u2014 FEED LANTERN", lp.x, lp.y);
        ctx.restore();
      }
    }
  };

  // src/scenes/scene3Binding.ts
  var CHAIN_PATHS = [
    { yLeft: 0.31, yRight: 0.41 },
    { yLeft: 0.47, yRight: 0.44 },
    { yLeft: 0.58, yRight: 0.54 }
  ];
  var PADLOCK_POS = [
    [0.495, 0.36],
    [0.535, 0.46],
    [0.47, 0.565]
  ];
  var LOCK_NX = 0.5;
  var LOCK_NY = 0.72;
  var Scene3Binding = class {
    draggingShroud = false;
    draggingChain = false;
    turningKey = false;
    update(dt, state, pointer, rect, audio, ui, atmo) {
      const s3 = state.scene3;
      if (!s3.shroudComplete && !state.modalOpen) {
        s3.whisperTimer -= dt;
        if (s3.whisperTimer <= 0) {
          s3.whisperTimer = 4.2 + Math.random() * 2.8;
          audio.play("whisper", 0.85, 0.08, 1200);
        }
      }
      if (state.modalOpen) return;
      if (!s3.shroudComplete) {
        if (pointer.justDown) {
          const nearPile = Math.hypot(pointer.nx - 0.22, pointer.ny - 0.72) < 0.16;
          const nearMirror = pointer.nx > 0.34 && pointer.nx < 0.66 && pointer.ny > 0.18 && pointer.ny < 0.82;
          if (nearPile || nearMirror) {
            this.draggingShroud = true;
          }
        }
        if (this.draggingShroud && pointer.down) {
          const lift = Math.max(0, -pointer.dy * 42e-4) + Math.max(0, pointer.dx * 28e-4);
          if (lift > 2e-3) {
            s3.shroudProgress = Math.min(1, s3.shroudProgress + lift);
            audio.play("velvetHeave", 0.65, 0.08, 420);
          }
          if (pointer.nx > 0.38 && pointer.nx < 0.62 && pointer.ny < 0.34) {
            s3.shroudProgress = Math.min(1, s3.shroudProgress + dt * 1.45);
          }
          if (s3.shroudProgress >= 0.98) {
            s3.shroudProgress = 1;
            s3.shroudComplete = true;
            this.draggingShroud = false;
            state.score += 200;
            audio.play("velvetHeave", 0.92);
            atmo.triggerShake(6);
            const mp = normToScreen(rect, 0.5, 0.32);
            atmo.spawnBurst(mp.x, mp.y, 24, "#c23645", "spark", 95);
            ui.showToast("Crimson velvet blinds the obsidian glass! The whispers dull to a muffled hum. Now coil the iron chains.");
          }
        }
        if (pointer.justUp) {
          this.draggingShroud = false;
        }
        return;
      }
      if (s3.chainsCoiled < 3) {
        const curPath = CHAIN_PATHS[s3.chainsCoiled];
        if (pointer.justDown) {
          if (pointer.nx > 0.28 && pointer.nx < 0.72 && Math.abs(pointer.ny - curPath.yLeft) < 0.18) {
            this.draggingChain = true;
          }
        }
        if (this.draggingChain && pointer.down) {
          const pull = Math.abs(pointer.dx) * 52e-4 + Math.abs(pointer.dy) * 18e-4;
          if (pull > 3e-3) {
            s3.chainDragProgress = Math.min(1, s3.chainDragProgress + pull);
            audio.play("chainClank", 0.7, 0.1, 260);
          }
          if (s3.chainDragProgress >= 0.95) {
            s3.chainsCoiled++;
            s3.chainDragProgress = 0;
            this.draggingChain = false;
            state.score += 120;
            audio.play("chainClank", 0.95);
            atmo.triggerShake(7);
            const cp = normToScreen(rect, 0.5, (curPath.yLeft + curPath.yRight) * 0.5);
            atmo.spawnBurst(cp.x, cp.y, 18, "#d4a853", "spark", 85);
            if (s3.chainsCoiled === 3) {
              ui.showToast("All three cold-iron chains are drawn taut! Snap the three combination padlocks shut.");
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
      if (s3.padlocksSnapped.some((p) => !p)) {
        if (pointer.justDown) {
          for (let i = 0; i < 3; i++) {
            if (s3.padlocksSnapped[i]) continue;
            const [px, py] = PADLOCK_POS[i];
            if (Math.hypot(pointer.nx - px, pointer.ny - py) < 0.075) {
              s3.padlocksSnapped[i] = true;
              state.score += 90;
              audio.play("padlockSnap", 0.95, 0.04, 60);
              atmo.triggerShake(4);
              const sp = normToScreen(rect, px, py);
              atmo.spawnBurst(sp.x, sp.y, 20, "#f5cc6b", "spark", 90);
              const snapped = s3.padlocksSnapped.filter(Boolean).length;
              if (snapped === 3) {
                ui.showToast("Click, click, click! Now insert and turn the Serpentine Key in the lower anchor lock.");
              } else {
                ui.showToast(`Padlock ${snapped} of 3 snapped shut.`);
              }
              break;
            }
          }
        }
        return;
      }
      if (!s3.bindingComplete) {
        if (pointer.justDown && Math.hypot(pointer.nx - LOCK_NX, pointer.ny - LOCK_NY) < 0.11) {
          const kp = normToScreen(rect, LOCK_NX, LOCK_NY);
          if (!s3.keyInserted) {
            s3.keyInserted = true;
            s3.keyTurnProgress = Math.max(s3.keyTurnProgress, 0.15);
            audio.play("keyHum", 0.85);
            atmo.spawnBurst(kp.x, kp.y, 12, "#f5cc6b", "spark", 75);
            ui.showToast("Serpentine Key seated! Hold or click again to turn the anchor lock.");
          } else {
            s3.keyTurnProgress = Math.min(1, s3.keyTurnProgress + 0.34);
            audio.play("keyTurn", 0.82, 0.04, 120);
            atmo.spawnBurst(kp.x, kp.y, 10, "#f5cc6b", "spark", 70);
          }
          this.turningKey = true;
        }
        if (this.turningKey && pointer.down) {
          s3.keyTurnProgress = Math.min(1, s3.keyTurnProgress + dt * 1.25 + Math.hypot(pointer.dx, pointer.dy) * 4e-3);
          audio.play("keyTurn", 0.72, 0.04, 420);
        }
        if (s3.keyTurnProgress >= 1) {
          s3.keyTurnProgress = 1;
          s3.bindingComplete = true;
          this.turningKey = false;
          state.score += 250;
          audio.play("wardChime", 0.95);
          atmo.triggerShake(10);
          const kp = normToScreen(rect, LOCK_NX, LOCK_NY);
          atmo.spawnBurst(kp.x, kp.y, 38, "#f7d272", "spark", 140);
          atmo.spawnBurst(kp.x, kp.y, 26, "#c084fc", "spark", 120);
          ui.showToast("A deep iron resonance grounds the mirror! Retreat to the heavy attic door.");
        }
        if (pointer.justUp) {
          this.turningKey = false;
        }
      }
    }
    render(ctx, state, rect, assets, time) {
      ctx.drawImage(assets.bgScene3, rect.x, rect.y, rect.w, rect.h);
      const s3 = state.scene3;
      if (!s3.shroudComplete) {
        const ml = rect.x + 0.425 * rect.w;
        const mt = rect.y + 0.21 * rect.h;
        const mw = 0.15 * rect.w;
        const mh = 0.56 * rect.h;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(ml, mt, mw, mh, [mw * 0.5, mw * 0.5, 6, 6]);
        ctx.clip();
        for (let i = 0; i < 6; i++) {
          const yOff = mt + (time * 28 + i * mh * 0.18) % mh;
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
      const shroudW = rect.w * 0.28;
      const shroudH = rect.h * 0.74;
      const startX = rect.x + 0.2 * rect.w;
      const startY = rect.y + 0.73 * rect.h;
      const endX = rect.x + 0.5 * rect.w;
      const endY = rect.y + 0.48 * rect.h;
      const p = s3.shroudProgress;
      const curX = startX + (endX - startX) * p;
      const curY = startY + (endY - startY) * p - Math.sin(p * Math.PI) * rect.h * 0.12;
      const curW = shroudW * (0.52 + 0.48 * p);
      const curH = shroudH * (0.36 + 0.64 * p);
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.85)";
      ctx.shadowBlur = 22;
      ctx.drawImage(assets.spriteShroud, curX - curW * 0.5, curY - curH * 0.5, curW, curH);
      ctx.restore();
      if (!s3.shroudComplete) {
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
        this.drawPromptPill(ctx, startX, startY - curH * 0.52, "DRAG CRIMSON SHROUD OVER MIRROR \u2191");
      }
      if (s3.shroudComplete) {
        for (let i = 0; i < 3; i++) {
          const path = CHAIN_PATHS[i];
          const pL = normToScreen(rect, 0.37, path.yLeft);
          const pR = normToScreen(rect, 0.63, path.yRight);
          if (i < s3.chainsCoiled) {
            this.drawIronChain(ctx, pL.x, pL.y, pR.x, pR.y, 1);
          } else if (i === s3.chainsCoiled) {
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
            this.drawPromptPill(ctx, (pL.x + pR.x) * 0.5, pL.y - 24, `DRAG IRON CHAIN ${i + 1}/3 \u2192`);
          }
        }
      }
      if (s3.chainsCoiled >= 3) {
        for (let i = 0; i < 3; i++) {
          const [px, py] = PADLOCK_POS[i];
          const pos = normToScreen(rect, px, py);
          const sz = rect.h * 0.095;
          const locked = s3.padlocksSnapped[i];
          ctx.save();
          ctx.globalAlpha = locked ? 1 : 0.72 + Math.sin(time * 4.5 + i) * 0.2;
          if (!locked) {
            ctx.strokeStyle = "#f2c96d";
            ctx.lineWidth = 2.4;
            ctx.shadowColor = "#f2c96d";
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, sz * 0.56, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.drawImage(assets.spritePadlock, pos.x - sz * 0.5, pos.y - sz * 0.5, sz, sz);
          ctx.restore();
        }
      }
      if (s3.padlocksSnapped.every(Boolean)) {
        const lp = normToScreen(rect, LOCK_NX, LOCK_NY);
        const r = rect.h * 0.056;
        const pulse = 1 + Math.sin(time * 4.2) * 0.06;
        ctx.save();
        const plateGrad = ctx.createRadialGradient(lp.x - r * 0.25, lp.y - r * 0.25, r * 0.1, lp.x, lp.y, r * 0.92);
        plateGrad.addColorStop(0, "#5a4427");
        plateGrad.addColorStop(0.55, "#2b2016");
        plateGrad.addColorStop(1, "#120d0a");
        ctx.fillStyle = plateGrad;
        ctx.shadowColor = "rgba(0, 0, 0, 0.9)";
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, r * 0.88, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = s3.bindingComplete ? "#c084fc" : "#b88b43";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, r * 0.72, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#070506";
        ctx.strokeStyle = "rgba(242, 201, 109, 0.65)";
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
        ctx.strokeStyle = s3.bindingComplete ? "#c084fc" : "#f2c96d";
        ctx.lineWidth = 3;
        ctx.shadowColor = s3.bindingComplete ? "#a855f7" : "#f2c96d";
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, r * (s3.bindingComplete ? 1.02 : pulse), 0, Math.PI * 2);
        ctx.stroke();
        if (s3.keyInserted && !s3.bindingComplete && s3.keyTurnProgress > 0) {
          ctx.strokeStyle = "#ffe28a";
          ctx.lineWidth = 5;
          ctx.lineCap = "round";
          ctx.shadowColor = "#f7d272";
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
        if (s3.keyInserted || s3.bindingComplete) {
          const kh = rect.h * 0.14;
          const kw = kh * 0.52;
          ctx.save();
          ctx.translate(lp.x, lp.y);
          ctx.rotate(s3.keyTurnProgress * Math.PI * 0.5);
          ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
          ctx.shadowBlur = 12;
          ctx.drawImage(assets.spriteKey, -kw * 0.5, -kh * 0.5, kw, kh);
          ctx.restore();
        }
        ctx.restore();
        const promptY = lp.y - r * 1.35 - 16;
        if (s3.bindingComplete) {
          this.drawPromptPill(ctx, lp.x, promptY, "MIRROR ANCHORED \u2713", "#e9d5ff", "rgba(192, 132, 252, 0.8)");
        } else if (s3.keyInserted) {
          const pct = Math.min(99, Math.round(s3.keyTurnProgress * 100));
          this.drawPromptPill(ctx, lp.x, promptY, `HOLD OR CLICK TO TURN KEY (${pct}%)`);
        } else {
          this.drawPromptPill(ctx, lp.x, promptY, "CLICK TO INSERT & TURN SERPENTINE KEY");
        }
      }
    }
    drawPromptPill(ctx, x, y, label, textColor = "#f7e5bc", borderColor = "rgba(212, 168, 83, 0.72)") {
      ctx.save();
      ctx.font = "700 13px Spectral, Georgia, serif";
      const w = ctx.measureText(label).width + 22;
      const h = 28;
      const viewW = ctx.canvas.clientWidth || 1280;
      const viewH = ctx.canvas.clientHeight || 720;
      const bx = Math.max(12, Math.min(viewW - w - 12, x - w * 0.5));
      const by = Math.max(64, Math.min(viewH - h - 76, y - h * 0.5));
      ctx.fillStyle = "rgba(12, 10, 10, 0.90)";
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1.2;
      ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.roundRect(bx, by, w, h, 3);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = textColor;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, bx + w * 0.5, by + h * 0.5 + 1);
      ctx.restore();
    }
    drawIronChain(ctx, x0, y0, x1, y1, progress) {
      const links = 15;
      const count = Math.max(1, Math.floor(links * progress));
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.85)";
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
        ctx.strokeStyle = i % 2 === 0 ? "#5c4b41" : "#7b6557";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(0, 0, 12, 6, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "rgba(218, 178, 130, 0.35)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(0, -1, 10, 4, 0, 0, Math.PI);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
  };

  // src/scenes/scene4Seal.ts
  var BOLT_Y = [0.36, 0.62];
  var Scene4Seal = class {
    draggingDoor = false;
    draggingBolt = -1;
    update(dt, state, pointer, rect, audio, ui, atmo, onFinish) {
      void dt;
      const s4 = state.scene4;
      if (state.modalOpen) return;
      if (!s4.doorClosed) {
        if (pointer.justDown && pointer.nx > 0.33 && pointer.nx < 0.68 && pointer.ny > 0.22 && pointer.ny < 0.8) {
          this.draggingDoor = true;
        }
        if (this.draggingDoor && pointer.down) {
          const push = Math.max(0, pointer.dx * 65e-4);
          s4.doorDragProgress = Math.min(1, s4.doorDragProgress + push);
          if (s4.doorDragProgress >= 0.88) {
            this.slamDoor(state, rect, audio, atmo, ui);
          }
        }
        if (pointer.justUp && this.draggingDoor) {
          if (s4.doorDragProgress < 0.15) {
            this.slamDoor(state, rect, audio, atmo, ui);
          }
          this.draggingDoor = false;
        }
        return;
      }
      if (!s4.boltsSlid[0] || !s4.boltsSlid[1]) {
        if (pointer.justDown) {
          for (let i = 0; i < 2; i++) {
            if (s4.boltsSlid[i]) continue;
            if (pointer.nx > 0.48 && pointer.nx < 0.7 && Math.abs(pointer.ny - BOLT_Y[i]) < 0.095) {
              this.draggingBolt = i;
              break;
            }
          }
        }
        if (this.draggingBolt >= 0 && pointer.down) {
          const i = this.draggingBolt;
          const slide = Math.max(0, pointer.dx * 9e-3);
          s4.boltDragProgress[i] = Math.min(1, s4.boltDragProgress[i] + slide);
          if (slide > 0.01) audio.play("boltSlide", 0.55, 0.05, 300);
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
      if (!s4.briefcaseLocked) {
        if (pointer.justDown && Math.hypot(pointer.nx - 0.81, pointer.ny - 0.58) < 0.14) {
          s4.recordsPacked = true;
          audio.play("pickup", 0.8);
          ui.openBriefcaseModal(() => {
            s4.briefcaseLocked = true;
            state.score += 200;
            const bp = normToScreen(rect, 0.81, 0.58);
            atmo.spawnBurst(bp.x, bp.y, 20, "#f2c96d", "spark", 85);
            ui.showToast("The journal and key are locked away. Pick up your brass lantern to depart.");
          });
        }
        return;
      }
      if (!s4.lanternPickedUp) {
        if (pointer.justDown && Math.hypot(pointer.nx - 0.265, pointer.ny - 0.73) < 0.13) {
          s4.lanternPickedUp = true;
          state.score += 250;
          audio.play("pickup", 0.88);
          audio.play("watchTick", 0.7);
          ui.showToast("You lift the brass lantern and descend into the winter fog...");
          onFinish();
        }
      }
    }
    slamDoor(state, rect, audio, atmo, ui) {
      state.scene4.doorClosed = true;
      state.scene4.doorDragProgress = 1;
      state.score += 120;
      audio.play("doorSlam", 0.98);
      atmo.triggerShake(11);
      const dp = normToScreen(rect, 0.58, 0.5);
      atmo.spawnBurst(dp.x, dp.y, 24, "#cbd5e1", "salt", 110);
      ui.showToast("The heavy iron-banded timber door slams shut! Slide both iron strap-bolts into place.");
    }
    lockBolt(idx, state, rect, audio, atmo, ui) {
      state.scene4.boltsSlid[idx] = true;
      state.scene4.boltDragProgress[idx] = 1;
      state.score += 100;
      audio.play("boltSlide", 0.95);
      atmo.triggerShake(5);
      const bp = normToScreen(rect, 0.64, BOLT_Y[idx]);
      atmo.spawnBurst(bp.x, bp.y, 16, "#f0c467", "spark", 75);
      if (state.scene4.boltsSlid[0] && state.scene4.boltsSlid[1]) {
        ui.showToast("The attic is bolted shut. Now seal the journal and serpentine key inside the leather briefcase.");
      } else {
        ui.showToast("Iron strap-bolt driven home. Slide the second bolt.");
      }
    }
    render(ctx, state, rect, assets, time) {
      ctx.drawImage(assets.bgScene4, rect.x, rect.y, rect.w, rect.h);
      const s4 = state.scene4;
      if (s4.doorClosed || s4.doorDragProgress > 0.04) {
        const doorX = rect.x + 0.505 * rect.w;
        const doorY = rect.y + 0.228 * rect.h;
        const fullW = 0.165 * rect.w;
        const doorH = 0.555 * rect.h;
        const curW = fullW * (s4.doorClosed ? 1 : s4.doorDragProgress);
        ctx.save();
        const woodGrad = ctx.createLinearGradient(doorX, doorY, doorX + curW, doorY);
        woodGrad.addColorStop(0, "#2a2018");
        woodGrad.addColorStop(0.5, "#3a2c20");
        woodGrad.addColorStop(1, "#231a13");
        ctx.fillStyle = woodGrad;
        ctx.fillRect(doorX, doorY, curW, doorH);
        ctx.strokeStyle = "rgba(10, 7, 5, 0.72)";
        ctx.lineWidth = 2;
        for (let i = 1; i < 4; i++) {
          const px = doorX + curW * i / 4;
          ctx.beginPath();
          ctx.moveTo(px, doorY);
          ctx.lineTo(px, doorY + doorH);
          ctx.stroke();
        }
        ctx.fillStyle = "#25262a";
        for (const bandY of [0.18, 0.52, 0.84]) {
          const by = doorY + doorH * bandY;
          ctx.fillRect(doorX, by, curW, 14);
          ctx.fillStyle = "#504b46";
          for (let r = 0; r < 4; r++) {
            ctx.beginPath();
            ctx.arc(doorX + curW * (0.14 + r * 0.24), by + 7, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = "#25262a";
        }
        ctx.strokeStyle = "#14100d";
        ctx.lineWidth = 4;
        ctx.strokeRect(doorX, doorY, curW, doorH);
        ctx.restore();
      } else {
        const dp = normToScreen(rect, 0.44, 0.48);
        this.drawBeacon(ctx, dp.x, dp.y, "SLAM DOOR SHUT \u2192", time);
      }
      if (s4.doorClosed) {
        for (let i = 0; i < 2; i++) {
          const locked = s4.boltsSlid[i];
          const prog = locked ? 1 : s4.boltDragProgress[i];
          const base = normToScreen(rect, 0.54, BOLT_Y[i]);
          const slidePx = prog * rect.w * 0.09;
          ctx.save();
          ctx.fillStyle = "#18181b";
          ctx.strokeStyle = locked ? "#d4a853" : "#6c665f";
          ctx.lineWidth = 2;
          ctx.fillRect(base.x - 10, base.y - 10, rect.w * 0.14, 20);
          ctx.strokeRect(base.x - 10, base.y - 10, rect.w * 0.14, 20);
          ctx.fillStyle = locked ? "#7c6b53" : "#535760";
          ctx.fillRect(base.x - 6 + slidePx, base.y - 6, rect.w * 0.08, 12);
          ctx.fillStyle = locked ? "#e5ba62" : "#c79a4b";
          ctx.beginPath();
          ctx.arc(base.x + 10 + slidePx, base.y, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          if (!locked) {
            this.drawBeacon(ctx, base.x + rect.w * 0.05, base.y - 24, `SLIDE BOLT ${i + 1} \u2192`, time);
          }
        }
      }
      if (s4.boltsSlid[0] && s4.boltsSlid[1] && !s4.briefcaseLocked) {
        const bp = normToScreen(rect, 0.81, 0.55);
        this.drawBeacon(ctx, bp.x, bp.y, "PACK & LOCK BRIEFCASE", time);
      }
      if (s4.briefcaseLocked && !s4.lanternPickedUp) {
        const lp = normToScreen(rect, 0.265, 0.67);
        this.drawBeacon(ctx, lp.x, lp.y, "TAKE LANTERN & DEPART", time);
      }
    }
    drawBeacon(ctx, x, y, label, time) {
      ctx.save();
      const r = 13 + Math.sin(time * 3.8) * 2.5;
      ctx.strokeStyle = "rgba(232, 188, 102, 0.92)";
      ctx.lineWidth = 2.2;
      ctx.shadowColor = "#e5b254";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = "700 13px Spectral, Georgia, serif";
      const w = ctx.measureText(label).width + 20;
      const h = 26;
      const viewW = ctx.canvas.clientWidth || 1280;
      const viewH = ctx.canvas.clientHeight || 720;
      const bx = Math.max(12, Math.min(viewW - w - 12, x - w * 0.5));
      const by = Math.max(64, Math.min(viewH - h - 76, y - r - h - 6));
      ctx.fillStyle = "rgba(12, 10, 10, 0.88)";
      ctx.strokeStyle = "rgba(212, 168, 83, 0.65)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, w, h, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f6e7c5";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, bx + w * 0.5, by + h * 0.5 + 1);
      ctx.restore();
    }
  };

  // src/ui.ts
  var UIController = class {
    constructor(state, audio, onStart, onReplay, onOpenJournal) {
      this.state = state;
      this.audio = audio;
      this.onStart = onStart;
      this.onReplay = onReplay;
      this.onOpenJournal = onOpenJournal;
      const startBtn = document.getElementById("btn-start");
      startBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.onStart();
      });
      this.titleOverlay.addEventListener("click", () => {
        if (this.state.scene === "title") this.onStart();
      });
      this.btnMute.addEventListener("click", () => {
        const muted = this.audio.toggleMute();
        this.btnMute.textContent = muted ? "Sound: Off" : "Sound: On";
      });
      this.btnJournal.addEventListener("click", () => {
        this.onOpenJournal();
      });
      document.getElementById("btn-cta-amazon")?.addEventListener("click", () => {
        this.audio.play("page", 0.65);
        this.endingNote.textContent = 'Search "The Dark Mirror of Shades" on Amazon / Kindle Direct Publishing to continue Julian Blackwood\u2019s story.';
        window.open("https://link.amazon/B09IygqbS", "_blank", "noopener,noreferrer");
      });
      document.getElementById("btn-cta-site")?.addEventListener("click", () => {
        this.audio.play("page", 0.65);
        this.endingNote.textContent = "Visit patrickbarberwritings.com for chapters, lore notes, and upcoming releases.";
        window.open("https://patrickbarberwritings.com", "_blank", "noopener,noreferrer");
      });
      document.getElementById("btn-replay")?.addEventListener("click", () => {
        this.endingNote.textContent = "";
        this.onReplay();
      });
    }
    state;
    audio;
    onStart;
    onReplay;
    onOpenJournal;
    titleOverlay = document.getElementById("title-overlay");
    endingOverlay = document.getElementById("ending-overlay");
    hud = document.getElementById("hud");
    sceneTag = document.getElementById("hud-scene-tag");
    objectiveText = document.getElementById("hud-objective");
    lanternMeter = document.getElementById("lantern-meter");
    lanternFill = document.getElementById("lantern-fill");
    btnJournal = document.getElementById("btn-journal");
    btnMute = document.getElementById("btn-mute");
    toastEl = document.getElementById("narrative-toast");
    satchelBar = document.getElementById("satchel-bar");
    ctaRow = document.getElementById("scene-cta-row");
    modal = document.getElementById("inspect-modal");
    modalBox = document.getElementById("modal-box");
    modalTitle = document.getElementById("modal-title");
    modalVisual = document.getElementById("modal-visual");
    modalBody = document.getElementById("modal-body");
    modalActions = document.getElementById("modal-actions");
    endingNote = document.getElementById("ending-note");
    toastTimer = 0;
    modalCloseCb = null;
    watchAnimRaf = 0;
    lastCtaKey = "";
    showToast(message, duration = 4.6) {
      this.toastEl.textContent = message;
      this.toastEl.classList.add("visible");
      this.toastTimer = duration;
    }
    updateToast(dt) {
      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) {
          this.toastEl.classList.remove("visible");
        }
      }
    }
    openModal(cfg) {
      this.closeModal(false);
      this.state.modalOpen = true;
      this.modalBox.classList.toggle("parchment", Boolean(cfg.parchment));
      this.modalTitle.textContent = cfg.title;
      this.modalVisual.innerHTML = cfg.visualHtml ?? "";
      this.modalBody.innerHTML = cfg.bodyHtml;
      this.modalActions.innerHTML = "";
      this.modalCloseCb = cfg.onClose ?? null;
      for (const act of cfg.actions) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = act.primary ? "gothic-btn" : "gothic-btn secondary";
        btn.textContent = act.label;
        btn.addEventListener("click", () => act.onClick());
        this.modalActions.appendChild(btn);
      }
      this.modal.classList.remove("hidden");
    }
    closeModal(runCallback = true) {
      if (this.watchAnimRaf) {
        cancelAnimationFrame(this.watchAnimRaf);
        this.watchAnimRaf = 0;
      }
      this.modal.classList.add("hidden");
      this.state.modalOpen = false;
      if (runCallback && this.modalCloseCb) {
        const cb = this.modalCloseCb;
        this.modalCloseCb = null;
        cb();
      } else {
        this.modalCloseCb = null;
      }
    }
    openJournalModal() {
      this.audio.play("page", 0.85);
      this.state.inventory.journalRead = true;
      this.openModal({
        title: "Voyages & Esoterica (1888\u20131894)",
        parchment: true,
        bodyHtml: `
        <p style="margin-top:0; font-size:0.92em; opacity:0.8;"><strong>Cape Despair \u2014 December 1894</strong><br/>
        Transcribed from the 1612 ledger of Lord George Blackwood:</p>
        <div class="modal-quote">
          \u201CCrimson Velvet to blind the eye, Cold Iron chains to bind the frame, Three Seals of Solomon to ground the threshold.\u201D
        </div>
        <p style="margin-bottom:0;">
          <strong>Perimeter Wards:</strong> Ring the obsidian arch in consecrated sea salt, then inscribe the three Enochian glyphs \u2014 <strong>GED</strong>, <strong>PAL</strong>, and <strong>DRUX</strong> \u2014 in silver-nitrate chalk. Feed the brass lantern with bay-laurel oil lest the sub-zero glass snuff the flame.
        </p>
      `,
        actions: [
          {
            label: "Close Journal",
            primary: true,
            onClick: () => {
              this.audio.play("page", 0.65);
              this.closeModal();
            }
          }
        ]
      });
    }
    openPocketWatchModal() {
      this.audio.play("watchTick", 0.85);
      this.state.inventory.watchInspected = true;
      this.openModal({
        title: "Captain\u2019s Brass Pocket Watch",
        visualHtml: `<canvas id="watch-canvas" width="160" height="160" style="width:140px;height:140px;"></canvas>`,
        bodyHtml: `
        <p style="text-align:center; margin:0;">
          The brass casing is rimed with frost. Beneath the cracked crystal, the slender second hand <strong>stutters counter-clockwise</strong>\u2014dragging time backward toward the glass.
        </p>
      `,
        actions: [
          {
            label: "Put Away",
            primary: true,
            onClick: () => this.closeModal()
          }
        ]
      });
      const c = document.getElementById("watch-canvas");
      if (!c) return;
      const g = c.getContext("2d");
      if (!g) return;
      let angle = -Math.PI / 2;
      let accum = 0;
      let lastTs = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.1, (now - lastTs) / 1e3);
        lastTs = now;
        accum += dt;
        if (accum >= 0.42) {
          accum = 0;
          angle -= Math.PI / 30 * (Math.random() < 0.35 ? 2 : 1);
          this.audio.play("watchTick", 0.45, 0.08, 350);
        }
        g.clearRect(0, 0, 160, 160);
        g.save();
        g.translate(80, 80);
        g.fillStyle = "#2b2014";
        g.beginPath();
        g.arc(0, 0, 72, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = "#d4a853";
        g.lineWidth = 6;
        g.stroke();
        g.fillStyle = "#e7dcc2";
        g.beginPath();
        g.arc(0, 0, 62, 0, Math.PI * 2);
        g.fill();
        for (let i = 0; i < 12; i++) {
          const a = i / 12 * Math.PI * 2;
          g.strokeStyle = "#241910";
          g.lineWidth = i % 3 === 0 ? 3 : 1.5;
          g.beginPath();
          g.moveTo(Math.cos(a) * 50, Math.sin(a) * 50);
          g.lineTo(Math.cos(a) * 58, Math.sin(a) * 58);
          g.stroke();
        }
        g.strokeStyle = "#1e1610";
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
        const jitter = Math.sin(now * 0.03) * 0.05;
        g.strokeStyle = "#8b1e28";
        g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.cos(angle + jitter) * 52, Math.sin(angle + jitter) * 52);
        g.stroke();
        g.fillStyle = "#b98d3c";
        g.beginPath();
        g.arc(0, 0, 5, 0, Math.PI * 2);
        g.fill();
        g.restore();
        this.watchAnimRaf = requestAnimationFrame(tick);
      };
      this.watchAnimRaf = requestAnimationFrame(tick);
    }
    openCompassModal() {
      this.audio.play("pickup", 0.65);
      this.state.inventory.compassInspected = true;
      this.openModal({
        title: "Mariner\u2019s Brass Compass",
        visualHtml: `<canvas id="compass-canvas" width="160" height="160" style="width:140px;height:140px;"></canvas>`,
        bodyHtml: `
        <p style="text-align:center; margin:0;">
          North means nothing in this attic. The magnetized needle <strong>shivers violently toward the obsidian mirror</strong>, pulled by an unseen dimensional tide.
        </p>
      `,
        actions: [
          {
            label: "Set Down",
            primary: true,
            onClick: () => this.closeModal()
          }
        ]
      });
      const c = document.getElementById("compass-canvas");
      if (!c) return;
      const g = c.getContext("2d");
      if (!g) return;
      const draw = (now) => {
        g.clearRect(0, 0, 160, 160);
        g.save();
        g.translate(80, 80);
        g.fillStyle = "#251d14";
        g.beginPath();
        g.arc(0, 0, 72, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = "#c89b44";
        g.lineWidth = 6;
        g.stroke();
        g.fillStyle = "#dfd2b5";
        g.beginPath();
        g.arc(0, 0, 62, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#2a1f15";
        g.font = "700 14px Spectral, Georgia, serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText("N", 0, -48);
        g.fillText("S", 0, 48);
        g.fillText("E", 48, 0);
        g.fillText("W", -48, 0);
        const shiver = -Math.PI * 0.56 + Math.sin(now * 0.042) * 0.12 + Math.sin(now * 0.097) * 0.07;
        g.rotate(shiver);
        g.fillStyle = "#8b1e28";
        g.beginPath();
        g.moveTo(0, -46);
        g.lineTo(7, 0);
        g.lineTo(-7, 0);
        g.closePath();
        g.fill();
        g.fillStyle = "#2b2a29";
        g.beginPath();
        g.moveTo(0, 42);
        g.lineTo(7, 0);
        g.lineTo(-7, 0);
        g.closePath();
        g.fill();
        g.fillStyle = "#d4a853";
        g.beginPath();
        g.arc(0, 0, 5, 0, Math.PI * 2);
        g.fill();
        g.restore();
        this.watchAnimRaf = requestAnimationFrame(draw);
      };
      this.watchAnimRaf = requestAnimationFrame(draw);
    }
    openKeyInspectModal(onTake) {
      this.audio.play("keyHum", 0.85);
      this.openModal({
        title: "Serpentine Orichalcum Key",
        visualHtml: `<img src="assets/sprites/serpentine_key.png" alt="Serpentine Key" style="height:150px; filter:drop-shadow(0 0 14px rgba(212,168,83,0.45));" />`,
        bodyHtml: `
        <p style="text-align:center; margin:0;">
          Cast from ancient tarnished orichalcum. The coiled twin-serpent bow is ice-cold, yet the <strong>pre-Sumerian glyphs along its shaft hum faintly</strong> against your gloved palm.
        </p>
      `,
        actions: [
          {
            label: "Take Serpentine Key",
            primary: true,
            onClick: () => {
              onTake();
              this.closeModal();
            }
          }
        ]
      });
    }
    openBriefcaseModal(onSealed) {
      const dials = this.state.scene4.briefcaseDials;
      let spins = 0;
      const renderDials = () => {
        const container = document.getElementById("dial-container");
        if (!container) return;
        container.innerHTML = "";
        for (let i = 0; i < 3; i++) {
          const unit = document.createElement("div");
          unit.className = "dial-unit";
          const up = document.createElement("button");
          up.className = "dial-btn";
          up.textContent = "\u25B2";
          up.addEventListener("click", () => {
            dials[i] = (dials[i] + 1) % 10;
            spins++;
            this.audio.play("dialClick", 0.8, 0.05, 40);
            renderDials();
          });
          const val = document.createElement("div");
          val.className = "dial-val";
          val.textContent = String(dials[i]);
          const dn = document.createElement("button");
          dn.className = "dial-btn";
          dn.textContent = "\u25BC";
          dn.addEventListener("click", () => {
            dials[i] = (dials[i] + 9) % 10;
            spins++;
            this.audio.play("dialClick", 0.8, 0.05, 40);
            renderDials();
          });
          unit.append(up, val, dn);
          container.appendChild(unit);
        }
      };
      this.openModal({
        title: "Brass-Cornered Leather Briefcase",
        bodyHtml: `
        <p style="text-align:center; margin-top:0;">
          You lay <em>Voyages &amp; Esoterica</em> and the Serpentine Orichalcum Key inside the velvet lining and snap the lid shut.<br/>
          <strong>Spin the three brass combination dials</strong> to scramble and lock the records forever.
        </p>
        <div class="dial-row" id="dial-container"></div>
      `,
        actions: [
          {
            label: "Lock Briefcase",
            primary: true,
            onClick: () => {
              if (spins === 0) {
                dials[0] = (dials[0] + 3) % 10;
                dials[1] = (dials[1] + 7) % 10;
                dials[2] = (dials[2] + 5) % 10;
              }
              this.audio.play("padlockSnap", 0.9);
              onSealed();
              this.closeModal();
            }
          }
        ]
      });
      renderDials();
    }
    syncHud(sceneActions) {
      const s = this.state;
      this.titleOverlay.classList.toggle("hidden", s.scene !== "title");
      this.endingOverlay.classList.toggle("hidden", s.scene !== "ending");
      this.hud.classList.toggle("hidden", s.scene === "title" || s.scene === "ending");
      this.btnJournal.classList.toggle("hidden", !s.inventory.journalRead || s.scene === "scene4");
      const showWarmth = s.scene === "scene2";
      this.lanternMeter.classList.toggle("visible", showWarmth);
      if (showWarmth) {
        this.lanternFill.style.width = `${Math.max(0, Math.min(100, s.scene2.lanternWarmth))}%`;
      }
      const titles = {
        title: "PROLOGUE",
        scene1: "I \xB7 THE CAPTAIN\u2019S LOG (THE DESK)",
        scene2: "II \xB7 THE PERIMETER (THE FLOOR)",
        scene3: "III \xB7 THE BINDING (THE MIRROR)",
        scene4: "IV \xB7 THE SEAL (THE EXIT)",
        ending: "THE LAST ENTRY"
      };
      this.sceneTag.textContent = titles[s.scene];
      if (s.scene === "scene1") {
        const inv = s.inventory;
        if (!inv.journalRead) {
          this.objectiveText.textContent = "Inspect the open journal to read the 1612 containment instructions.";
        } else if (!inv.key || !inv.salt || !inv.chalk || !inv.lantern) {
          this.objectiveText.textContent = "Gather the Serpentine Key, Sea Salt, Chalk Pouch, and Brass Lantern.";
        } else {
          this.objectiveText.textContent = "Tools ready. Approach the obsidian mirror to draw the perimeter.";
        }
      } else if (s.scene === "scene2") {
        if (!s.scene2.saltComplete) {
          this.objectiveText.textContent = "Drag around the floor ring to pour the consecrated sea salt circle. Keep the lantern fed.";
        } else if (s.scene2.wards.some((w) => !w.complete)) {
          const rem = s.scene2.wards.filter((w) => !w.complete).map((w) => w.id).join(", ");
          this.objectiveText.textContent = `Trace the remaining Enochian wards in chalk: ${rem}. Guard the lantern flame!`;
        } else {
          this.objectiveText.textContent = "The perimeter holds. Step up to the mirror to blind and bind it.";
        }
      } else if (s.scene === "scene3") {
        if (!s.scene3.shroudComplete) {
          this.objectiveText.textContent = "Drag the crimson velvet shroud up and over the obsidian arch to blind the glass.";
        } else if (s.scene3.chainsCoiled < 3) {
          this.objectiveText.textContent = `Drag heavy iron chains across the shrouded frame (${s.scene3.chainsCoiled}/3).`;
        } else if (s.scene3.padlocksSnapped.some((p) => !p)) {
          const count = s.scene3.padlocksSnapped.filter(Boolean).length;
          this.objectiveText.textContent = `Snap the three combination padlocks shut (${count}/3).`;
        } else if (!s.scene3.bindingComplete) {
          this.objectiveText.textContent = "Click or hold the lower anchor lock to insert and turn the Serpentine Key.";
        } else {
          this.objectiveText.textContent = "The mirror is bound. Retreat to the heavy iron-banded attic door.";
        }
      } else if (s.scene === "scene4") {
        if (!s.scene4.doorClosed) {
          this.objectiveText.textContent = "Drag or click the heavy iron-banded attic door to slam it shut.";
        } else if (!s.scene4.boltsSlid[0] || !s.scene4.boltsSlid[1]) {
          this.objectiveText.textContent = "Slide both heavy iron strap-bolts across the door to bar the threshold.";
        } else if (!s.scene4.briefcaseLocked) {
          this.objectiveText.textContent = "Place the journal & serpentine key into the leather briefcase and spin the lock.";
        } else {
          this.objectiveText.textContent = "Pick up your brass lantern and descend the staircase into the fog.";
        }
      }
      if (s.scene === "scene1" || s.scene === "scene2" || s.scene === "scene3") {
        const items = [
          { label: "1612 Notes", owned: s.inventory.journalRead },
          { label: "Serpentine Key", owned: s.inventory.key },
          { label: "Sea Salt", owned: s.inventory.salt },
          { label: "Silver Chalk", owned: s.inventory.chalk },
          { label: "Brass Lantern", owned: s.inventory.lantern }
        ];
        this.satchelBar.innerHTML = items.map(
          (it) => `<span class="satchel-pill ${it.owned ? "owned" : ""}"><span class="satchel-dot"></span>${it.label}</span>`
        ).join("");
        this.satchelBar.style.display = "flex";
      } else {
        this.satchelBar.style.display = "none";
      }
      const ctaKey = sceneActions.map((a) => a.label).join("|");
      if (ctaKey !== this.lastCtaKey) {
        this.lastCtaKey = ctaKey;
        this.ctaRow.innerHTML = "";
        for (const act of sceneActions) {
          const b = document.createElement("button");
          b.type = "button";
          b.className = act.primary ? "gothic-btn" : "gothic-btn secondary";
          b.textContent = act.label;
          b.addEventListener("click", (e) => {
            e.stopPropagation();
            act.onClick();
          });
          this.ctaRow.appendChild(b);
        }
      }
    }
  };

  // src/main.ts
  function createInitialState() {
    return {
      screen: "title",
      scene: "title",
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
        compassInspected: false
      },
      scene2: {
        saltNodes: new Array(32).fill(false),
        saltComplete: false,
        wards: [
          { id: "GED", label: "GED", progress: 0, complete: false, sparkTimer: 0 },
          { id: "PAL", label: "PAL", progress: 0, complete: false, sparkTimer: 0 },
          { id: "DRUX", label: "DRUX", progress: 0, complete: false, sparkTimer: 0 }
        ],
        lanternWarmth: 100,
        oilPours: 0,
        bellowsPumps: 0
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
        whisperTimer: 2.5
      },
      scene4: {
        doorClosed: false,
        doorDragProgress: 0,
        boltsSlid: [false, false],
        boltDragProgress: [0, 0],
        recordsPacked: false,
        briefcaseLocked: false,
        briefcaseDials: [1, 8, 9],
        lanternPickedUp: false
      }
    };
  }
  async function boot() {
    const canvas = document.getElementById("game-canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas context unavailable");
    const state = createInitialState();
    const audio = new GameAudio();
    const atmo = new AtmosphereSystem();
    const scene1 = new Scene1Desk();
    const scene2 = new Scene2Perimeter();
    const scene3 = new Scene3Binding();
    const scene4 = new Scene4Seal();
    let assets = null;
    let viewW = window.innerWidth;
    let viewH = window.innerHeight;
    let sceneRect = { x: 0, y: 0, w: viewW, h: viewH };
    let fadeAlpha = 0;
    let endingTickTimer = 1.1;
    const pointer = {
      x: viewW * 0.5,
      y: viewH * 0.5,
      nx: 0.5,
      ny: 0.5,
      down: false,
      justDown: false,
      justUp: false,
      dx: 0,
      dy: 0
    };
    const transitionTo = (next) => {
      state.scene = next;
      fadeAlpha = 1;
      if (next === "title") {
        state.screen = "title";
      } else if (next === "ending") {
        state.screen = "gameover";
      } else {
        state.screen = "playing";
      }
      if (next === "scene1") {
        ui.showToast("December 1894. Read the 1612 ancestral notes and gather your binding tools.", 5);
      } else if (next === "scene2") {
        ui.showToast("Drag around the floorboards to trace the salt circle. Keep the brass lantern fed!", 5);
      } else if (next === "scene3") {
        ui.showToast("The mirror ripples like black mercury. Heave the crimson velvet shroud up and over the arch.", 5);
      } else if (next === "scene4") {
        ui.showToast("Slam the iron-banded attic door, slide both strap-bolts, and lock the records in the briefcase.", 5);
      }
    };
    const resetAll = () => {
      const fresh = createInitialState();
      Object.assign(state, fresh);
      ui.closeModal(false);
      transitionTo("scene1");
    };
    const startGame = () => {
      audio.unlockAndStartBgm();
      audio.play("page", 0.75);
      if (state.scene === "title") {
        transitionTo("scene1");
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
    const handleResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(viewW * dpr));
      canvas.height = Math.max(1, Math.floor(viewH * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    window.addEventListener("resize", handleResize);
    handleResize();
    const updatePointerPos = (clientX, clientY) => {
      pointer.dx += clientX - pointer.x;
      pointer.dy += clientY - pointer.y;
      pointer.x = clientX;
      pointer.y = clientY;
      const norm = screenToNorm(sceneRect, clientX, clientY);
      pointer.nx = norm.nx;
      pointer.ny = norm.ny;
      state.player.x = Math.round(norm.nx * 1e3) / 1e3;
      state.player.y = Math.round(norm.ny * 1e3) / 1e3;
    };
    canvas.addEventListener("pointerdown", (e) => {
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
    canvas.addEventListener("pointermove", (e) => {
      updatePointerPos(e.clientX, e.clientY);
    });
    const endPointer = (e) => {
      updatePointerPos(e.clientX, e.clientY);
      pointer.down = false;
      pointer.justUp = true;
    };
    canvas.addEventListener("pointerup", endPointer);
    canvas.addEventListener("pointercancel", endPointer);
    window.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && state.scene === "title") {
        e.preventDefault();
        startGame();
      } else if (e.key === "Escape" && state.modalOpen) {
        ui.closeModal();
      }
    });
    const getActiveBg = () => {
      if (!assets) return null;
      switch (state.scene) {
        case "title":
          return assets.bgTitle;
        case "scene1":
          return assets.bgScene1;
        case "scene2":
          return assets.bgScene2;
        case "scene3":
          return assets.bgScene3;
        case "scene4":
        case "ending":
          return assets.bgScene4;
      }
    };
    const stepSimulation = (dt) => {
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
      const frostLevel = state.scene === "scene2" ? Math.max(0.08, 1 - state.scene2.lanternWarmth / 100) : state.scene === "scene3" && !state.scene3.shroudComplete ? 0.28 : 0.14;
      atmo.update(dt, viewW, viewH, frostLevel, audio, state.scene !== "ending");
      const ctaButtons = [];
      if (state.scene === "scene1") {
        scene1.update(dt, state, pointer, sceneRect, audio, ui, atmo, () => transitionTo("scene2"));
        if (scene1.isReadyToAdvance(state)) {
          ctaButtons.push({
            label: "Approach the Mirror \u2192",
            primary: true,
            onClick: () => {
              audio.play("whisper", 0.65);
              transitionTo("scene2");
            }
          });
        }
      } else if (state.scene === "scene2") {
        scene2.update(dt, state, pointer, sceneRect, audio, ui, atmo);
        if (!scene2.isComplete(state)) {
          ctaButtons.push(
            {
              label: "Pump Bellows",
              onClick: () => scene2.pumpBellows(state, sceneRect, audio, atmo, ui)
            },
            {
              label: "Pour Bay-Laurel Oil",
              onClick: () => scene2.pourOil(state, sceneRect, audio, atmo, ui)
            }
          );
        } else {
          ctaButtons.push({
            label: "Step Up to the Mirror \u2192",
            primary: true,
            onClick: () => {
              audio.play("whisper", 0.8);
              transitionTo("scene3");
            }
          });
        }
      } else if (state.scene === "scene3") {
        scene3.update(dt, state, pointer, sceneRect, audio, ui, atmo);
        if (state.scene3.bindingComplete) {
          ctaButtons.push({
            label: "Retreat to Attic Door \u2192",
            primary: true,
            onClick: () => {
              audio.play("pickup", 0.7);
              transitionTo("scene4");
            }
          });
        }
      } else if (state.scene === "scene4") {
        scene4.update(dt, state, pointer, sceneRect, audio, ui, atmo, () => {
          setTimeout(() => transitionTo("ending"), 750);
        });
      } else if (state.scene === "ending") {
        endingTickTimer -= dt;
        if (endingTickTimer <= 0) {
          endingTickTimer = 1.25;
          audio.play("watchTick", 0.42, 0.04, 600);
        }
      }
      ui.syncHud(ctaButtons);
      pointer.justDown = false;
      pointer.justUp = false;
      pointer.dx = 0;
      pointer.dy = 0;
    };
    const renderFrame = () => {
      ctx.fillStyle = "#070607";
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
      if (state.scene === "title") {
        ctx.drawImage(assets.bgTitle, sceneRect.x, sceneRect.y, sceneRect.w, sceneRect.h);
        lanternNorm = { nx: 0.88, ny: 0.72 };
        frostLevel = 0.2;
      } else if (state.scene === "scene1") {
        scene1.render(ctx, state, sceneRect, assets, state.elapsed);
        lanternNorm = { nx: 0.765, ny: 0.55 };
      } else if (state.scene === "scene2") {
        scene2.render(ctx, state, sceneRect, assets, state.elapsed);
        lanternNorm = { nx: 0.79, ny: 0.75 };
        lanternWarmth = state.scene2.lanternWarmth;
        frostLevel = Math.max(0.08, 1 - lanternWarmth / 100);
      } else if (state.scene === "scene3") {
        scene3.render(ctx, state, sceneRect, assets, state.elapsed);
        lanternNorm = { nx: 0.88, ny: 0.77 };
        frostLevel = state.scene3.shroudComplete ? 0.12 : 0.28;
      } else if (state.scene === "scene4" || state.scene === "ending") {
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
    window.game = {
      state,
      sim(seconds) {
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
      skipToScene(scene) {
        if (scene !== "title") {
          state.inventory.journalRead = true;
          state.inventory.key = true;
          state.inventory.salt = true;
          state.inventory.chalk = true;
          state.inventory.lantern = true;
        }
        transitionTo(scene);
        renderFrame();
      }
    };
    await Promise.all([
      document.fonts.ready.catch(() => void 0),
      loadAssets().then((bank) => {
        assets = bank;
      }),
      audio.init().catch(() => void 0)
    ]);
    let lastTime = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1e3));
      lastTime = now;
      stepSimulation(dt);
      renderFrame();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  boot().catch((err) => {
    console.error("Boot error:", err);
  });
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL2Fzc2V0cy50cyIsICIuLi9zcmMvYXRtb3NwaGVyZS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtLnRzIiwgIi4uLy4uL29wdC9waWxsb3dmb3J0L3dlYi1raXQvYXVkaW8udHMiLCAiLi4vc3JjL2F1ZGlvLnRzIiwgIi4uL3NyYy9zY2VuZXMvc2NlbmUxRGVzay50cyIsICIuLi9zcmMvc2NlbmVzL3NjZW5lMlBlcmltZXRlci50cyIsICIuLi9zcmMvc2NlbmVzL3NjZW5lM0JpbmRpbmcudHMiLCAiLi4vc3JjL3NjZW5lcy9zY2VuZTRTZWFsLnRzIiwgIi4uL3NyYy91aS50cyIsICIuLi9zcmMvbWFpbi50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiaW1wb3J0IHR5cGUgeyBTY2VuZVJlY3QgfSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGludGVyZmFjZSBBc3NldEJhbmsge1xuICBiZ1RpdGxlOiBIVE1MSW1hZ2VFbGVtZW50O1xuICBiZ1NjZW5lMTogSFRNTEltYWdlRWxlbWVudDtcbiAgYmdTY2VuZTI6IEhUTUxJbWFnZUVsZW1lbnQ7XG4gIGJnU2NlbmUzOiBIVE1MSW1hZ2VFbGVtZW50O1xuICBiZ1NjZW5lNDogSFRNTEltYWdlRWxlbWVudDtcbiAgc3ByaXRlQ2hhbGs6IEhUTUxJbWFnZUVsZW1lbnQ7XG4gIHNwcml0ZUtleTogSFRNTEltYWdlRWxlbWVudDtcbiAgc3ByaXRlU2hyb3VkOiBIVE1MSW1hZ2VFbGVtZW50O1xuICBzcHJpdGVQYWRsb2NrOiBIVE1MSW1hZ2VFbGVtZW50O1xuICBwYXRjaFNjZW5lMUtleTogSFRNTEltYWdlRWxlbWVudDtcbiAgcGF0Y2hTY2VuZTFTYWx0OiBIVE1MSW1hZ2VFbGVtZW50O1xufVxuXG5mdW5jdGlvbiBsb2FkSW1hZ2Uoc3JjOiBzdHJpbmcpOiBQcm9taXNlPEhUTUxJbWFnZUVsZW1lbnQ+IHtcbiAgcmV0dXJuIG5ldyBQcm9taXNlKChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBjb25zdCBpbWcgPSBuZXcgSW1hZ2UoKTtcbiAgICBpbWcub25sb2FkID0gKCkgPT4gcmVzb2x2ZShpbWcpO1xuICAgIGltZy5vbmVycm9yID0gKCkgPT4gcmVqZWN0KG5ldyBFcnJvcihgRmFpbGVkIHRvIGxvYWQgaW1hZ2U6ICR7c3JjfWApKTtcbiAgICBpbWcuc3JjID0gc3JjO1xuICB9KTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRBc3NldHMoKTogUHJvbWlzZTxBc3NldEJhbms+IHtcbiAgY29uc3QgW1xuICAgIGJnVGl0bGUsXG4gICAgYmdTY2VuZTEsXG4gICAgYmdTY2VuZTIsXG4gICAgYmdTY2VuZTMsXG4gICAgYmdTY2VuZTQsXG4gICAgc3ByaXRlQ2hhbGssXG4gICAgc3ByaXRlS2V5LFxuICAgIHNwcml0ZVNocm91ZCxcbiAgICBzcHJpdGVQYWRsb2NrLFxuICAgIHBhdGNoU2NlbmUxS2V5LFxuICAgIHBhdGNoU2NlbmUxU2FsdCxcbiAgXSA9IGF3YWl0IFByb21pc2UuYWxsKFtcbiAgICBsb2FkSW1hZ2UoJ2Fzc2V0cy9iYWNrZ3JvdW5kcy90aXRsZV9rZXlhcnQuanBnJyksXG4gICAgbG9hZEltYWdlKCdhc3NldHMvYmFja2dyb3VuZHMvc2NlbmUxX2Rlc2suanBnJyksXG4gICAgbG9hZEltYWdlKCdhc3NldHMvYmFja2dyb3VuZHMvc2NlbmUyX2Zsb29yLnBuZycpLFxuICAgIGxvYWRJbWFnZSgnYXNzZXRzL2JhY2tncm91bmRzL3NjZW5lM19taXJyb3IucG5nJyksXG4gICAgbG9hZEltYWdlKCdhc3NldHMvYmFja2dyb3VuZHMvc2NlbmU0X2Rvb3IucG5nJyksXG4gICAgbG9hZEltYWdlKCdhc3NldHMvc3ByaXRlcy9jaGFsa19wb3VjaC5wbmcnKSxcbiAgICBsb2FkSW1hZ2UoJ2Fzc2V0cy9zcHJpdGVzL3NlcnBlbnRpbmVfa2V5LnBuZycpLFxuICAgIGxvYWRJbWFnZSgnYXNzZXRzL3Nwcml0ZXMvdmVsdmV0X3Nocm91ZC5wbmcnKSxcbiAgICBsb2FkSW1hZ2UoJ2Fzc2V0cy9zcHJpdGVzL3BhZGxvY2sucG5nJyksXG4gICAgbG9hZEltYWdlKCdhc3NldHMvc3ByaXRlcy9zY2VuZTFfcGF0Y2hfa2V5LnBuZycpLFxuICAgIGxvYWRJbWFnZSgnYXNzZXRzL3Nwcml0ZXMvc2NlbmUxX3BhdGNoX3NhbHQucG5nJyksXG4gIF0pO1xuXG4gIHJldHVybiB7XG4gICAgYmdUaXRsZSxcbiAgICBiZ1NjZW5lMSxcbiAgICBiZ1NjZW5lMixcbiAgICBiZ1NjZW5lMyxcbiAgICBiZ1NjZW5lNCxcbiAgICBzcHJpdGVDaGFsayxcbiAgICBzcHJpdGVLZXksXG4gICAgc3ByaXRlU2hyb3VkLFxuICAgIHNwcml0ZVBhZGxvY2ssXG4gICAgcGF0Y2hTY2VuZTFLZXksXG4gICAgcGF0Y2hTY2VuZTFTYWx0LFxuICB9O1xufVxuXG4vKipcbiAqIENvbXB1dGVzIGEgY292ZXItZml0IHJlY3RhbmdsZSBmb3IgYSAxNjo5IGlsbHVzdHJhdGVkIHNjZW5lIGluc2lkZSB0aGUgdmlld3BvcnQsXG4gKiBjbGFtcGluZyBleGNlc3MgaG9yaXpvbnRhbCBjcm9wIG9uIHBvcnRyYWl0IHBob25lcyBzbyBpbnRlcmFjdGl2ZSBmb2NhbCB6b25lc1xuICogc3RheSBjZW50ZXJlZCBhbmQgYWNjZXNzaWJsZS5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNvbXB1dGVTY2VuZVJlY3QoXG4gIHZpZXdXOiBudW1iZXIsXG4gIHZpZXdIOiBudW1iZXIsXG4gIGltZ1c6IG51bWJlcixcbiAgaW1nSDogbnVtYmVyXG4pOiBTY2VuZVJlY3Qge1xuICBjb25zdCBpbWdBc3BlY3QgPSBpbWdXIC8gTWF0aC5tYXgoMSwgaW1nSCk7XG4gIGNvbnN0IHZpZXdBc3BlY3QgPSB2aWV3VyAvIE1hdGgubWF4KDEsIHZpZXdIKTtcblxuICBsZXQgdzogbnVtYmVyO1xuICBsZXQgaDogbnVtYmVyO1xuICBpZiAodmlld0FzcGVjdCA+IGltZ0FzcGVjdCkge1xuICAgIHcgPSB2aWV3VztcbiAgICBoID0gdmlld1cgLyBpbWdBc3BlY3Q7XG4gIH0gZWxzZSB7XG4gICAgaCA9IHZpZXdIO1xuICAgIHcgPSB2aWV3SCAqIGltZ0FzcGVjdDtcbiAgfVxuXG4gIC8vIE9uIG5hcnJvdyBwb3J0cmFpdCBwaG9uZXMsIGtlZXAgdGhlIGludGVyYWN0aXZlIGNlbnRlciBuaWNlbHkgdmlzaWJsZVxuICBjb25zdCB4ID0gKHZpZXdXIC0gdykgKiAwLjU7XG4gIGNvbnN0IHkgPSAodmlld0ggLSBoKSAqIDAuNTtcbiAgcmV0dXJuIHsgeCwgeSwgdywgaCB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gbm9ybVRvU2NyZWVuKHJlY3Q6IFNjZW5lUmVjdCwgbng6IG51bWJlciwgbnk6IG51bWJlcik6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB7XG4gIHJldHVybiB7XG4gICAgeDogcmVjdC54ICsgbnggKiByZWN0LncsXG4gICAgeTogcmVjdC55ICsgbnkgKiByZWN0LmgsXG4gIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBzY3JlZW5Ub05vcm0ocmVjdDogU2NlbmVSZWN0LCBzeDogbnVtYmVyLCBzeTogbnVtYmVyKTogeyBueDogbnVtYmVyOyBueTogbnVtYmVyIH0ge1xuICByZXR1cm4ge1xuICAgIG54OiAoc3ggLSByZWN0LngpIC8gTWF0aC5tYXgoMSwgcmVjdC53KSxcbiAgICBueTogKHN5IC0gcmVjdC55KSAvIE1hdGgubWF4KDEsIHJlY3QuaCksXG4gIH07XG59XG4iLCAiaW1wb3J0IHR5cGUgeyBHYW1lQXVkaW8gfSBmcm9tICcuL2F1ZGlvJztcblxuZXhwb3J0IGludGVyZmFjZSBQYXJ0aWNsZSB7XG4gIHg6IG51bWJlcjtcbiAgeTogbnVtYmVyO1xuICB2eDogbnVtYmVyO1xuICB2eTogbnVtYmVyO1xuICBsaWZlOiBudW1iZXI7XG4gIG1heExpZmU6IG51bWJlcjtcbiAgc2l6ZTogbnVtYmVyO1xuICBjb2xvcjogc3RyaW5nO1xuICBraW5kOiAnc25vdycgfCAnc3BhcmsnIHwgJ3NhbHQnIHwgJ2VtYmVyJyB8ICdtaXN0Jztcbn1cblxuaW50ZXJmYWNlIFNoYWRvd1BoYW50b20ge1xuICBhY3RpdmU6IGJvb2xlYW47XG4gIHg6IG51bWJlcjtcbiAgeTogbnVtYmVyO1xuICB2eDogbnVtYmVyO1xuICBoZWlnaHQ6IG51bWJlcjtcbiAgYWxwaGE6IG51bWJlcjtcbiAgdGltZXI6IG51bWJlcjtcbiAgZHVyYXRpb246IG51bWJlcjtcbn1cblxuZXhwb3J0IGNsYXNzIEF0bW9zcGhlcmVTeXN0ZW0ge1xuICBwYXJ0aWNsZXM6IFBhcnRpY2xlW10gPSBbXTtcbiAgc2hha2VNYWcgPSAwO1xuICBmbGlja2VyID0gMTtcbiAgbGlnaHRuaW5nRmxhc2ggPSAwO1xuICBwcml2YXRlIHRpbWUgPSAwO1xuICBwcml2YXRlIG5leHRQaGFudG9tSW4gPSA4LjU7XG4gIHByaXZhdGUgbmV4dExpZ2h0bmluZ0luID0gMTQ7XG4gIHByaXZhdGUgcGhhbnRvbTogU2hhZG93UGhhbnRvbSA9IHtcbiAgICBhY3RpdmU6IGZhbHNlLFxuICAgIHg6IDAsXG4gICAgeTogMCxcbiAgICB2eDogMCxcbiAgICBoZWlnaHQ6IDIyMCxcbiAgICBhbHBoYTogMCxcbiAgICB0aW1lcjogMCxcbiAgICBkdXJhdGlvbjogMC45LFxuICB9O1xuXG4gIHRyaWdnZXJTaGFrZShtYWduaXR1ZGU6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuc2hha2VNYWcgPSBNYXRoLm1heCh0aGlzLnNoYWtlTWFnLCBtYWduaXR1ZGUpO1xuICB9XG5cbiAgc3Bhd25CdXJzdChcbiAgICB4OiBudW1iZXIsXG4gICAgeTogbnVtYmVyLFxuICAgIGNvdW50OiBudW1iZXIsXG4gICAgY29sb3I6IHN0cmluZyxcbiAgICBraW5kOiBQYXJ0aWNsZVsna2luZCddID0gJ3NwYXJrJyxcbiAgICBzcGVlZCA9IDkwXG4gICk6IHZvaWQge1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY291bnQ7IGkrKykge1xuICAgICAgaWYgKHRoaXMucGFydGljbGVzLmxlbmd0aCA+IDI2MCkgdGhpcy5wYXJ0aWNsZXMuc2hpZnQoKTtcbiAgICAgIGNvbnN0IGFuZ2xlID0gTWF0aC5yYW5kb20oKSAqIE1hdGguUEkgKiAyO1xuICAgICAgY29uc3QgbWFnID0gKDAuMyArIE1hdGgucmFuZG9tKCkgKiAwLjkpICogc3BlZWQ7XG4gICAgICB0aGlzLnBhcnRpY2xlcy5wdXNoKHtcbiAgICAgICAgeDogeCArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDE0LFxuICAgICAgICB5OiB5ICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMTQsXG4gICAgICAgIHZ4OiBNYXRoLmNvcyhhbmdsZSkgKiBtYWcsXG4gICAgICAgIHZ5OiBNYXRoLnNpbihhbmdsZSkgKiBtYWcgLSAoa2luZCA9PT0gJ3NwYXJrJyA/IDI4IDogOCksXG4gICAgICAgIGxpZmU6IDAsXG4gICAgICAgIG1heExpZmU6IDAuNDUgKyBNYXRoLnJhbmRvbSgpICogMC42NSxcbiAgICAgICAgc2l6ZToga2luZCA9PT0gJ3NhbHQnID8gMiArIE1hdGgucmFuZG9tKCkgKiAyLjUgOiAyLjUgKyBNYXRoLnJhbmRvbSgpICogMy41LFxuICAgICAgICBjb2xvcixcbiAgICAgICAga2luZCxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHVwZGF0ZShkdDogbnVtYmVyLCB2aWV3VzogbnVtYmVyLCB2aWV3SDogbnVtYmVyLCBmcm9zdExldmVsOiBudW1iZXIsIGF1ZGlvOiBHYW1lQXVkaW8sIGFsbG93UGhhbnRvbXM6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLnRpbWUgKz0gZHQ7XG4gICAgdGhpcy5zaGFrZU1hZyA9IE1hdGgubWF4KDAsIHRoaXMuc2hha2VNYWcgLSBkdCAqIDI4KTtcbiAgICB0aGlzLmxpZ2h0bmluZ0ZsYXNoID0gTWF0aC5tYXgoMCwgdGhpcy5saWdodG5pbmdGbGFzaCAtIGR0ICogMi40KTtcblxuICAgIC8vIE9yZ2FuaWMgbGFudGVybiBjYW5kbGVsaWdodCBmbGlja2VyXG4gICAgbGV0IGJhc2VGbGlja2VyID1cbiAgICAgIDAuOTIgK1xuICAgICAgTWF0aC5zaW4odGhpcy50aW1lICogNy4zKSAqIDAuMDQgK1xuICAgICAgTWF0aC5zaW4odGhpcy50aW1lICogMTcuMSkgKiAwLjAyNSArXG4gICAgICBNYXRoLnNpbih0aGlzLnRpbWUgKiAyOS43KSAqIDAuMDE1O1xuXG4gICAgLy8gUGVyaW9kaWMgc2hhZG93IHNoaWZ0IHBoYW50b20gZGFydGluZyBwYXN0XG4gICAgaWYgKGFsbG93UGhhbnRvbXMpIHtcbiAgICAgIHRoaXMubmV4dFBoYW50b21JbiAtPSBkdDtcbiAgICAgIGlmICh0aGlzLm5leHRQaGFudG9tSW4gPD0gMCAmJiAhdGhpcy5waGFudG9tLmFjdGl2ZSkge1xuICAgICAgICBjb25zdCBmcm9tTGVmdCA9IE1hdGgucmFuZG9tKCkgPCAwLjU7XG4gICAgICAgIHRoaXMucGhhbnRvbS5hY3RpdmUgPSB0cnVlO1xuICAgICAgICB0aGlzLnBoYW50b20udGltZXIgPSAwO1xuICAgICAgICB0aGlzLnBoYW50b20uZHVyYXRpb24gPSAwLjcyICsgTWF0aC5yYW5kb20oKSAqIDAuMzU7XG4gICAgICAgIHRoaXMucGhhbnRvbS54ID0gZnJvbUxlZnQgPyAtMTIwIDogdmlld1cgKyAxMjA7XG4gICAgICAgIHRoaXMucGhhbnRvbS55ID0gdmlld0ggKiAoMC40OCArIE1hdGgucmFuZG9tKCkgKiAwLjE2KTtcbiAgICAgICAgdGhpcy5waGFudG9tLnZ4ID0gKGZyb21MZWZ0ID8gMSA6IC0xKSAqICh2aWV3VyAqIDEuNDUpO1xuICAgICAgICB0aGlzLnBoYW50b20uaGVpZ2h0ID0gdmlld0ggKiAoMC40MiArIE1hdGgucmFuZG9tKCkgKiAwLjE4KTtcbiAgICAgICAgdGhpcy5uZXh0UGhhbnRvbUluID0gMTEgKyBNYXRoLnJhbmRvbSgpICogMTA7XG4gICAgICAgIGF1ZGlvLnBsYXkoJ3NoYWRvd1dob29zaCcsIDAuNDIsIDAuMTIsIDEyMDApO1xuICAgICAgfVxuICAgIH1cblxuICAgIGlmICh0aGlzLnBoYW50b20uYWN0aXZlKSB7XG4gICAgICB0aGlzLnBoYW50b20udGltZXIgKz0gZHQ7XG4gICAgICB0aGlzLnBoYW50b20ueCArPSB0aGlzLnBoYW50b20udnggKiBkdDtcbiAgICAgIGNvbnN0IHAgPSB0aGlzLnBoYW50b20udGltZXIgLyB0aGlzLnBoYW50b20uZHVyYXRpb247XG4gICAgICB0aGlzLnBoYW50b20uYWxwaGEgPSBNYXRoLnNpbihNYXRoLm1pbigxLCBwKSAqIE1hdGguUEkpICogMC41MjtcbiAgICAgIC8vIENhbmRsZWxpZ2h0IGd1dHRlcnMgc2hhcnBseSBhcyBwaGFudG9tIGRhcnRzIHBhc3RcbiAgICAgIGJhc2VGbGlja2VyICo9IDAuNjIgKyBNYXRoLnNpbih0aGlzLnRpbWUgKiA0OCkgKiAwLjE4O1xuICAgICAgaWYgKHAgPj0gMSkge1xuICAgICAgICB0aGlzLnBoYW50b20uYWN0aXZlID0gZmFsc2U7XG4gICAgICB9XG4gICAgfVxuICAgIHRoaXMuZmxpY2tlciA9IE1hdGgubWF4KDAuMzUsIE1hdGgubWluKDEuMTIsIGJhc2VGbGlja2VyKSk7XG5cbiAgICAvLyBEaXN0YW50IHdpbnRlciBzdG9ybSBsaWdodG5pbmcgZmxpY2tlclxuICAgIHRoaXMubmV4dExpZ2h0bmluZ0luIC09IGR0O1xuICAgIGlmICh0aGlzLm5leHRMaWdodG5pbmdJbiA8PSAwKSB7XG4gICAgICB0aGlzLmxpZ2h0bmluZ0ZsYXNoID0gMC4zNDtcbiAgICAgIHRoaXMubmV4dExpZ2h0bmluZ0luID0gMTYgKyBNYXRoLnJhbmRvbSgpICogMTg7XG4gICAgfVxuXG4gICAgLy8gQW1iaWVudCBkcmlmdGluZyBmcm9zdCBtb3RlcyAvIHNub3cgZHVzdFxuICAgIGNvbnN0IHRhcmdldE1vdGVzID0gTWF0aC5mbG9vcigyNCArIGZyb3N0TGV2ZWwgKiA0Mik7XG4gICAgaWYgKHRoaXMucGFydGljbGVzLmxlbmd0aCA8IHRhcmdldE1vdGVzICYmIE1hdGgucmFuZG9tKCkgPCBkdCAqIDE2KSB7XG4gICAgICB0aGlzLnBhcnRpY2xlcy5wdXNoKHtcbiAgICAgICAgeDogTWF0aC5yYW5kb20oKSAqIHZpZXdXLFxuICAgICAgICB5OiAtMTAsXG4gICAgICAgIHZ4OiAtMTQgLSBNYXRoLnJhbmRvbSgpICogMjIsXG4gICAgICAgIHZ5OiAxNiArIE1hdGgucmFuZG9tKCkgKiAyNixcbiAgICAgICAgbGlmZTogMCxcbiAgICAgICAgbWF4TGlmZTogNC41ICsgTWF0aC5yYW5kb20oKSAqIDQuNSxcbiAgICAgICAgc2l6ZTogMS41ICsgTWF0aC5yYW5kb20oKSAqIDIuMixcbiAgICAgICAgY29sb3I6ICdyZ2JhKDIwNSwgMjI4LCAyNDYsIDAuNzIpJyxcbiAgICAgICAga2luZDogJ3Nub3cnLFxuICAgICAgfSk7XG4gICAgfVxuXG4gICAgZm9yIChsZXQgaSA9IHRoaXMucGFydGljbGVzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBwdCA9IHRoaXMucGFydGljbGVzW2ldO1xuICAgICAgcHQubGlmZSArPSBkdDtcbiAgICAgIHB0LnggKz0gcHQudnggKiBkdDtcbiAgICAgIHB0LnkgKz0gcHQudnkgKiBkdDtcbiAgICAgIGlmIChwdC5raW5kID09PSAnc3BhcmsnKSB7XG4gICAgICAgIHB0LnZ4ICo9IDAuOTY7XG4gICAgICAgIHB0LnZ5ICs9IDQ1ICogZHQ7XG4gICAgICB9IGVsc2UgaWYgKHB0LmtpbmQgPT09ICdzYWx0Jykge1xuICAgICAgICBwdC52eCAqPSAwLjkyO1xuICAgICAgICBwdC52eSArPSA5MCAqIGR0O1xuICAgICAgfSBlbHNlIGlmIChwdC5raW5kID09PSAnc25vdycpIHtcbiAgICAgICAgcHQueCArPSBNYXRoLnNpbih0aGlzLnRpbWUgKiAxLjggKyBpKSAqIDggKiBkdDtcbiAgICAgIH1cbiAgICAgIGlmIChwdC5saWZlID49IHB0Lm1heExpZmUgfHwgcHQueSA+IHZpZXdIICsgMjApIHtcbiAgICAgICAgdGhpcy5wYXJ0aWNsZXMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHJlbmRlck92ZXJsYXkoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgdmlld1c6IG51bWJlcixcbiAgICB2aWV3SDogbnVtYmVyLFxuICAgIGxhbnRlcm5TY3JlZW5Qb3M6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSxcbiAgICBsYW50ZXJuV2FybXRoOiBudW1iZXIsIC8vIDAuLjEwMFxuICAgIGZyb3N0TGV2ZWw6IG51bWJlciAvLyAwLi4xXG4gICk6IHZvaWQge1xuICAgIC8vIDEuIFBoYW50b20gc2hhZG93IHNpbGhvdWV0dGUgZGFydGluZyBhY3Jvc3MgdGhlIHJvb21cbiAgICBpZiAodGhpcy5waGFudG9tLmFjdGl2ZSAmJiB0aGlzLnBoYW50b20uYWxwaGEgPiAwLjAxKSB7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gdGhpcy5waGFudG9tLmFscGhhO1xuICAgICAgY29uc3QgZyA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudChcbiAgICAgICAgdGhpcy5waGFudG9tLngsXG4gICAgICAgIHRoaXMucGhhbnRvbS55LFxuICAgICAgICAxMCxcbiAgICAgICAgdGhpcy5waGFudG9tLngsXG4gICAgICAgIHRoaXMucGhhbnRvbS55LFxuICAgICAgICB0aGlzLnBoYW50b20uaGVpZ2h0ICogMC41OFxuICAgICAgKTtcbiAgICAgIGcuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDQsIDMsIDgsIDAuOTIpJyk7XG4gICAgICBnLmFkZENvbG9yU3RvcCgwLjU1LCAncmdiYSg4LCA2LCAxNiwgMC41NSknKTtcbiAgICAgIGcuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDAsIDAsIDAsIDApJyk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gZztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5lbGxpcHNlKFxuICAgICAgICB0aGlzLnBoYW50b20ueCxcbiAgICAgICAgdGhpcy5waGFudG9tLnksXG4gICAgICAgIHRoaXMucGhhbnRvbS5oZWlnaHQgKiAwLjI0LFxuICAgICAgICB0aGlzLnBoYW50b20uaGVpZ2h0ICogMC41OCxcbiAgICAgICAgdGhpcy5waGFudG9tLnZ4ID4gMCA/IDAuMTQgOiAtMC4xNCxcbiAgICAgICAgMCxcbiAgICAgICAgTWF0aC5QSSAqIDJcbiAgICAgICk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICAvLyAyLiBXYXJtIGZsaWNrZXJpbmcgYnJhc3MgbGFudGVybiByYWRpYWwgZ2xvd1xuICAgIGNvbnN0IHdhcm10aE5vcm0gPSBNYXRoLm1heCgwLjE4LCBNYXRoLm1pbigxLCBsYW50ZXJuV2FybXRoIC8gMTAwKSk7XG4gICAgY29uc3QgZ2xvd1JhZGl1cyA9IE1hdGgubWF4KHZpZXdXLCB2aWV3SCkgKiAoMC4zNCArIDAuMjYgKiB3YXJtdGhOb3JtKSAqIHRoaXMuZmxpY2tlcjtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5nbG9iYWxDb21wb3NpdGVPcGVyYXRpb24gPSAnc2NyZWVuJztcbiAgICBjb25zdCB3YXJtR3JhZCA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudChcbiAgICAgIGxhbnRlcm5TY3JlZW5Qb3MueCxcbiAgICAgIGxhbnRlcm5TY3JlZW5Qb3MueSxcbiAgICAgIDYsXG4gICAgICBsYW50ZXJuU2NyZWVuUG9zLngsXG4gICAgICBsYW50ZXJuU2NyZWVuUG9zLnksXG4gICAgICBnbG93UmFkaXVzXG4gICAgKTtcbiAgICB3YXJtR3JhZC5hZGRDb2xvclN0b3AoMCwgYHJnYmEoMjU1LCAyMTIsIDEyOCwgJHswLjQyICogd2FybXRoTm9ybSAqIHRoaXMuZmxpY2tlcn0pYCk7XG4gICAgd2FybUdyYWQuYWRkQ29sb3JTdG9wKDAuMzgsIGByZ2JhKDIyNiwgMTQyLCA1NCwgJHswLjIwICogd2FybXRoTm9ybSAqIHRoaXMuZmxpY2tlcn0pYCk7XG4gICAgd2FybUdyYWQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDAsIDAsIDAsIDApJyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IHdhcm1HcmFkO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCB2aWV3Vywgdmlld0gpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAvLyAzLiBTdG9ybSBsaWdodG5pbmcgZmxhc2ggZnJvbSB3aW5kb3cgc2lkZVxuICAgIGlmICh0aGlzLmxpZ2h0bmluZ0ZsYXNoID4gMC4wMSkge1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGNvbnN0IGxnID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KHZpZXdXICogMC4xMiwgdmlld0ggKiAwLjM0LCAxMCwgdmlld1cgKiAwLjEyLCB2aWV3SCAqIDAuMzQsIHZpZXdXICogMC42NSk7XG4gICAgICBsZy5hZGRDb2xvclN0b3AoMCwgYHJnYmEoMTk1LCAyMjIsIDI1NSwgJHt0aGlzLmxpZ2h0bmluZ0ZsYXNofSlgKTtcbiAgICAgIGxnLmFkZENvbG9yU3RvcCgxLCAncmdiYSgxOTUsIDIyMiwgMjU1LCAwKScpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGxnO1xuICAgICAgY3R4LmZpbGxSZWN0KDAsIDAsIHZpZXdXLCB2aWV3SCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cblxuICAgIC8vIDQuIENoaWFyb3NjdXJvIHZpZ25ldHRlICsgY3JlZXBpbmcgc3ViLXplcm8gZnJvc3QgYm9yZGVyXG4gICAgY29uc3QgZGFya25lc3MgPSAwLjI4ICsgKDEgLSB3YXJtdGhOb3JtKSAqIDAuMjggKyAoMSAtIHRoaXMuZmxpY2tlcikgKiAwLjEyO1xuICAgIGNvbnN0IHZpZyA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudChcbiAgICAgIHZpZXdXICogMC41LFxuICAgICAgdmlld0ggKiAwLjUsXG4gICAgICBNYXRoLm1pbih2aWV3Vywgdmlld0gpICogMC4yOCxcbiAgICAgIHZpZXdXICogMC41LFxuICAgICAgdmlld0ggKiAwLjUsXG4gICAgICBNYXRoLm1heCh2aWV3Vywgdmlld0gpICogMC43MlxuICAgICk7XG4gICAgdmlnLmFkZENvbG9yU3RvcCgwLCAncmdiYSgwLCAwLCAwLCAwKScpO1xuICAgIHZpZy5hZGRDb2xvclN0b3AoMSwgYHJnYmEoNCwgNSwgMTAsICR7TWF0aC5taW4oMC44MiwgZGFya25lc3MpfSlgKTtcbiAgICBjdHguZmlsbFN0eWxlID0gdmlnO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCB2aWV3Vywgdmlld0gpO1xuXG4gICAgaWYgKGZyb3N0TGV2ZWwgPiAwLjA0KSB7XG4gICAgICBjb25zdCBmQWxwaGEgPSBNYXRoLm1pbigwLjc1LCBmcm9zdExldmVsICogMC43Mik7XG4gICAgICBjb25zdCBmcm9zdEdyYWQgPSBjdHguY3JlYXRlUmFkaWFsR3JhZGllbnQoXG4gICAgICAgIHZpZXdXICogMC41LFxuICAgICAgICB2aWV3SCAqIDAuNSxcbiAgICAgICAgTWF0aC5taW4odmlld1csIHZpZXdIKSAqICgwLjQ4IC0gZnJvc3RMZXZlbCAqIDAuMiksXG4gICAgICAgIHZpZXdXICogMC41LFxuICAgICAgICB2aWV3SCAqIDAuNSxcbiAgICAgICAgTWF0aC5tYXgodmlld1csIHZpZXdIKSAqIDAuNjhcbiAgICAgICk7XG4gICAgICBmcm9zdEdyYWQuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDE2NiwgMjA4LCAyMzgsIDApJyk7XG4gICAgICBmcm9zdEdyYWQuYWRkQ29sb3JTdG9wKDAuNywgYHJnYmEoMTQ4LCAxOTYsIDIzMCwgJHtmQWxwaGEgKiAwLjMyfSlgKTtcbiAgICAgIGZyb3N0R3JhZC5hZGRDb2xvclN0b3AoMSwgYHJnYmEoMTg4LCAyMjYsIDI1MCwgJHtmQWxwaGF9KWApO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGZyb3N0R3JhZDtcbiAgICAgIGN0eC5maWxsUmVjdCgwLCAwLCB2aWV3Vywgdmlld0gpO1xuICAgIH1cblxuICAgIC8vIDUuIFBhcnRpY2xlc1xuICAgIGZvciAoY29uc3QgcHQgb2YgdGhpcy5wYXJ0aWNsZXMpIHtcbiAgICAgIGNvbnN0IGFscGhhID0gTWF0aC5tYXgoMCwgMSAtIHB0LmxpZmUgLyBwdC5tYXhMaWZlKTtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguZ2xvYmFsQWxwaGEgPSBhbHBoYTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBwdC5jb2xvcjtcbiAgICAgIGlmIChwdC5raW5kID09PSAnc3BhcmsnKSB7XG4gICAgICAgIGN0eC5zaGFkb3dDb2xvciA9IHB0LmNvbG9yO1xuICAgICAgICBjdHguc2hhZG93Qmx1ciA9IDEwO1xuICAgICAgfVxuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhwdC54LCBwdC55LCBwdC5zaXplLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbmV4cG9ydCB0eXBlIFNmeEtleSA9XG4gIHwgJ3BhZ2UnXG4gIHwgJ2tleUh1bSdcbiAgfCAncGlja3VwJ1xuICB8ICd3YXRjaFRpY2snXG4gIHwgJ3NhbHRIaXNzJ1xuICB8ICdjaGFsa1NjcmFwZSdcbiAgfCAnd2FyZENoaW1lJ1xuICB8ICdiZWxsb3dzJ1xuICB8ICdvaWxQb3VyJ1xuICB8ICd2ZWx2ZXRIZWF2ZSdcbiAgfCAnY2hhaW5DbGFuaydcbiAgfCAncGFkbG9ja1NuYXAnXG4gIHwgJ2tleVR1cm4nXG4gIHwgJ2Rvb3JTbGFtJ1xuICB8ICdib2x0U2xpZGUnXG4gIHwgJ2RpYWxDbGljaydcbiAgfCAnd2hpc3BlcidcbiAgfCAnc2hhZG93V2hvb3NoJztcblxuY29uc3QgU0ZYX1VSTFM6IFJlY29yZDxTZnhLZXksIHN0cmluZz4gPSB7XG4gIHBhZ2U6ICdhc3NldHMvYXVkaW8vc2Z4X3BhZ2VfdHVybi53YXYnLFxuICBrZXlIdW06ICdhc3NldHMvYXVkaW8vc2Z4X2tleV9odW0ud2F2JyxcbiAgcGlja3VwOiAnYXNzZXRzL2F1ZGlvL3NmeF9waWNrdXAud2F2JyxcbiAgd2F0Y2hUaWNrOiAnYXNzZXRzL2F1ZGlvL3NmeF93YXRjaF90aWNrLndhdicsXG4gIHNhbHRIaXNzOiAnYXNzZXRzL2F1ZGlvL3NmeF9zYWx0X2hpc3Mud2F2JyxcbiAgY2hhbGtTY3JhcGU6ICdhc3NldHMvYXVkaW8vc2Z4X2NoYWxrX3NjcmFwZS53YXYnLFxuICB3YXJkQ2hpbWU6ICdhc3NldHMvYXVkaW8vc2Z4X3dhcmRfY2hpbWUud2F2JyxcbiAgYmVsbG93czogJ2Fzc2V0cy9hdWRpby9zZnhfYmVsbG93cy53YXYnLFxuICBvaWxQb3VyOiAnYXNzZXRzL2F1ZGlvL3NmeF9vaWxfcG91ci53YXYnLFxuICB2ZWx2ZXRIZWF2ZTogJ2Fzc2V0cy9hdWRpby9zZnhfdmVsdmV0X2hlYXZlLndhdicsXG4gIGNoYWluQ2xhbms6ICdhc3NldHMvYXVkaW8vc2Z4X2NoYWluX2NsYW5rLndhdicsXG4gIHBhZGxvY2tTbmFwOiAnYXNzZXRzL2F1ZGlvL3NmeF9wYWRsb2NrX3NuYXAud2F2JyxcbiAga2V5VHVybjogJ2Fzc2V0cy9hdWRpby9zZnhfa2V5X3R1cm4ud2F2JyxcbiAgZG9vclNsYW06ICdhc3NldHMvYXVkaW8vc2Z4X2Rvb3Jfc2xhbS53YXYnLFxuICBib2x0U2xpZGU6ICdhc3NldHMvYXVkaW8vc2Z4X2JvbHRfc2xpZGUud2F2JyxcbiAgZGlhbENsaWNrOiAnYXNzZXRzL2F1ZGlvL3NmeF9kaWFsX2NsaWNrLndhdicsXG4gIHdoaXNwZXI6ICdhc3NldHMvYXVkaW8vc2Z4X3doaXNwZXIud2F2JyxcbiAgc2hhZG93V2hvb3NoOiAnYXNzZXRzL2F1ZGlvL3NmeF9zaGFkb3dfd2hvb3NoLndhdicsXG59O1xuXG5leHBvcnQgY2xhc3MgR2FtZUF1ZGlvIHtcbiAgcHJpdmF0ZSBtZ3I6IEF1ZGlvTWFuYWdlcjtcbiAgcHJpdmF0ZSBsb2FkZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSB1bmxvY2tlZCA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMubWdyID0gY3JlYXRlQXVkaW8oe1xuICAgICAgYmdtVm9sdW1lOiAwLjQ4LFxuICAgICAgc2Z4Vm9sdW1lOiAwLjc4LFxuICAgICAgbXV0ZVN0b3JhZ2VLZXk6ICdkYXJrX21pcnJvcl9wcm9sb2d1ZV9tdXRlZCcsXG4gICAgICBkZWZhdWx0U2Z4TWluR2FwTXM6IDY1LFxuICAgIH0pO1xuICB9XG5cbiAgYXN5bmMgaW5pdCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5sb2FkZWQpIHJldHVybjtcbiAgICB0aGlzLmxvYWRlZCA9IHRydWU7XG4gICAgYXdhaXQgdGhpcy5tZ3IubG9hZCh7XG4gICAgICBiZ206ICdhc3NldHMvYXVkaW8vYXR0aWNfYW1iaWVuY2UubXAzJyxcbiAgICAgIC4uLlNGWF9VUkxTLFxuICAgIH0pO1xuICB9XG5cbiAgdW5sb2NrQW5kU3RhcnRCZ20oKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLnVubG9ja2VkKSB7XG4gICAgICB0aGlzLnVubG9ja2VkID0gdHJ1ZTtcbiAgICAgIHZvaWQgdGhpcy5tZ3IudW5sb2NrKCk7XG4gICAgICB0aGlzLm1nci5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC40OCwgZmFkZU1zOiA5MDAgfSk7XG4gICAgfVxuICB9XG5cbiAgcGxheShrZXk6IFNmeEtleSwgdm9sdW1lID0gMC44LCBqaXR0ZXIgPSAwLjA2LCBtaW5HYXBNcyA9IDcwKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLnVubG9ja2VkKSByZXR1cm47XG4gICAgdGhpcy5tZ3IucGxheVNmeChrZXksIHsgdm9sdW1lLCBqaXR0ZXIsIG1pbkdhcE1zIH0pO1xuICB9XG5cbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuIHtcbiAgICBjb25zdCBtdXRlZCA9IHRoaXMubWdyLnRvZ2dsZU11dGUoKTtcbiAgICByZXR1cm4gbXV0ZWQ7XG4gIH1cblxuICBpc011dGVkKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLm1nci5pc011dGVkKCk7XG4gIH1cbn1cbiIsICJpbXBvcnQgeyBub3JtVG9TY3JlZW4gfSBmcm9tICcuLi9hc3NldHMnO1xuaW1wb3J0IHR5cGUgeyBBc3NldEJhbmsgfSBmcm9tICcuLi9hc3NldHMnO1xuaW1wb3J0IHR5cGUgeyBBdG1vc3BoZXJlU3lzdGVtIH0gZnJvbSAnLi4vYXRtb3NwaGVyZSc7XG5pbXBvcnQgdHlwZSB7IEdhbWVBdWRpbyB9IGZyb20gJy4uL2F1ZGlvJztcbmltcG9ydCB0eXBlIHsgR2FtZVN0YXRlLCBQb2ludGVySW5mbywgU2NlbmVSZWN0IH0gZnJvbSAnLi4vdHlwZXMnO1xuaW1wb3J0IHR5cGUgeyBVSUNvbnRyb2xsZXIgfSBmcm9tICcuLi91aSc7XG5cbmludGVyZmFjZSBEZXNrSG90c3BvdCB7XG4gIGlkOiAnam91cm5hbCcgfCAna2V5JyB8ICdjb21wYXNzJyB8ICd3YXRjaCcgfCAnc2FsdCcgfCAnY2hhbGsnIHwgJ2xhbnRlcm4nIHwgJ21pcnJvcic7XG4gIGxhYmVsOiBzdHJpbmc7XG4gIG54OiBudW1iZXI7XG4gIG55OiBudW1iZXI7XG4gIHI6IG51bWJlcjsgLy8gbm9ybWFsaXplZCByYWRpdXNcbn1cblxuY29uc3QgSE9UU1BPVFM6IERlc2tIb3RzcG90W10gPSBbXG4gIHsgaWQ6ICdrZXknLCBsYWJlbDogJ1NlcnBlbnRpbmUgT3JpY2hhbGN1bSBLZXknLCBueDogMC40ODUsIG55OiAwLjc1LCByOiAwLjA1NSB9LFxuICB7IGlkOiAnam91cm5hbCcsIGxhYmVsOiAnVm95YWdlcyAmIEVzb3RlcmljYSAoMTg4OFx1MjAxMzE4OTQpJywgbng6IDAuNDMsIG55OiAwLjc2LCByOiAwLjA4NSB9LFxuICB7IGlkOiAnY29tcGFzcycsIGxhYmVsOiAnQnJhc3MgQ29tcGFzcycsIG54OiAwLjY5NSwgbnk6IDAuNjk1LCByOiAwLjA0NSB9LFxuICB7IGlkOiAnd2F0Y2gnLCBsYWJlbDogJ1BvY2tldCBXYXRjaCcsIG54OiAwLjc2OCwgbnk6IDAuODA1LCByOiAwLjA0NSB9LFxuICB7IGlkOiAnc2FsdCcsIGxhYmVsOiAnQ29uc2VjcmF0ZWQgU2VhIFNhbHQnLCBueDogMC44NCwgbnk6IDAuNzY1LCByOiAwLjA1OCB9LFxuICB7IGlkOiAnY2hhbGsnLCBsYWJlbDogJ1NpbHZlci1OaXRyYXRlIENoYWxrIFBvdWNoJywgbng6IDAuMjM1LCBueTogMC43NywgcjogMC4wNjIgfSxcbiAgeyBpZDogJ2xhbnRlcm4nLCBsYWJlbDogJ0JyYXNzIE9pbCBMYW50ZXJuJywgbng6IDAuNzY1LCBueTogMC41NiwgcjogMC4wNzUgfSxcbiAgeyBpZDogJ21pcnJvcicsIGxhYmVsOiAnQXBwcm9hY2ggdGhlIE1pcnJvcicsIG54OiAwLjUxLCBueTogMC4zNiwgcjogMC4wOTUgfSxcbl07XG5cbmV4cG9ydCBjbGFzcyBTY2VuZTFEZXNrIHtcbiAgcHJpdmF0ZSBob3ZlcmVkSWQ6IERlc2tIb3RzcG90WydpZCddIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgdGlja1RpbWVyID0gMi40O1xuXG4gIGlzUmVhZHlUb0FkdmFuY2Uoc3RhdGU6IEdhbWVTdGF0ZSk6IGJvb2xlYW4ge1xuICAgIGNvbnN0IGludiA9IHN0YXRlLmludmVudG9yeTtcbiAgICByZXR1cm4gaW52LmpvdXJuYWxSZWFkICYmIGludi5rZXkgJiYgaW52LnNhbHQgJiYgaW52LmNoYWxrICYmIGludi5sYW50ZXJuO1xuICB9XG5cbiAgcHJpdmF0ZSBpc0hvdHNwb3RBY3RpdmUoc3RhdGU6IEdhbWVTdGF0ZSwgaWQ6IERlc2tIb3RzcG90WydpZCddKTogYm9vbGVhbiB7XG4gICAgY29uc3QgaW52ID0gc3RhdGUuaW52ZW50b3J5O1xuICAgIGlmIChpZCA9PT0gJ2tleScpIHJldHVybiAhaW52LmtleTtcbiAgICBpZiAoaWQgPT09ICdzYWx0JykgcmV0dXJuICFpbnYuc2FsdDtcbiAgICBpZiAoaWQgPT09ICdjaGFsaycpIHJldHVybiAhaW52LmNoYWxrO1xuICAgIGlmIChpZCA9PT0gJ2xhbnRlcm4nKSByZXR1cm4gIWludi5sYW50ZXJuO1xuICAgIGlmIChpZCA9PT0gJ21pcnJvcicpIHJldHVybiB0aGlzLmlzUmVhZHlUb0FkdmFuY2Uoc3RhdGUpO1xuICAgIHJldHVybiB0cnVlO1xuICB9XG5cbiAgdXBkYXRlKFxuICAgIGR0OiBudW1iZXIsXG4gICAgc3RhdGU6IEdhbWVTdGF0ZSxcbiAgICBwb2ludGVyOiBQb2ludGVySW5mbyxcbiAgICByZWN0OiBTY2VuZVJlY3QsXG4gICAgYXVkaW86IEdhbWVBdWRpbyxcbiAgICB1aTogVUlDb250cm9sbGVyLFxuICAgIGF0bW86IEF0bW9zcGhlcmVTeXN0ZW0sXG4gICAgb25BZHZhbmNlOiAoKSA9PiB2b2lkXG4gICk6IHZvaWQge1xuICAgIC8vIFN1YnRsZSBiYWNrd2FyZCBwb2NrZXQtd2F0Y2ggdGljayBhbWJpZW5jZVxuICAgIHRoaXMudGlja1RpbWVyIC09IGR0O1xuICAgIGlmICh0aGlzLnRpY2tUaW1lciA8PSAwKSB7XG4gICAgICB0aGlzLnRpY2tUaW1lciA9IDMuMiArIE1hdGgucmFuZG9tKCkgKiAxLjQ7XG4gICAgICBhdWRpby5wbGF5KCd3YXRjaFRpY2snLCAwLjIyLCAwLjA1LCA4MDApO1xuICAgIH1cblxuICAgIGlmIChzdGF0ZS5tb2RhbE9wZW4pIHtcbiAgICAgIHRoaXMuaG92ZXJlZElkID0gbnVsbDtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBDaGVjayBob3ZlcmVkIGhvdHNwb3QgKHByaW9yaXRpemUga2V5IGJlZm9yZSBqb3VybmFsIHNvIGtleSBpcyBlYXN5IHRvIGdyYWIpXG4gICAgdGhpcy5ob3ZlcmVkSWQgPSBudWxsO1xuICAgIGZvciAoY29uc3QgaHMgb2YgSE9UU1BPVFMpIHtcbiAgICAgIGlmICghdGhpcy5pc0hvdHNwb3RBY3RpdmUoc3RhdGUsIGhzLmlkKSkgY29udGludWU7XG4gICAgICBjb25zdCBkeCA9IHBvaW50ZXIubnggLSBocy5ueDtcbiAgICAgIGNvbnN0IGR5ID0gKHBvaW50ZXIubnkgLSBocy5ueSkgKiAocmVjdC5oIC8gTWF0aC5tYXgoMSwgcmVjdC53KSk7XG4gICAgICBpZiAoTWF0aC5oeXBvdChkeCwgZHkpIDw9IGhzLnIpIHtcbiAgICAgICAgdGhpcy5ob3ZlcmVkSWQgPSBocy5pZDtcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG4gICAgfVxuXG4gICAgaWYgKHBvaW50ZXIuanVzdERvd24gJiYgdGhpcy5ob3ZlcmVkSWQpIHtcbiAgICAgIGNvbnN0IGhzID0gSE9UU1BPVFMuZmluZCgoaCkgPT4gaC5pZCA9PT0gdGhpcy5ob3ZlcmVkSWQpITtcbiAgICAgIGNvbnN0IHBvcyA9IG5vcm1Ub1NjcmVlbihyZWN0LCBocy5ueCwgaHMubnkpO1xuXG4gICAgICBzd2l0Y2ggKGhzLmlkKSB7XG4gICAgICAgIGNhc2UgJ2pvdXJuYWwnOlxuICAgICAgICAgIHVpLm9wZW5Kb3VybmFsTW9kYWwoKTtcbiAgICAgICAgICBzdGF0ZS5zY29yZSArPSA1MDtcbiAgICAgICAgICBicmVhaztcbiAgICAgICAgY2FzZSAna2V5JzpcbiAgICAgICAgICB1aS5vcGVuS2V5SW5zcGVjdE1vZGFsKCgpID0+IHtcbiAgICAgICAgICAgIHN0YXRlLmludmVudG9yeS5rZXkgPSB0cnVlO1xuICAgICAgICAgICAgc3RhdGUuc2NvcmUgKz0gMTAwO1xuICAgICAgICAgICAgYXVkaW8ucGxheSgncGlja3VwJywgMC44NSk7XG4gICAgICAgICAgICBhdG1vLnNwYXduQnVyc3QocG9zLngsIHBvcy55LCAxOCwgJyNmMGM4NjknLCAnc3BhcmsnLCA3NSk7XG4gICAgICAgICAgICB1aS5zaG93VG9hc3QoJ1BpY2tlZCB1cCB0aGUgU2VycGVudGluZSBPcmljaGFsY3VtIEtleS4gSXRzIHByZS1TdW1lcmlhbiBnbHlwaHMgaHVtIHNvZnRseS4nKTtcbiAgICAgICAgICB9KTtcbiAgICAgICAgICBicmVhaztcbiAgICAgICAgY2FzZSAnY29tcGFzcyc6XG4gICAgICAgICAgdWkub3BlbkNvbXBhc3NNb2RhbCgpO1xuICAgICAgICAgIHN0YXRlLnNjb3JlICs9IDQwO1xuICAgICAgICAgIGJyZWFrO1xuICAgICAgICBjYXNlICd3YXRjaCc6XG4gICAgICAgICAgdWkub3BlblBvY2tldFdhdGNoTW9kYWwoKTtcbiAgICAgICAgICBzdGF0ZS5zY29yZSArPSA0MDtcbiAgICAgICAgICBicmVhaztcbiAgICAgICAgY2FzZSAnc2FsdCc6XG4gICAgICAgICAgc3RhdGUuaW52ZW50b3J5LnNhbHQgPSB0cnVlO1xuICAgICAgICAgIHN0YXRlLnNjb3JlICs9IDgwO1xuICAgICAgICAgIGF1ZGlvLnBsYXkoJ3NhbHRIaXNzJywgMC43NSk7XG4gICAgICAgICAgYXRtby5zcGF3bkJ1cnN0KHBvcy54LCBwb3MueSwgMjAsICcjZThmNGZmJywgJ3NhbHQnLCA4NSk7XG4gICAgICAgICAgdWkuc2hvd1RvYXN0KCdDb2xsZWN0ZWQgdGhlIGJvd2wgb2YgY29uc2VjcmF0ZWQgc2VhIHNhbHQuJyk7XG4gICAgICAgICAgYnJlYWs7XG4gICAgICAgIGNhc2UgJ2NoYWxrJzpcbiAgICAgICAgICBzdGF0ZS5pbnZlbnRvcnkuY2hhbGsgPSB0cnVlO1xuICAgICAgICAgIHN0YXRlLnNjb3JlICs9IDgwO1xuICAgICAgICAgIGF1ZGlvLnBsYXkoJ3BpY2t1cCcsIDAuODUpO1xuICAgICAgICAgIGF0bW8uc3Bhd25CdXJzdChwb3MueCwgcG9zLnksIDE2LCAnI2RiZThmNScsICdzYWx0JywgNzApO1xuICAgICAgICAgIHVpLnNob3dUb2FzdCgnVG9vayB0aGUgbGVhdGhlciBwb3VjaCBvZiBzaWx2ZXItbml0cmF0ZSBjaGFsay4nKTtcbiAgICAgICAgICBicmVhaztcbiAgICAgICAgY2FzZSAnbGFudGVybic6XG4gICAgICAgICAgc3RhdGUuaW52ZW50b3J5LmxhbnRlcm4gPSB0cnVlO1xuICAgICAgICAgIHN0YXRlLnNjb3JlICs9IDgwO1xuICAgICAgICAgIGF1ZGlvLnBsYXkoJ2JlbGxvd3MnLCAwLjY1KTtcbiAgICAgICAgICBhdG1vLnNwYXduQnVyc3QocG9zLngsIHBvcy55LCAxOCwgJyNmZmI4NTInLCAnc3BhcmsnLCA4MCk7XG4gICAgICAgICAgdWkuc2hvd1RvYXN0KCdSZWFkaWVkIHRoZSBicmFzcyBvaWwgbGFudGVybiBhZ2FpbnN0IHRoZSBjcmVlcGluZyBmcm9zdC4nKTtcbiAgICAgICAgICBicmVhaztcbiAgICAgICAgY2FzZSAnbWlycm9yJzpcbiAgICAgICAgICBhdWRpby5wbGF5KCd3aGlzcGVyJywgMC42NSk7XG4gICAgICAgICAgb25BZHZhbmNlKCk7XG4gICAgICAgICAgYnJlYWs7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcmVuZGVyKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHN0YXRlOiBHYW1lU3RhdGUsXG4gICAgcmVjdDogU2NlbmVSZWN0LFxuICAgIGFzc2V0czogQXNzZXRCYW5rLFxuICAgIHRpbWU6IG51bWJlclxuICApOiB2b2lkIHtcbiAgICAvLyBEcmF3IFNjZW5lIDEgYmFja2dyb3VuZCAodXBsb2FkZWQgd29ya3N0YXRpb24gUE9WKVxuICAgIGN0eC5kcmF3SW1hZ2UoYXNzZXRzLmJnU2NlbmUxLCByZWN0LngsIHJlY3QueSwgcmVjdC53LCByZWN0LmgpO1xuXG4gICAgLy8gSGlkZSB0aGUgU2VycGVudGluZSBLZXkgZnJvbSB0aGUgb3BlbiBqb3VybmFsIG9uY2UgY29sbGVjdGVkIGludG8gaW52ZW50b3J5XG4gICAgaWYgKHN0YXRlLmludmVudG9yeS5rZXkpIHtcbiAgICAgIGN0eC5kcmF3SW1hZ2UoXG4gICAgICAgIGFzc2V0cy5wYXRjaFNjZW5lMUtleSxcbiAgICAgICAgcmVjdC54ICsgMC40MDE3ODYgKiByZWN0LncsXG4gICAgICAgIHJlY3QueSArIDAuNjQ0ODQxICogcmVjdC5oLFxuICAgICAgICAwLjE0NTgzMyAqIHJlY3QudyxcbiAgICAgICAgMC4yMzAxNTkgKiByZWN0LmhcbiAgICAgICk7XG4gICAgfVxuXG4gICAgLy8gSGlkZSB0aGUgY29uc2VjcmF0ZWQgc2VhIHNhbHQgYm93bCBmcm9tIHRoZSBkZXNrIG9uY2UgY29sbGVjdGVkXG4gICAgaWYgKHN0YXRlLmludmVudG9yeS5zYWx0KSB7XG4gICAgICBjdHguZHJhd0ltYWdlKFxuICAgICAgICBhc3NldHMucGF0Y2hTY2VuZTFTYWx0LFxuICAgICAgICByZWN0LnggKyAwLjc2MTUzMyAqIHJlY3QudyxcbiAgICAgICAgcmVjdC55ICsgMC42NzEyOTYgKiByZWN0LmgsXG4gICAgICAgIDAuMTY0MDYyICogcmVjdC53LFxuICAgICAgICAwLjIxNjkzMSAqIHJlY3QuaFxuICAgICAgKTtcbiAgICB9XG5cbiAgICAvLyBEcmF3IHRoZSBDaGFsayBQb3VjaCBzcHJpdGUgb24gdGhlIGxlZnQgd29vZGVuIGRlc2sgZWRnZSB1bnRpbCBjb2xsZWN0ZWRcbiAgICBpZiAoIXN0YXRlLmludmVudG9yeS5jaGFsaykge1xuICAgICAgY29uc3QgY3AgPSBub3JtVG9TY3JlZW4ocmVjdCwgMC4yMzUsIDAuNzcpO1xuICAgICAgY29uc3Qgc3ogPSByZWN0LmggKiAwLjE3NTtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguc2hhZG93Q29sb3IgPSAncmdiYSgwLDAsMCwwLjg1KSc7XG4gICAgICBjdHguc2hhZG93Qmx1ciA9IDE4O1xuICAgICAgY3R4LmRyYXdJbWFnZShhc3NldHMuc3ByaXRlQ2hhbGssIGNwLnggLSBzeiAqIDAuNSwgY3AueSAtIHN6ICogMC41LCBzeiwgc3opO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICAvLyBTdWJ0bGUgc2hpbW1lcmluZyB2aW9sZXQgcG9ydGFsIGdsb3cgb24gdGhlIGRpc3RhbnQgbWlycm9yXG4gICAgY29uc3QgbXAgPSBub3JtVG9TY3JlZW4ocmVjdCwgMC41MTUsIDAuMzkpO1xuICAgIGNvbnN0IHB1bHNlID0gMC43ICsgTWF0aC5zaW4odGltZSAqIDIuNikgKiAwLjM7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguZ2xvYmFsQ29tcG9zaXRlT3BlcmF0aW9uID0gJ3NjcmVlbic7XG4gICAgY29uc3QgbWcgPSBjdHguY3JlYXRlUmFkaWFsR3JhZGllbnQobXAueCwgbXAueSwgNCwgbXAueCwgbXAueSwgcmVjdC5oICogMC4xNCk7XG4gICAgbWcuYWRkQ29sb3JTdG9wKDAsIGByZ2JhKDE2NCwgMTE4LCAyMjQsICR7MC4zMiAqIHB1bHNlfSlgKTtcbiAgICBtZy5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMCwgMCwgMCwgMCknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gbWc7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMobXAueCwgbXAueSwgcmVjdC5oICogMC4xNCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIC8vIERyYXcgc3VidGxlIGRpZWdldGljIGJyYXNzIGhvdHNwb3QgYmVhY29uc1xuICAgIGZvciAoY29uc3QgaHMgb2YgSE9UU1BPVFMpIHtcbiAgICAgIGlmICghdGhpcy5pc0hvdHNwb3RBY3RpdmUoc3RhdGUsIGhzLmlkKSkgY29udGludWU7XG4gICAgICAvLyBEb24ndCBkcmF3IGEgYmVhY29uIGZvciBhbHJlYWR5LWluc3BlY3RlZCB3YXRjaC9jb21wYXNzIHVubGVzcyBob3ZlcmVkXG4gICAgICBpZiAoaHMuaWQgPT09ICd3YXRjaCcgJiYgc3RhdGUuaW52ZW50b3J5LndhdGNoSW5zcGVjdGVkICYmIHRoaXMuaG92ZXJlZElkICE9PSAnd2F0Y2gnKSBjb250aW51ZTtcbiAgICAgIGlmIChocy5pZCA9PT0gJ2NvbXBhc3MnICYmIHN0YXRlLmludmVudG9yeS5jb21wYXNzSW5zcGVjdGVkICYmIHRoaXMuaG92ZXJlZElkICE9PSAnY29tcGFzcycpIGNvbnRpbnVlO1xuICAgICAgaWYgKGhzLmlkID09PSAnam91cm5hbCcgJiYgc3RhdGUuaW52ZW50b3J5LmpvdXJuYWxSZWFkICYmIHRoaXMuaG92ZXJlZElkICE9PSAnam91cm5hbCcpIGNvbnRpbnVlO1xuXG4gICAgICBjb25zdCBwID0gbm9ybVRvU2NyZWVuKHJlY3QsIGhzLm54LCBocy5ueSk7XG4gICAgICBjb25zdCBpc0hvdmVyID0gdGhpcy5ob3ZlcmVkSWQgPT09IGhzLmlkO1xuICAgICAgY29uc3QgcmluZ1IgPSAoaXNIb3ZlciA/IDE4IDogMTMpICsgTWF0aC5zaW4odGltZSAqIDMuNCArIGhzLm54ICogMTApICogMi4yO1xuXG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gaHMuaWQgPT09ICdtaXJyb3InID8gJ3JnYmEoMjE4LCAxNzQsIDI1NSwgMC45MiknIDogJ3JnYmEoMjMyLCAxODgsIDEwMiwgMC44OCknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IGlzSG92ZXIgPyAyLjYgOiAxLjg7XG4gICAgICBjdHguc2hhZG93Q29sb3IgPSBocy5pZCA9PT0gJ21pcnJvcicgPyAnI2I4ODJmZicgOiAnI2U1YjI1NCc7XG4gICAgICBjdHguc2hhZG93Qmx1ciA9IGlzSG92ZXIgPyAxNCA6IDg7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKHAueCwgcC55LCByaW5nUiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICBjdHguZmlsbFN0eWxlID0gaXNIb3ZlciA/ICdyZ2JhKDI1NSwgMjMyLCAxNzgsIDAuOTUpJyA6ICdyZ2JhKDIzMiwgMTg4LCAxMDIsIDAuNzUpJztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMocC54LCBwLnksIGlzSG92ZXIgPyA0LjUgOiAzLjIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgICBpZiAoaXNIb3ZlciB8fCBocy5pZCA9PT0gJ21pcnJvcicpIHtcbiAgICAgICAgdGhpcy5kcmF3TGFiZWxQaWxsKGN0eCwgcC54LCBwLnkgLSByaW5nUiAtIDE0LCBocy5sYWJlbCk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3TGFiZWxQaWxsKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCB4OiBudW1iZXIsIHk6IG51bWJlciwgdGV4dDogc3RyaW5nKTogdm9pZCB7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguZm9udCA9ICc3MDAgMTRweCBTcGVjdHJhbCwgR2VvcmdpYSwgc2VyaWYnO1xuICAgIGNvbnN0IHcgPSBjdHgubWVhc3VyZVRleHQodGV4dCkud2lkdGggKyAyMjtcbiAgICBjb25zdCBoID0gMjg7XG4gICAgY29uc3QgcnggPSBNYXRoLm1heCgxMiwgTWF0aC5taW4oY3R4LmNhbnZhcy53aWR0aCAvICh3aW5kb3cuZGV2aWNlUGl4ZWxSYXRpbyB8fCAxKSAtIHcgLSAxMiwgeCAtIHcgKiAwLjUpKTtcbiAgICBjb25zdCByeSA9IE1hdGgubWF4KDU4LCB5IC0gaCAqIDAuNSk7XG5cbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMTIsIDEwLCAxMCwgMC44OCknO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDIxMiwgMTY4LCA4MywgMC42NSknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgucm91bmRSZWN0KHJ4LCByeSwgdywgaCwgMyk7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICBjdHguZmlsbFN0eWxlID0gJyNmNWU4Y2InO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgY3R4LmZpbGxUZXh0KHRleHQsIHJ4ICsgdyAqIDAuNSwgcnkgKyBoICogMC41ICsgMSk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxufVxuIiwgImltcG9ydCB7IG5vcm1Ub1NjcmVlbiB9IGZyb20gJy4uL2Fzc2V0cyc7XG5pbXBvcnQgdHlwZSB7IEFzc2V0QmFuayB9IGZyb20gJy4uL2Fzc2V0cyc7XG5pbXBvcnQgdHlwZSB7IEF0bW9zcGhlcmVTeXN0ZW0gfSBmcm9tICcuLi9hdG1vc3BoZXJlJztcbmltcG9ydCB0eXBlIHsgR2FtZUF1ZGlvIH0gZnJvbSAnLi4vYXVkaW8nO1xuaW1wb3J0IHR5cGUgeyBHYW1lU3RhdGUsIFBvaW50ZXJJbmZvLCBTY2VuZVJlY3QgfSBmcm9tICcuLi90eXBlcyc7XG5pbXBvcnQgdHlwZSB7IFVJQ29udHJvbGxlciB9IGZyb20gJy4uL3VpJztcblxuY29uc3QgU0FMVF9DT1VOVCA9IDMyO1xuY29uc3QgRUxMSVBTRV9DWCA9IDAuNDk7XG5jb25zdCBFTExJUFNFX0NZID0gMC42MDU7XG5jb25zdCBFTExJUFNFX1JYID0gMC4yNjU7XG5jb25zdCBFTExJUFNFX1JZID0gMC4xNDA7XG5cbmludGVyZmFjZSBXYXJkU3BlYyB7XG4gIGlkOiAnR0VEJyB8ICdQQUwnIHwgJ0RSVVgnO1xuICBueDogbnVtYmVyO1xuICBueTogbnVtYmVyO1xuICBwb2ludHM6IFtudW1iZXIsIG51bWJlcl1bXTsgLy8gcmVsYXRpdmUgLTEuLjEgc3Ryb2tlIHBhdGhcbn1cblxuY29uc3QgV0FSRF9TUEVDUzogV2FyZFNwZWNbXSA9IFtcbiAge1xuICAgIGlkOiAnR0VEJyxcbiAgICBueDogMC4zNTUsXG4gICAgbnk6IDAuNjE1LFxuICAgIHBvaW50czogW1xuICAgICAgWy0wLjcsIC0wLjddLFxuICAgICAgWzAuNywgLTAuN10sXG4gICAgICBbMC4wLCAwLjBdLFxuICAgICAgWzAuNywgMC43XSxcbiAgICAgIFstMC43LCAwLjddLFxuICAgIF0sXG4gIH0sXG4gIHtcbiAgICBpZDogJ1BBTCcsXG4gICAgbng6IDAuNDksXG4gICAgbnk6IDAuNjUwLFxuICAgIHBvaW50czogW1xuICAgICAgWzAuMCwgLTAuOF0sXG4gICAgICBbMC43NSwgMC4wXSxcbiAgICAgIFswLjAsIDAuOF0sXG4gICAgICBbLTAuNzUsIDAuMF0sXG4gICAgICBbMC4wLCAtMC44XSxcbiAgICBdLFxuICB9LFxuICB7XG4gICAgaWQ6ICdEUlVYJyxcbiAgICBueDogMC42MjUsXG4gICAgbnk6IDAuNjE1LFxuICAgIHBvaW50czogW1xuICAgICAgWy0wLjcsIDAuN10sXG4gICAgICBbMC4wLCAtMC44XSxcbiAgICAgIFswLjcsIDAuN10sXG4gICAgICBbLTAuNjUsIC0wLjE1XSxcbiAgICAgIFswLjY1LCAtMC4xNV0sXG4gICAgXSxcbiAgfSxcbl07XG5cbmV4cG9ydCBjbGFzcyBTY2VuZTJQZXJpbWV0ZXIge1xuICBwcml2YXRlIHdoaXNwZXJUaW1lciA9IDQuMDtcbiAgcHJpdmF0ZSBhY3RpdmVXYXJkSW5kZXggPSAtMTtcblxuICBnZXRTYWx0Tm9kZVBvcyhpZHg6IG51bWJlcik6IHsgbng6IG51bWJlcjsgbnk6IG51bWJlciB9IHtcbiAgICBjb25zdCBhID0gKGlkeCAvIFNBTFRfQ09VTlQpICogTWF0aC5QSSAqIDI7XG4gICAgcmV0dXJuIHtcbiAgICAgIG54OiBFTExJUFNFX0NYICsgTWF0aC5jb3MoYSkgKiBFTExJUFNFX1JYLFxuICAgICAgbnk6IEVMTElQU0VfQ1kgKyBNYXRoLnNpbihhKSAqIEVMTElQU0VfUlksXG4gICAgfTtcbiAgfVxuXG4gIGlzQ29tcGxldGUoc3RhdGU6IEdhbWVTdGF0ZSk6IGJvb2xlYW4ge1xuICAgIHJldHVybiBzdGF0ZS5zY2VuZTIuc2FsdENvbXBsZXRlICYmIHN0YXRlLnNjZW5lMi53YXJkcy5ldmVyeSgodykgPT4gdy5jb21wbGV0ZSk7XG4gIH1cblxuICBwdW1wQmVsbG93cyhzdGF0ZTogR2FtZVN0YXRlLCByZWN0OiBTY2VuZVJlY3QsIGF1ZGlvOiBHYW1lQXVkaW8sIGF0bW86IEF0bW9zcGhlcmVTeXN0ZW0sIHVpOiBVSUNvbnRyb2xsZXIpOiB2b2lkIHtcbiAgICBzdGF0ZS5zY2VuZTIubGFudGVybldhcm10aCA9IE1hdGgubWluKDEwMCwgc3RhdGUuc2NlbmUyLmxhbnRlcm5XYXJtdGggKyAyNik7XG4gICAgc3RhdGUuc2NlbmUyLmJlbGxvd3NQdW1wcysrO1xuICAgIGF1ZGlvLnBsYXkoJ2JlbGxvd3MnLCAwLjg1KTtcbiAgICBjb25zdCBscCA9IG5vcm1Ub1NjcmVlbihyZWN0LCAwLjc5LCAwLjc1KTtcbiAgICBhdG1vLnNwYXduQnVyc3QobHAueCwgbHAueSAtIDEyLCAxNiwgJyNmZmM5NjYnLCAnc3BhcmsnLCA5MCk7XG4gICAgdWkuc2hvd1RvYXN0KCdZb3UgcHVtcCB0aGUgYmVsbG93c1x1MjAxNGFtYmVyIGZsYW1lIHJvYXJzIGJhY2sgYWdhaW5zdCB0aGUgc3ViLXplcm8gY2hpbGwuJywgMi42KTtcbiAgfVxuXG4gIHBvdXJPaWwoc3RhdGU6IEdhbWVTdGF0ZSwgcmVjdDogU2NlbmVSZWN0LCBhdWRpbzogR2FtZUF1ZGlvLCBhdG1vOiBBdG1vc3BoZXJlU3lzdGVtLCB1aTogVUlDb250cm9sbGVyKTogdm9pZCB7XG4gICAgc3RhdGUuc2NlbmUyLmxhbnRlcm5XYXJtdGggPSBNYXRoLm1pbigxMDAsIHN0YXRlLnNjZW5lMi5sYW50ZXJuV2FybXRoICsgNDIpO1xuICAgIHN0YXRlLnNjZW5lMi5vaWxQb3VycysrO1xuICAgIGF1ZGlvLnBsYXkoJ29pbFBvdXInLCAwLjg1KTtcbiAgICBjb25zdCBscCA9IG5vcm1Ub1NjcmVlbihyZWN0LCAwLjc5LCAwLjc1KTtcbiAgICBhdG1vLnNwYXduQnVyc3QobHAueCwgbHAueSAtIDgsIDIyLCAnI2ZmYWU0MicsICdzcGFyaycsIDEwNSk7XG4gICAgdWkuc2hvd1RvYXN0KCdCYXktbGF1cmVsIG9pbCBmaWxscyB0aGUgYnJhc3MgcmVzZXJ2b2lyLCBkcml2aW5nIGJhY2sgdGhlIGZyb3N0LicsIDIuOCk7XG4gIH1cblxuICB1cGRhdGUoXG4gICAgZHQ6IG51bWJlcixcbiAgICBzdGF0ZTogR2FtZVN0YXRlLFxuICAgIHBvaW50ZXI6IFBvaW50ZXJJbmZvLFxuICAgIHJlY3Q6IFNjZW5lUmVjdCxcbiAgICBhdWRpbzogR2FtZUF1ZGlvLFxuICAgIHVpOiBVSUNvbnRyb2xsZXIsXG4gICAgYXRtbzogQXRtb3NwaGVyZVN5c3RlbVxuICApOiB2b2lkIHtcbiAgICBjb25zdCBzMiA9IHN0YXRlLnNjZW5lMjtcblxuICAgIC8vIFN1Yi16ZXJvIGNoaWxsIHN0ZWFkaWx5IGRyYWlucyBsYW50ZXJuIHdhcm10aCB3aGlsZSBwZXJpbWV0ZXIgaXMgaW5jb21wbGV0ZVxuICAgIGlmICghdGhpcy5pc0NvbXBsZXRlKHN0YXRlKSAmJiAhc3RhdGUubW9kYWxPcGVuKSB7XG4gICAgICBzMi5sYW50ZXJuV2FybXRoID0gTWF0aC5tYXgoMTIsIHMyLmxhbnRlcm5XYXJtdGggLSBkdCAqIDIuNik7XG4gICAgICBzdGF0ZS5wbGF5ZXIud2FybXRoID0gczIubGFudGVybldhcm10aDtcbiAgICB9XG5cbiAgICAvLyBTcGVjdHJhbCB3aGlzcGVycyBncm93IGxvdWRlciBuZWFyIHRoZSBtaXJyb3JcbiAgICB0aGlzLndoaXNwZXJUaW1lciAtPSBkdDtcbiAgICBpZiAodGhpcy53aGlzcGVyVGltZXIgPD0gMCAmJiAhdGhpcy5pc0NvbXBsZXRlKHN0YXRlKSkge1xuICAgICAgdGhpcy53aGlzcGVyVGltZXIgPSA2LjUgKyBNYXRoLnJhbmRvbSgpICogNC41O1xuICAgICAgYXVkaW8ucGxheSgnd2hpc3BlcicsIDAuNTUsIDAuMDgsIDEyMDApO1xuICAgIH1cblxuICAgIGZvciAoY29uc3QgdyBvZiBzMi53YXJkcykge1xuICAgICAgaWYgKHcuc3BhcmtUaW1lciA+IDApIHcuc3BhcmtUaW1lciA9IE1hdGgubWF4KDAsIHcuc3BhcmtUaW1lciAtIGR0KTtcbiAgICB9XG5cbiAgICBpZiAoc3RhdGUubW9kYWxPcGVuKSByZXR1cm47XG5cbiAgICAvLyBDbGlja2luZyB0aGUgYnJhc3MgbGFudGVybiBkaXJlY3RseSBmZWVkcyB3YXJtdGhcbiAgICBpZiAocG9pbnRlci5qdXN0RG93bikge1xuICAgICAgY29uc3QgZExhbnRlcm4gPSBNYXRoLmh5cG90KHBvaW50ZXIubnggLSAwLjc5LCBwb2ludGVyLm55IC0gMC43NSk7XG4gICAgICBpZiAoZExhbnRlcm4gPCAwLjA4NSkge1xuICAgICAgICB0aGlzLnB1bXBCZWxsb3dzKHN0YXRlLCByZWN0LCBhdWRpbywgYXRtbywgdWkpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gUGhhc2UgMkE6IENsaWNrL2RyYWcgdG8gdHJhY2UgdGhlIGNvbnNlY3JhdGVkIHNlYSBzYWx0IGNpcmNsZVxuICAgIGlmICghczIuc2FsdENvbXBsZXRlICYmIHBvaW50ZXIuZG93bikge1xuICAgICAgbGV0IG5ld2x5TGl0ID0gMDtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgU0FMVF9DT1VOVDsgaSsrKSB7XG4gICAgICAgIGlmIChzMi5zYWx0Tm9kZXNbaV0pIGNvbnRpbnVlO1xuICAgICAgICBjb25zdCBuID0gdGhpcy5nZXRTYWx0Tm9kZVBvcyhpKTtcbiAgICAgICAgY29uc3QgZGlzdCA9IE1hdGguaHlwb3QocG9pbnRlci5ueCAtIG4ubngsIChwb2ludGVyLm55IC0gbi5ueSkgKiAxLjQ1KTtcbiAgICAgICAgaWYgKGRpc3QgPCAwLjA2OCkge1xuICAgICAgICAgIHMyLnNhbHROb2Rlc1tpXSA9IHRydWU7XG4gICAgICAgICAgbmV3bHlMaXQrKztcbiAgICAgICAgICBjb25zdCBzcCA9IG5vcm1Ub1NjcmVlbihyZWN0LCBuLm54LCBuLm55KTtcbiAgICAgICAgICBhdG1vLnNwYXduQnVyc3Qoc3AueCwgc3AueSwgNCwgJyNlZWY3ZmYnLCAnc2FsdCcsIDQ1KTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgaWYgKG5ld2x5TGl0ID4gMCkge1xuICAgICAgICBhdWRpby5wbGF5KCdzYWx0SGlzcycsIDAuNjUsIDAuMSwgMTMwKTtcbiAgICAgICAgY29uc3QgY291bnQgPSBzMi5zYWx0Tm9kZXMuZmlsdGVyKEJvb2xlYW4pLmxlbmd0aDtcbiAgICAgICAgaWYgKGNvdW50ID49IE1hdGguZmxvb3IoU0FMVF9DT1VOVCAqIDAuODgpKSB7XG4gICAgICAgICAgczIuc2FsdE5vZGVzLmZpbGwodHJ1ZSk7XG4gICAgICAgICAgczIuc2FsdENvbXBsZXRlID0gdHJ1ZTtcbiAgICAgICAgICBzdGF0ZS5zY29yZSArPSAyMDA7XG4gICAgICAgICAgYXVkaW8ucGxheSgnd2FyZENoaW1lJywgMC44KTtcbiAgICAgICAgICBhdG1vLnRyaWdnZXJTaGFrZSg0KTtcbiAgICAgICAgICB1aS5zaG93VG9hc3QoJ1RoZSBzYWx0IGNpcmNsZSBoaXNzZXMgYW5kIGxvY2tzISBOb3cgdHJhY2UgdGhlIHRocmVlIEVub2NoaWFuIHdhcmRzOiBHRUQsIFBBTCwgRFJVWC4nKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFBoYXNlIDJCOiBUcmFjZSB0aGUgMyBFbm9jaGlhbiBnbHlwaHMgKEdFRCwgUEFMLCBEUlVYKSB3aXRoIHNpbHZlci1uaXRyYXRlIGNoYWxrXG4gICAgaWYgKHMyLnNhbHRDb21wbGV0ZSAmJiAhdGhpcy5pc0NvbXBsZXRlKHN0YXRlKSkge1xuICAgICAgaWYgKHBvaW50ZXIuanVzdERvd24pIHtcbiAgICAgICAgdGhpcy5hY3RpdmVXYXJkSW5kZXggPSAtMTtcbiAgICAgICAgbGV0IGJlc3REaXN0ID0gMC4wNzg7XG4gICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgV0FSRF9TUEVDUy5sZW5ndGg7IGkrKykge1xuICAgICAgICAgIGlmIChzMi53YXJkc1tpXS5jb21wbGV0ZSkgY29udGludWU7XG4gICAgICAgICAgY29uc3Qgd3MgPSBXQVJEX1NQRUNTW2ldO1xuICAgICAgICAgIGNvbnN0IGQgPSBNYXRoLmh5cG90KHBvaW50ZXIubnggLSB3cy5ueCwgcG9pbnRlci5ueSAtIHdzLm55KTtcbiAgICAgICAgICBpZiAoZCA8IGJlc3REaXN0KSB7XG4gICAgICAgICAgICBiZXN0RGlzdCA9IGQ7XG4gICAgICAgICAgICB0aGlzLmFjdGl2ZVdhcmRJbmRleCA9IGk7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIGlmIChwb2ludGVyLmRvd24gJiYgdGhpcy5hY3RpdmVXYXJkSW5kZXggPj0gMCkge1xuICAgICAgICBjb25zdCB3ID0gczIud2FyZHNbdGhpcy5hY3RpdmVXYXJkSW5kZXhdO1xuICAgICAgICBjb25zdCB3cyA9IFdBUkRfU1BFQ1NbdGhpcy5hY3RpdmVXYXJkSW5kZXhdO1xuICAgICAgICBjb25zdCBtb3ZlRGlzdCA9IE1hdGguaHlwb3QocG9pbnRlci5keCwgcG9pbnRlci5keSk7XG4gICAgICAgIGNvbnN0IG5lYXJXYXJkID0gTWF0aC5oeXBvdChwb2ludGVyLm54IC0gd3MubngsIHBvaW50ZXIubnkgLSB3cy5ueSkgPCAwLjA5NTtcbiAgICAgICAgaWYgKG5lYXJXYXJkICYmIChtb3ZlRGlzdCA+IDEuMiB8fCBwb2ludGVyLmp1c3REb3duKSkge1xuICAgICAgICAgIHcucHJvZ3Jlc3MgPSBNYXRoLm1pbigxLCB3LnByb2dyZXNzICsgTWF0aC5tYXgoMC4wNTUsIG1vdmVEaXN0ICogMC4wMDU1KSk7XG4gICAgICAgICAgYXVkaW8ucGxheSgnY2hhbGtTY3JhcGUnLCAwLjYyLCAwLjEyLCAxMjApO1xuICAgICAgICAgIGNvbnN0IHNwID0gbm9ybVRvU2NyZWVuKHJlY3QsIHBvaW50ZXIubngsIHBvaW50ZXIubnkpO1xuICAgICAgICAgIGF0bW8uc3Bhd25CdXJzdChzcC54LCBzcC55LCAyLCAnI2Q4YjRmZicsICdzcGFyaycsIDM1KTtcblxuICAgICAgICAgIGlmICh3LnByb2dyZXNzID49IDEgJiYgIXcuY29tcGxldGUpIHtcbiAgICAgICAgICAgIHcuY29tcGxldGUgPSB0cnVlO1xuICAgICAgICAgICAgdy5zcGFya1RpbWVyID0gMS42O1xuICAgICAgICAgICAgc3RhdGUuc2NvcmUgKz0gMTUwO1xuICAgICAgICAgICAgYXVkaW8ucGxheSgnd2FyZENoaW1lJywgMC45MiwgMC4wNCwgODApO1xuICAgICAgICAgICAgYXRtby50cmlnZ2VyU2hha2UoNSk7XG4gICAgICAgICAgICBjb25zdCB3cCA9IG5vcm1Ub1NjcmVlbihyZWN0LCB3cy5ueCwgd3MubnkpO1xuICAgICAgICAgICAgYXRtby5zcGF3bkJ1cnN0KHdwLngsIHdwLnksIDI2LCAnI2Y2Y2Y2ZScsICdzcGFyaycsIDExMCk7XG4gICAgICAgICAgICBhdG1vLnNwYXduQnVyc3Qod3AueCwgd3AueSwgMjIsICcjYzA4NGZjJywgJ3NwYXJrJywgOTUpO1xuICAgICAgICAgICAgdGhpcy5hY3RpdmVXYXJkSW5kZXggPSAtMTtcblxuICAgICAgICAgICAgaWYgKHRoaXMuaXNDb21wbGV0ZShzdGF0ZSkpIHtcbiAgICAgICAgICAgICAgdWkuc2hvd1RvYXN0KCdBbGwgdGhyZWUgU2VhbHMgb2YgU29sb21vbiBwdWxzZSB3aXRoIHZpb2xldCBmaXJlISBUaGUgYm91bmRhcnkgaG9sZHMuJyk7XG4gICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICB1aS5zaG93VG9hc3QoYFdhcmQgJHt3LmlkfSBpbnNjcmliZWRcdTIwMTRhIGdvbGRlbi12aW9sZXQgcHVsc2UgZ3JvdW5kcyB0aGUgZmxvb3Jib2FyZHMuYCk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIGlmIChwb2ludGVyLmp1c3RVcCkge1xuICAgICAgICB0aGlzLmFjdGl2ZVdhcmRJbmRleCA9IC0xO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHJlbmRlcihcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICBzdGF0ZTogR2FtZVN0YXRlLFxuICAgIHJlY3Q6IFNjZW5lUmVjdCxcbiAgICBhc3NldHM6IEFzc2V0QmFuayxcbiAgICB0aW1lOiBudW1iZXJcbiAgKTogdm9pZCB7XG4gICAgY3R4LmRyYXdJbWFnZShhc3NldHMuYmdTY2VuZTIsIHJlY3QueCwgcmVjdC55LCByZWN0LncsIHJlY3QuaCk7XG5cbiAgICBjb25zdCBzMiA9IHN0YXRlLnNjZW5lMjtcbiAgICBjb25zdCBjeCA9IHJlY3QueCArIEVMTElQU0VfQ1ggKiByZWN0Lnc7XG4gICAgY29uc3QgY3kgPSByZWN0LnkgKyBFTExJUFNFX0NZICogcmVjdC5oO1xuICAgIGNvbnN0IHJ4ID0gRUxMSVBTRV9SWCAqIHJlY3QudztcbiAgICBjb25zdCByeSA9IEVMTElQU0VfUlkgKiByZWN0Lmg7XG5cbiAgICAvLyAxLiBGYWludCBkYXNoZWQgZ3VpZGUgcmluZyBiZWZvcmUgc2FsdCBpcyBjb21wbGV0ZVxuICAgIGlmICghczIuc2FsdENvbXBsZXRlKSB7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gYHJnYmEoMjEwLCAyMzIsIDI0OCwgJHswLjMyICsgTWF0aC5zaW4odGltZSAqIDMpICogMC4xMn0pYDtcbiAgICAgIGN0eC5saW5lV2lkdGggPSAzO1xuICAgICAgY3R4LnNldExpbmVEYXNoKFsxMCwgMTBdKTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5lbGxpcHNlKGN4LCBjeSwgcngsIHJ5LCAwLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cblxuICAgIC8vIDIuIFJlbmRlciBwb3VyZWQgY29uc2VjcmF0ZWQgc2VhIHNhbHQgbm9kZXMgKyBnbG93aW5nIHNlZ21lbnRzXG4gICAgY3R4LnNhdmUoKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IFNBTFRfQ09VTlQ7IGkrKykge1xuICAgICAgaWYgKCFzMi5zYWx0Tm9kZXNbaV0pIGNvbnRpbnVlO1xuICAgICAgY29uc3QgYSA9IHRoaXMuZ2V0U2FsdE5vZGVQb3MoaSk7XG4gICAgICBjb25zdCBiID0gdGhpcy5nZXRTYWx0Tm9kZVBvcygoaSArIDEpICUgU0FMVF9DT1VOVCk7XG4gICAgICBjb25zdCBwYSA9IG5vcm1Ub1NjcmVlbihyZWN0LCBhLm54LCBhLm55KTtcbiAgICAgIGNvbnN0IHBiID0gbm9ybVRvU2NyZWVuKHJlY3QsIGIubngsIGIubnkpO1xuXG4gICAgICBpZiAoczIuc2FsdE5vZGVzWyhpICsgMSkgJSBTQUxUX0NPVU5UXSkge1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSBzMi5zYWx0Q29tcGxldGUgPyAncmdiYSgyMzUsIDI0NiwgMjU1LCAwLjkyKScgOiAncmdiYSgyMjUsIDI0MCwgMjUyLCAwLjg1KSc7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSA3O1xuICAgICAgICBjdHgubGluZUNhcCA9ICdyb3VuZCc7XG4gICAgICAgIGN0eC5zaGFkb3dDb2xvciA9IHMyLnNhbHRDb21wbGV0ZSA/ICcjYjQ5MmZmJyA6ICcjZDhlZWZmJztcbiAgICAgICAgY3R4LnNoYWRvd0JsdXIgPSBzMi5zYWx0Q29tcGxldGUgPyAxNCA6IDY7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4Lm1vdmVUbyhwYS54LCBwYS55KTtcbiAgICAgICAgY3R4LmxpbmVUbyhwYi54LCBwYi55KTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDI0MCwgMjQ4LCAyNTUsIDAuOSknO1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5hcmMocGEueCwgcGEueSwgNCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgICBjdHguZmlsbCgpO1xuICAgICAgfVxuICAgIH1cbiAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgLy8gMy4gUmVuZGVyIHRoZSBUaHJlZSBFbm9jaGlhbiBXYXJkcyAoR0VELCBQQUwsIERSVVgpIG9uY2Ugc2FsdCByaW5nIGlzIGNvbXBsZXRlXG4gICAgaWYgKHMyLnNhbHRDb21wbGV0ZSkge1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBXQVJEX1NQRUNTLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IHdzID0gV0FSRF9TUEVDU1tpXTtcbiAgICAgICAgY29uc3QgdyA9IHMyLndhcmRzW2ldO1xuICAgICAgICBjb25zdCBjZW50ZXIgPSBub3JtVG9TY3JlZW4ocmVjdCwgd3MubngsIHdzLm55KTtcbiAgICAgICAgY29uc3QgcmFkID0gcmVjdC5oICogMC4wNTY7XG5cbiAgICAgICAgY3R4LnNhdmUoKTtcbiAgICAgICAgLy8gT3V0ZXIgY2lyY2xlIG1lZGFsbGlvblxuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSB3LmNvbXBsZXRlXG4gICAgICAgICAgPyAncmdiYSgxOTYsIDEzOCwgMjU1LCAwLjk1KSdcbiAgICAgICAgICA6IGByZ2JhKDIxOCwgMTgwLCAxMDQsICR7MC41NSArIE1hdGguc2luKHRpbWUgKiAzLjUgKyBpKSAqIDAuMjV9KWA7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSB3LmNvbXBsZXRlID8gMy4yIDogMjtcbiAgICAgICAgY3R4LnNoYWRvd0NvbG9yID0gdy5jb21wbGV0ZSA/ICcjYTg1NWY3JyA6ICcjZDRhODUzJztcbiAgICAgICAgY3R4LnNoYWRvd0JsdXIgPSB3LmNvbXBsZXRlID8gMTggOiA4O1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5lbGxpcHNlKGNlbnRlci54LCBjZW50ZXIueSwgcmFkICogMS4xNSwgcmFkICogMC43MiwgMCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgICAgLy8gRmFpbnQgdHJhY2UgZ3VpZGVcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjM1LCAyMjQsIDE5OCwgMC4zNCknO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gMztcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICB3cy5wb2ludHMuZm9yRWFjaCgoW3B4LCBweV0sIGlkeCkgPT4ge1xuICAgICAgICAgIGNvbnN0IHN4ID0gY2VudGVyLnggKyBweCAqIHJhZCAqIDAuNzg7XG4gICAgICAgICAgY29uc3Qgc3kgPSBjZW50ZXIueSArIHB5ICogcmFkICogMC40ODtcbiAgICAgICAgICBpZiAoaWR4ID09PSAwKSBjdHgubW92ZVRvKHN4LCBzeSk7XG4gICAgICAgICAgZWxzZSBjdHgubGluZVRvKHN4LCBzeSk7XG4gICAgICAgIH0pO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgICAgLy8gVHJhY2VkIGdsb3dpbmcgY2hhbGsgc3Ryb2tlXG4gICAgICAgIGlmICh3LnByb2dyZXNzID4gMC4wMikge1xuICAgICAgICAgIGNvbnN0IHRvdGFsU2VncyA9IHdzLnBvaW50cy5sZW5ndGggLSAxO1xuICAgICAgICAgIGNvbnN0IGV4YWN0ID0gdy5wcm9ncmVzcyAqIHRvdGFsU2VncztcbiAgICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSB3LmNvbXBsZXRlID8gJyNmN2Q4N2MnIDogJyNlOGRjZmYnO1xuICAgICAgICAgIGN0eC5saW5lV2lkdGggPSB3LmNvbXBsZXRlID8gNC41IDogNDtcbiAgICAgICAgICBjdHgubGluZUNhcCA9ICdyb3VuZCc7XG4gICAgICAgICAgY3R4LmxpbmVKb2luID0gJ3JvdW5kJztcbiAgICAgICAgICBjdHguc2hhZG93Q29sb3IgPSB3LmNvbXBsZXRlID8gJyNjMDg0ZmMnIDogJyNmZmZmZmYnO1xuICAgICAgICAgIGN0eC5zaGFkb3dCbHVyID0gMTY7XG4gICAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICAgIGZvciAobGV0IHMgPSAwOyBzIDwgdG90YWxTZWdzOyBzKyspIHtcbiAgICAgICAgICAgIGNvbnN0IHNlZ1QgPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCBleGFjdCAtIHMpKTtcbiAgICAgICAgICAgIGlmIChzZWdUIDw9IDApIGJyZWFrO1xuICAgICAgICAgICAgY29uc3QgW3gwLCB5MF0gPSB3cy5wb2ludHNbc107XG4gICAgICAgICAgICBjb25zdCBbeDEsIHkxXSA9IHdzLnBvaW50c1tzICsgMV07XG4gICAgICAgICAgICBjb25zdCBzeDAgPSBjZW50ZXIueCArIHgwICogcmFkICogMC43ODtcbiAgICAgICAgICAgIGNvbnN0IHN5MCA9IGNlbnRlci55ICsgeTAgKiByYWQgKiAwLjQ4O1xuICAgICAgICAgICAgY29uc3Qgc3gxID0gY2VudGVyLnggKyAoeDAgKyAoeDEgLSB4MCkgKiBzZWdUKSAqIHJhZCAqIDAuNzg7XG4gICAgICAgICAgICBjb25zdCBzeTEgPSBjZW50ZXIueSArICh5MCArICh5MSAtIHkwKSAqIHNlZ1QpICogcmFkICogMC40ODtcbiAgICAgICAgICAgIGlmIChzID09PSAwKSBjdHgubW92ZVRvKHN4MCwgc3kwKTtcbiAgICAgICAgICAgIGN0eC5saW5lVG8oc3gxLCBzeTEpO1xuICAgICAgICAgIH1cbiAgICAgICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBXYXJkIG5hbWUgbGFiZWwgdW5kZXJuZWF0aFxuICAgICAgICBjdHguZm9udCA9ICc3MDAgMTRweCBTcGVjdHJhbCwgR2VvcmdpYSwgc2VyaWYnO1xuICAgICAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSB3LmNvbXBsZXRlID8gJyNmNmQ4ODQnIDogJyNlOGRjYzAnO1xuICAgICAgICBjdHguc2hhZG93Q29sb3IgPSAnIzAwMCc7XG4gICAgICAgIGN0eC5zaGFkb3dCbHVyID0gNjtcbiAgICAgICAgY3R4LmZpbGxUZXh0KHcuY29tcGxldGUgPyBgJHt3cy5pZH0gXHUyNzEzYCA6IGBUUkFDRSAke3dzLmlkfWAsIGNlbnRlci54LCBjZW50ZXIueSArIHJhZCAqIDAuOTYpO1xuICAgICAgICBjdHgucmVzdG9yZSgpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIDQuIExhbnRlcm4gaW50ZXJhY3Rpb24gcHJvbXB0IGlmIHdhcm10aCBkcm9wcyBiZWxvdyA1NSVcbiAgICBpZiAoczIubGFudGVybldhcm10aCA8IDU1ICYmICF0aGlzLmlzQ29tcGxldGUoc3RhdGUpKSB7XG4gICAgICBjb25zdCBscCA9IG5vcm1Ub1NjcmVlbihyZWN0LCAwLjc5LCAwLjYyKTtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguZm9udCA9ICc3MDAgMTRweCBTcGVjdHJhbCwgR2VvcmdpYSwgc2VyaWYnO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZmZjZjcwJztcbiAgICAgIGN0eC5zaGFkb3dDb2xvciA9ICcjMDAwJztcbiAgICAgIGN0eC5zaGFkb3dCbHVyID0gODtcbiAgICAgIGN0eC5maWxsVGV4dCgnRkxBTUUgRkFESU5HIFx1MjAxNCBGRUVEIExBTlRFUk4nLCBscC54LCBscC55KTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuICB9XG59XG4iLCAiaW1wb3J0IHsgbm9ybVRvU2NyZWVuIH0gZnJvbSAnLi4vYXNzZXRzJztcbmltcG9ydCB0eXBlIHsgQXNzZXRCYW5rIH0gZnJvbSAnLi4vYXNzZXRzJztcbmltcG9ydCB0eXBlIHsgQXRtb3NwaGVyZVN5c3RlbSB9IGZyb20gJy4uL2F0bW9zcGhlcmUnO1xuaW1wb3J0IHR5cGUgeyBHYW1lQXVkaW8gfSBmcm9tICcuLi9hdWRpbyc7XG5pbXBvcnQgdHlwZSB7IEdhbWVTdGF0ZSwgUG9pbnRlckluZm8sIFNjZW5lUmVjdCB9IGZyb20gJy4uL3R5cGVzJztcbmltcG9ydCB0eXBlIHsgVUlDb250cm9sbGVyIH0gZnJvbSAnLi4vdWknO1xuXG5jb25zdCBDSEFJTl9QQVRIUzogeyB5TGVmdDogbnVtYmVyOyB5UmlnaHQ6IG51bWJlciB9W10gPSBbXG4gIHsgeUxlZnQ6IDAuMzEsIHlSaWdodDogMC40MSB9LFxuICB7IHlMZWZ0OiAwLjQ3LCB5UmlnaHQ6IDAuNDQgfSxcbiAgeyB5TGVmdDogMC41OCwgeVJpZ2h0OiAwLjU0IH0sXG5dO1xuXG5jb25zdCBQQURMT0NLX1BPUzogW251bWJlciwgbnVtYmVyXVtdID0gW1xuICBbMC40OTUsIDAuMzZdLFxuICBbMC41MzUsIDAuNDZdLFxuICBbMC40NywgMC41NjVdLFxuXTtcblxuY29uc3QgTE9DS19OWCA9IDAuNTA7XG5jb25zdCBMT0NLX05ZID0gMC43MjtcblxuZXhwb3J0IGNsYXNzIFNjZW5lM0JpbmRpbmcge1xuICBwcml2YXRlIGRyYWdnaW5nU2hyb3VkID0gZmFsc2U7XG4gIHByaXZhdGUgZHJhZ2dpbmdDaGFpbiA9IGZhbHNlO1xuICBwcml2YXRlIHR1cm5pbmdLZXkgPSBmYWxzZTtcblxuICB1cGRhdGUoXG4gICAgZHQ6IG51bWJlcixcbiAgICBzdGF0ZTogR2FtZVN0YXRlLFxuICAgIHBvaW50ZXI6IFBvaW50ZXJJbmZvLFxuICAgIHJlY3Q6IFNjZW5lUmVjdCxcbiAgICBhdWRpbzogR2FtZUF1ZGlvLFxuICAgIHVpOiBVSUNvbnRyb2xsZXIsXG4gICAgYXRtbzogQXRtb3NwaGVyZVN5c3RlbVxuICApOiB2b2lkIHtcbiAgICBjb25zdCBzMyA9IHN0YXRlLnNjZW5lMztcblxuICAgIC8vIFNwZWN0cmFsIHdoaXNwZXJzIGdyb3cgbG91ZGVyIG5lYXIgdGhlIHVuY292ZXJlZCBtaXJyb3JcbiAgICBpZiAoIXMzLnNocm91ZENvbXBsZXRlICYmICFzdGF0ZS5tb2RhbE9wZW4pIHtcbiAgICAgIHMzLndoaXNwZXJUaW1lciAtPSBkdDtcbiAgICAgIGlmIChzMy53aGlzcGVyVGltZXIgPD0gMCkge1xuICAgICAgICBzMy53aGlzcGVyVGltZXIgPSA0LjIgKyBNYXRoLnJhbmRvbSgpICogMi44O1xuICAgICAgICBhdWRpby5wbGF5KCd3aGlzcGVyJywgMC44NSwgMC4wOCwgMTIwMCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgaWYgKHN0YXRlLm1vZGFsT3BlbikgcmV0dXJuO1xuXG4gICAgLy8gUGhhc2UgM0E6IEhlYXZlIHRoZSBoZWF2eSBjcmltc29uIHZlbHZldCBzaHJvdWQgdXAgYW5kIG92ZXIgdGhlIG9ic2lkaWFuIGFyY2hcbiAgICBpZiAoIXMzLnNocm91ZENvbXBsZXRlKSB7XG4gICAgICBpZiAocG9pbnRlci5qdXN0RG93bikge1xuICAgICAgICBjb25zdCBuZWFyUGlsZSA9IE1hdGguaHlwb3QocG9pbnRlci5ueCAtIDAuMjIsIHBvaW50ZXIubnkgLSAwLjcyKSA8IDAuMTY7XG4gICAgICAgIGNvbnN0IG5lYXJNaXJyb3IgPSBwb2ludGVyLm54ID4gMC4zNCAmJiBwb2ludGVyLm54IDwgMC42NiAmJiBwb2ludGVyLm55ID4gMC4xOCAmJiBwb2ludGVyLm55IDwgMC44MjtcbiAgICAgICAgaWYgKG5lYXJQaWxlIHx8IG5lYXJNaXJyb3IpIHtcbiAgICAgICAgICB0aGlzLmRyYWdnaW5nU2hyb3VkID0gdHJ1ZTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgaWYgKHRoaXMuZHJhZ2dpbmdTaHJvdWQgJiYgcG9pbnRlci5kb3duKSB7XG4gICAgICAgIGNvbnN0IGxpZnQgPSBNYXRoLm1heCgwLCAtcG9pbnRlci5keSAqIDAuMDA0MikgKyBNYXRoLm1heCgwLCBwb2ludGVyLmR4ICogMC4wMDI4KTtcbiAgICAgICAgaWYgKGxpZnQgPiAwLjAwMikge1xuICAgICAgICAgIHMzLnNocm91ZFByb2dyZXNzID0gTWF0aC5taW4oMSwgczMuc2hyb3VkUHJvZ3Jlc3MgKyBsaWZ0KTtcbiAgICAgICAgICBhdWRpby5wbGF5KCd2ZWx2ZXRIZWF2ZScsIDAuNjUsIDAuMDgsIDQyMCk7XG4gICAgICAgIH1cbiAgICAgICAgLy8gQWxzbyBhbGxvdyBkcmFnZ2luZyBkaXJlY3RseSBvbnRvIHRoZSB0b3Agb2YgdGhlIG1pcnJvciBhcmNoXG4gICAgICAgIGlmIChwb2ludGVyLm54ID4gMC4zOCAmJiBwb2ludGVyLm54IDwgMC42MiAmJiBwb2ludGVyLm55IDwgMC4zNCkge1xuICAgICAgICAgIHMzLnNocm91ZFByb2dyZXNzID0gTWF0aC5taW4oMSwgczMuc2hyb3VkUHJvZ3Jlc3MgKyBkdCAqIDEuNDUpO1xuICAgICAgICB9XG4gICAgICAgIGlmIChzMy5zaHJvdWRQcm9ncmVzcyA+PSAwLjk4KSB7XG4gICAgICAgICAgczMuc2hyb3VkUHJvZ3Jlc3MgPSAxO1xuICAgICAgICAgIHMzLnNocm91ZENvbXBsZXRlID0gdHJ1ZTtcbiAgICAgICAgICB0aGlzLmRyYWdnaW5nU2hyb3VkID0gZmFsc2U7XG4gICAgICAgICAgc3RhdGUuc2NvcmUgKz0gMjAwO1xuICAgICAgICAgIGF1ZGlvLnBsYXkoJ3ZlbHZldEhlYXZlJywgMC45Mik7XG4gICAgICAgICAgYXRtby50cmlnZ2VyU2hha2UoNik7XG4gICAgICAgICAgY29uc3QgbXAgPSBub3JtVG9TY3JlZW4ocmVjdCwgMC41LCAwLjMyKTtcbiAgICAgICAgICBhdG1vLnNwYXduQnVyc3QobXAueCwgbXAueSwgMjQsICcjYzIzNjQ1JywgJ3NwYXJrJywgOTUpO1xuICAgICAgICAgIHVpLnNob3dUb2FzdCgnQ3JpbXNvbiB2ZWx2ZXQgYmxpbmRzIHRoZSBvYnNpZGlhbiBnbGFzcyEgVGhlIHdoaXNwZXJzIGR1bGwgdG8gYSBtdWZmbGVkIGh1bS4gTm93IGNvaWwgdGhlIGlyb24gY2hhaW5zLicpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICBpZiAocG9pbnRlci5qdXN0VXApIHtcbiAgICAgICAgdGhpcy5kcmFnZ2luZ1Nocm91ZCA9IGZhbHNlO1xuICAgICAgfVxuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIFBoYXNlIDNCOiBEcmFnIGFuZCBjb2lsIDMgaGVhdnkgcnVzdGVkIGlyb24gY2hhaW5zIGFjcm9zcyB0aGUgc2hyb3VkZWQgZnJhbWVcbiAgICBpZiAoczMuY2hhaW5zQ29pbGVkIDwgMykge1xuICAgICAgY29uc3QgY3VyUGF0aCA9IENIQUlOX1BBVEhTW3MzLmNoYWluc0NvaWxlZF07XG4gICAgICBpZiAocG9pbnRlci5qdXN0RG93bikge1xuICAgICAgICBpZiAocG9pbnRlci5ueCA+IDAuMjggJiYgcG9pbnRlci5ueCA8IDAuNzIgJiYgTWF0aC5hYnMocG9pbnRlci5ueSAtIGN1clBhdGgueUxlZnQpIDwgMC4xOCkge1xuICAgICAgICAgIHRoaXMuZHJhZ2dpbmdDaGFpbiA9IHRydWU7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLmRyYWdnaW5nQ2hhaW4gJiYgcG9pbnRlci5kb3duKSB7XG4gICAgICAgIGNvbnN0IHB1bGwgPSBNYXRoLmFicyhwb2ludGVyLmR4KSAqIDAuMDA1MiArIE1hdGguYWJzKHBvaW50ZXIuZHkpICogMC4wMDE4O1xuICAgICAgICBpZiAocHVsbCA+IDAuMDAzKSB7XG4gICAgICAgICAgczMuY2hhaW5EcmFnUHJvZ3Jlc3MgPSBNYXRoLm1pbigxLCBzMy5jaGFpbkRyYWdQcm9ncmVzcyArIHB1bGwpO1xuICAgICAgICAgIGF1ZGlvLnBsYXkoJ2NoYWluQ2xhbmsnLCAwLjcsIDAuMSwgMjYwKTtcbiAgICAgICAgfVxuICAgICAgICBpZiAoczMuY2hhaW5EcmFnUHJvZ3Jlc3MgPj0gMC45NSkge1xuICAgICAgICAgIHMzLmNoYWluc0NvaWxlZCsrO1xuICAgICAgICAgIHMzLmNoYWluRHJhZ1Byb2dyZXNzID0gMDtcbiAgICAgICAgICB0aGlzLmRyYWdnaW5nQ2hhaW4gPSBmYWxzZTtcbiAgICAgICAgICBzdGF0ZS5zY29yZSArPSAxMjA7XG4gICAgICAgICAgYXVkaW8ucGxheSgnY2hhaW5DbGFuaycsIDAuOTUpO1xuICAgICAgICAgIGF0bW8udHJpZ2dlclNoYWtlKDcpO1xuICAgICAgICAgIGNvbnN0IGNwID0gbm9ybVRvU2NyZWVuKHJlY3QsIDAuNSwgKGN1clBhdGgueUxlZnQgKyBjdXJQYXRoLnlSaWdodCkgKiAwLjUpO1xuICAgICAgICAgIGF0bW8uc3Bhd25CdXJzdChjcC54LCBjcC55LCAxOCwgJyNkNGE4NTMnLCAnc3BhcmsnLCA4NSk7XG4gICAgICAgICAgaWYgKHMzLmNoYWluc0NvaWxlZCA9PT0gMykge1xuICAgICAgICAgICAgdWkuc2hvd1RvYXN0KCdBbGwgdGhyZWUgY29sZC1pcm9uIGNoYWlucyBhcmUgZHJhd24gdGF1dCEgU25hcCB0aGUgdGhyZWUgY29tYmluYXRpb24gcGFkbG9ja3Mgc2h1dC4nKTtcbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgdWkuc2hvd1RvYXN0KGBJcm9uIGNoYWluICR7czMuY2hhaW5zQ29pbGVkfSBvZiAzIGNvaWxlZCBhcm91bmQgdGhlIGZyYW1lLmApO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgaWYgKHBvaW50ZXIuanVzdFVwKSB7XG4gICAgICAgIHRoaXMuZHJhZ2dpbmdDaGFpbiA9IGZhbHNlO1xuICAgICAgfVxuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIFBoYXNlIDNDOiBTbmFwIHRoZSAzIGNvbWJpbmF0aW9uIHBhZGxvY2tzIChDbGljaywgY2xpY2ssIGNsaWNrKVxuICAgIGlmIChzMy5wYWRsb2Nrc1NuYXBwZWQuc29tZSgocCkgPT4gIXApKSB7XG4gICAgICBpZiAocG9pbnRlci5qdXN0RG93bikge1xuICAgICAgICBmb3IgKGxldCBpID0gMDsgaSA8IDM7IGkrKykge1xuICAgICAgICAgIGlmIChzMy5wYWRsb2Nrc1NuYXBwZWRbaV0pIGNvbnRpbnVlO1xuICAgICAgICAgIGNvbnN0IFtweCwgcHldID0gUEFETE9DS19QT1NbaV07XG4gICAgICAgICAgaWYgKE1hdGguaHlwb3QocG9pbnRlci5ueCAtIHB4LCBwb2ludGVyLm55IC0gcHkpIDwgMC4wNzUpIHtcbiAgICAgICAgICAgIHMzLnBhZGxvY2tzU25hcHBlZFtpXSA9IHRydWU7XG4gICAgICAgICAgICBzdGF0ZS5zY29yZSArPSA5MDtcbiAgICAgICAgICAgIGF1ZGlvLnBsYXkoJ3BhZGxvY2tTbmFwJywgMC45NSwgMC4wNCwgNjApO1xuICAgICAgICAgICAgYXRtby50cmlnZ2VyU2hha2UoNCk7XG4gICAgICAgICAgICBjb25zdCBzcCA9IG5vcm1Ub1NjcmVlbihyZWN0LCBweCwgcHkpO1xuICAgICAgICAgICAgYXRtby5zcGF3bkJ1cnN0KHNwLngsIHNwLnksIDIwLCAnI2Y1Y2M2YicsICdzcGFyaycsIDkwKTtcbiAgICAgICAgICAgIGNvbnN0IHNuYXBwZWQgPSBzMy5wYWRsb2Nrc1NuYXBwZWQuZmlsdGVyKEJvb2xlYW4pLmxlbmd0aDtcbiAgICAgICAgICAgIGlmIChzbmFwcGVkID09PSAzKSB7XG4gICAgICAgICAgICAgIHVpLnNob3dUb2FzdCgnQ2xpY2ssIGNsaWNrLCBjbGljayEgTm93IGluc2VydCBhbmQgdHVybiB0aGUgU2VycGVudGluZSBLZXkgaW4gdGhlIGxvd2VyIGFuY2hvciBsb2NrLicpO1xuICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgdWkuc2hvd1RvYXN0KGBQYWRsb2NrICR7c25hcHBlZH0gb2YgMyBzbmFwcGVkIHNodXQuYCk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBicmVhaztcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBQaGFzZSAzRDogVGhlIEZpbmFsIFR1cm4gXHUyMDE0IGluc2VydCBhbmQgdHVybiB0aGUgc2VycGVudGluZSBicmFzcyBrZXkgYXQgdGhlIGFuY2hvciBsb2NrXG4gICAgaWYgKCFzMy5iaW5kaW5nQ29tcGxldGUpIHtcbiAgICAgIGlmIChwb2ludGVyLmp1c3REb3duICYmIE1hdGguaHlwb3QocG9pbnRlci5ueCAtIExPQ0tfTlgsIHBvaW50ZXIubnkgLSBMT0NLX05ZKSA8IDAuMTEpIHtcbiAgICAgICAgY29uc3Qga3AgPSBub3JtVG9TY3JlZW4ocmVjdCwgTE9DS19OWCwgTE9DS19OWSk7XG4gICAgICAgIGlmICghczMua2V5SW5zZXJ0ZWQpIHtcbiAgICAgICAgICBzMy5rZXlJbnNlcnRlZCA9IHRydWU7XG4gICAgICAgICAgczMua2V5VHVyblByb2dyZXNzID0gTWF0aC5tYXgoczMua2V5VHVyblByb2dyZXNzLCAwLjE1KTtcbiAgICAgICAgICBhdWRpby5wbGF5KCdrZXlIdW0nLCAwLjg1KTtcbiAgICAgICAgICBhdG1vLnNwYXduQnVyc3Qoa3AueCwga3AueSwgMTIsICcjZjVjYzZiJywgJ3NwYXJrJywgNzUpO1xuICAgICAgICAgIHVpLnNob3dUb2FzdCgnU2VycGVudGluZSBLZXkgc2VhdGVkISBIb2xkIG9yIGNsaWNrIGFnYWluIHRvIHR1cm4gdGhlIGFuY2hvciBsb2NrLicpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIC8vIEVhY2ggY2xpY2sgYWxzbyByYXRjaGV0cyB0aGUga2V5IGZvcndhcmQgc28gcmVwZWF0ZWQgY2xpY2tzIHdvcmsgYXMgd2VsbCBhcyBob2xkaW5nXG4gICAgICAgICAgczMua2V5VHVyblByb2dyZXNzID0gTWF0aC5taW4oMSwgczMua2V5VHVyblByb2dyZXNzICsgMC4zNCk7XG4gICAgICAgICAgYXVkaW8ucGxheSgna2V5VHVybicsIDAuODIsIDAuMDQsIDEyMCk7XG4gICAgICAgICAgYXRtby5zcGF3bkJ1cnN0KGtwLngsIGtwLnksIDEwLCAnI2Y1Y2M2YicsICdzcGFyaycsIDcwKTtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLnR1cm5pbmdLZXkgPSB0cnVlO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMudHVybmluZ0tleSAmJiBwb2ludGVyLmRvd24pIHtcbiAgICAgICAgczMua2V5VHVyblByb2dyZXNzID0gTWF0aC5taW4oMSwgczMua2V5VHVyblByb2dyZXNzICsgZHQgKiAxLjI1ICsgTWF0aC5oeXBvdChwb2ludGVyLmR4LCBwb2ludGVyLmR5KSAqIDAuMDA0KTtcbiAgICAgICAgYXVkaW8ucGxheSgna2V5VHVybicsIDAuNzIsIDAuMDQsIDQyMCk7XG4gICAgICB9XG4gICAgICBpZiAoczMua2V5VHVyblByb2dyZXNzID49IDEpIHtcbiAgICAgICAgczMua2V5VHVyblByb2dyZXNzID0gMTtcbiAgICAgICAgczMuYmluZGluZ0NvbXBsZXRlID0gdHJ1ZTtcbiAgICAgICAgdGhpcy50dXJuaW5nS2V5ID0gZmFsc2U7XG4gICAgICAgIHN0YXRlLnNjb3JlICs9IDI1MDtcbiAgICAgICAgYXVkaW8ucGxheSgnd2FyZENoaW1lJywgMC45NSk7XG4gICAgICAgIGF0bW8udHJpZ2dlclNoYWtlKDEwKTtcbiAgICAgICAgY29uc3Qga3AgPSBub3JtVG9TY3JlZW4ocmVjdCwgTE9DS19OWCwgTE9DS19OWSk7XG4gICAgICAgIGF0bW8uc3Bhd25CdXJzdChrcC54LCBrcC55LCAzOCwgJyNmN2QyNzInLCAnc3BhcmsnLCAxNDApO1xuICAgICAgICBhdG1vLnNwYXduQnVyc3Qoa3AueCwga3AueSwgMjYsICcjYzA4NGZjJywgJ3NwYXJrJywgMTIwKTtcbiAgICAgICAgdWkuc2hvd1RvYXN0KCdBIGRlZXAgaXJvbiByZXNvbmFuY2UgZ3JvdW5kcyB0aGUgbWlycm9yISBSZXRyZWF0IHRvIHRoZSBoZWF2eSBhdHRpYyBkb29yLicpO1xuICAgICAgfVxuICAgICAgaWYgKHBvaW50ZXIuanVzdFVwKSB7XG4gICAgICAgIHRoaXMudHVybmluZ0tleSA9IGZhbHNlO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHJlbmRlcihcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICBzdGF0ZTogR2FtZVN0YXRlLFxuICAgIHJlY3Q6IFNjZW5lUmVjdCxcbiAgICBhc3NldHM6IEFzc2V0QmFuayxcbiAgICB0aW1lOiBudW1iZXJcbiAgKTogdm9pZCB7XG4gICAgY3R4LmRyYXdJbWFnZShhc3NldHMuYmdTY2VuZTMsIHJlY3QueCwgcmVjdC55LCByZWN0LncsIHJlY3QuaCk7XG4gICAgY29uc3QgczMgPSBzdGF0ZS5zY2VuZTM7XG5cbiAgICAvLyAxLiBSaXBwbGluZyBibGFjayBtZXJjdXJ5ICYgZmxlZXRpbmcgZ3JleSBDaXR5IG9mIFdoaXNwZXJpbmcgTWlzdCBiZWZvcmUgc2hyb3VkIGNvdmVycyBpdFxuICAgIGlmICghczMuc2hyb3VkQ29tcGxldGUpIHtcbiAgICAgIGNvbnN0IG1sID0gcmVjdC54ICsgMC40MjUgKiByZWN0Lnc7XG4gICAgICBjb25zdCBtdCA9IHJlY3QueSArIDAuMjEgKiByZWN0Lmg7XG4gICAgICBjb25zdCBtdyA9IDAuMTUgKiByZWN0Lnc7XG4gICAgICBjb25zdCBtaCA9IDAuNTYgKiByZWN0Lmg7XG5cbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgucm91bmRSZWN0KG1sLCBtdCwgbXcsIG1oLCBbbXcgKiAwLjUsIG13ICogMC41LCA2LCA2XSk7XG4gICAgICBjdHguY2xpcCgpO1xuXG4gICAgICAvLyBMaXF1aWQgYmxhY2stbWVyY3VyeSByaXBwbGVzXG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IDY7IGkrKykge1xuICAgICAgICBjb25zdCB5T2ZmID0gbXQgKyAoKHRpbWUgKiAyOCArIGkgKiBtaCAqIDAuMTgpICUgbWgpO1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSBgcmdiYSgxOTUsIDE3OCwgMjI2LCAkezAuMTggKyBNYXRoLnNpbih0aW1lICogMiArIGkpICogMC4wOH0pYDtcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDM7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4Lm1vdmVUbyhtbCwgeU9mZik7XG4gICAgICAgIGN0eC5iZXppZXJDdXJ2ZVRvKFxuICAgICAgICAgIG1sICsgbXcgKiAwLjMzLFxuICAgICAgICAgIHlPZmYgKyBNYXRoLnNpbih0aW1lICogMyArIGkpICogMTQsXG4gICAgICAgICAgbWwgKyBtdyAqIDAuNjYsXG4gICAgICAgICAgeU9mZiAtIE1hdGguY29zKHRpbWUgKiAyLjUgKyBpKSAqIDE0LFxuICAgICAgICAgIG1sICsgbXcsXG4gICAgICAgICAgeU9mZlxuICAgICAgICApO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICB9XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cblxuICAgIC8vIDIuIENyaW1zb24gVmVsdmV0IFNocm91ZCAoZm9sZGVkIGF0IGJvdHRvbS1sZWZ0LCBzd2VlcGluZyB1cCBhbmQgb3ZlciB0aGUgYXJjaClcbiAgICBjb25zdCBzaHJvdWRXID0gcmVjdC53ICogMC4yODtcbiAgICBjb25zdCBzaHJvdWRIID0gcmVjdC5oICogMC43NDtcbiAgICBjb25zdCBzdGFydFggPSByZWN0LnggKyAwLjIwICogcmVjdC53O1xuICAgIGNvbnN0IHN0YXJ0WSA9IHJlY3QueSArIDAuNzMgKiByZWN0Lmg7XG4gICAgY29uc3QgZW5kWCA9IHJlY3QueCArIDAuNTAgKiByZWN0Lnc7XG4gICAgY29uc3QgZW5kWSA9IHJlY3QueSArIDAuNDggKiByZWN0Lmg7XG5cbiAgICBjb25zdCBwID0gczMuc2hyb3VkUHJvZ3Jlc3M7XG4gICAgY29uc3QgY3VyWCA9IHN0YXJ0WCArIChlbmRYIC0gc3RhcnRYKSAqIHA7XG4gICAgY29uc3QgY3VyWSA9IHN0YXJ0WSArIChlbmRZIC0gc3RhcnRZKSAqIHAgLSBNYXRoLnNpbihwICogTWF0aC5QSSkgKiByZWN0LmggKiAwLjEyO1xuICAgIGNvbnN0IGN1clcgPSBzaHJvdWRXICogKDAuNTIgKyAwLjQ4ICogcCk7XG4gICAgY29uc3QgY3VySCA9IHNocm91ZEggKiAoMC4zNiArIDAuNjQgKiBwKTtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnNoYWRvd0NvbG9yID0gJ3JnYmEoMCwwLDAsMC44NSknO1xuICAgIGN0eC5zaGFkb3dCbHVyID0gMjI7XG4gICAgY3R4LmRyYXdJbWFnZShhc3NldHMuc3ByaXRlU2hyb3VkLCBjdXJYIC0gY3VyVyAqIDAuNSwgY3VyWSAtIGN1ckggKiAwLjUsIGN1clcsIGN1ckgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICBpZiAoIXMzLnNocm91ZENvbXBsZXRlKSB7XG4gICAgICAvLyBBbmltYXRlZCB1cHdhcmQgZHJhZyBhcnJvdyBndWlkZVxuICAgICAgY29uc3QgYXggPSByZWN0LnggKyAwLjI2ICogcmVjdC53O1xuICAgICAgY29uc3QgYXkgPSByZWN0LnkgKyAwLjYyICogcmVjdC5oO1xuICAgICAgY29uc3QgYnggPSByZWN0LnggKyAwLjQ2ICogcmVjdC53O1xuICAgICAgY29uc3QgYnkgPSByZWN0LnkgKyAwLjI1ICogcmVjdC5oO1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGByZ2JhKDIzNSwgMTkyLCAxMDgsICR7MC41NSArIE1hdGguc2luKHRpbWUgKiA0KSAqIDAuMjV9KWA7XG4gICAgICBjdHgubGluZVdpZHRoID0gMztcbiAgICAgIGN0eC5zZXRMaW5lRGFzaChbOCwgOF0pO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhheCwgYXkpO1xuICAgICAgY3R4LnF1YWRyYXRpY0N1cnZlVG8ocmVjdC54ICsgMC4yOCAqIHJlY3QudywgcmVjdC55ICsgMC4zMiAqIHJlY3QuaCwgYngsIGJ5KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgICB0aGlzLmRyYXdQcm9tcHRQaWxsKGN0eCwgc3RhcnRYLCBzdGFydFkgLSBjdXJIICogMC41MiwgJ0RSQUcgQ1JJTVNPTiBTSFJPVUQgT1ZFUiBNSVJST1IgXHUyMTkxJyk7XG4gICAgfVxuXG4gICAgLy8gMy4gSGVhdnkgUnVzdGVkIElyb24gQ2hhaW5zIGFjcm9zcyB0aGUgc2hyb3VkZWQgbWlycm9yXG4gICAgaWYgKHMzLnNocm91ZENvbXBsZXRlKSB7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IDM7IGkrKykge1xuICAgICAgICBjb25zdCBwYXRoID0gQ0hBSU5fUEFUSFNbaV07XG4gICAgICAgIGNvbnN0IHBMID0gbm9ybVRvU2NyZWVuKHJlY3QsIDAuMzcsIHBhdGgueUxlZnQpO1xuICAgICAgICBjb25zdCBwUiA9IG5vcm1Ub1NjcmVlbihyZWN0LCAwLjYzLCBwYXRoLnlSaWdodCk7XG5cbiAgICAgICAgaWYgKGkgPCBzMy5jaGFpbnNDb2lsZWQpIHtcbiAgICAgICAgICB0aGlzLmRyYXdJcm9uQ2hhaW4oY3R4LCBwTC54LCBwTC55LCBwUi54LCBwUi55LCAxKTtcbiAgICAgICAgfSBlbHNlIGlmIChpID09PSBzMy5jaGFpbnNDb2lsZWQpIHtcbiAgICAgICAgICAvLyBIaWdobGlnaHQgZ3VpZGUgZm9yIG5leHQgY2hhaW5cbiAgICAgICAgICBjdHguc2F2ZSgpO1xuICAgICAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGByZ2JhKDIyNCwgMTgyLCA5OCwgJHswLjUgKyBNYXRoLnNpbih0aW1lICogNCkgKiAwLjI1fSlgO1xuICAgICAgICAgIGN0eC5saW5lV2lkdGggPSA0O1xuICAgICAgICAgIGN0eC5zZXRMaW5lRGFzaChbOSwgOV0pO1xuICAgICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgICBjdHgubW92ZVRvKHBMLngsIHBMLnkpO1xuICAgICAgICAgIGN0eC5saW5lVG8ocFIueCwgcFIueSk7XG4gICAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAgICAgICBpZiAoczMuY2hhaW5EcmFnUHJvZ3Jlc3MgPiAwLjAyKSB7XG4gICAgICAgICAgICB0aGlzLmRyYXdJcm9uQ2hhaW4oY3R4LCBwTC54LCBwTC55LCBwUi54LCBwUi55LCBzMy5jaGFpbkRyYWdQcm9ncmVzcyk7XG4gICAgICAgICAgfVxuXG4gICAgICAgICAgdGhpcy5kcmF3UHJvbXB0UGlsbChjdHgsIChwTC54ICsgcFIueCkgKiAwLjUsIHBMLnkgLSAyNCwgYERSQUcgSVJPTiBDSEFJTiAke2kgKyAxfS8zIFx1MjE5MmApO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gNC4gVGhyZWUgQ29tYmluYXRpb24gUGFkbG9ja3NcbiAgICBpZiAoczMuY2hhaW5zQ29pbGVkID49IDMpIHtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMzsgaSsrKSB7XG4gICAgICAgIGNvbnN0IFtweCwgcHldID0gUEFETE9DS19QT1NbaV07XG4gICAgICAgIGNvbnN0IHBvcyA9IG5vcm1Ub1NjcmVlbihyZWN0LCBweCwgcHkpO1xuICAgICAgICBjb25zdCBzeiA9IHJlY3QuaCAqIDAuMDk1O1xuICAgICAgICBjb25zdCBsb2NrZWQgPSBzMy5wYWRsb2Nrc1NuYXBwZWRbaV07XG5cbiAgICAgICAgY3R4LnNhdmUoKTtcbiAgICAgICAgY3R4Lmdsb2JhbEFscGhhID0gbG9ja2VkID8gMSA6IDAuNzIgKyBNYXRoLnNpbih0aW1lICogNC41ICsgaSkgKiAwLjI7XG4gICAgICAgIGlmICghbG9ja2VkKSB7XG4gICAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyNmMmM5NmQnO1xuICAgICAgICAgIGN0eC5saW5lV2lkdGggPSAyLjQ7XG4gICAgICAgICAgY3R4LnNoYWRvd0NvbG9yID0gJyNmMmM5NmQnO1xuICAgICAgICAgIGN0eC5zaGFkb3dCbHVyID0gMTQ7XG4gICAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICAgIGN0eC5hcmMocG9zLngsIHBvcy55LCBzeiAqIDAuNTYsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICAgIH1cbiAgICAgICAgY3R4LmRyYXdJbWFnZShhc3NldHMuc3ByaXRlUGFkbG9jaywgcG9zLnggLSBzeiAqIDAuNSwgcG9zLnkgLSBzeiAqIDAuNSwgc3osIHN6KTtcbiAgICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyA1LiBMb3dlciBBbmNob3IgTG9jayBFc2N1dGNoZW9uICsgU2VycGVudGluZSBPcmljaGFsY3VtIEtleVxuICAgIGlmIChzMy5wYWRsb2Nrc1NuYXBwZWQuZXZlcnkoQm9vbGVhbikpIHtcbiAgICAgIGNvbnN0IGxwID0gbm9ybVRvU2NyZWVuKHJlY3QsIExPQ0tfTlgsIExPQ0tfTlkpO1xuICAgICAgY29uc3QgciA9IHJlY3QuaCAqIDAuMDU2O1xuICAgICAgY29uc3QgcHVsc2UgPSAxICsgTWF0aC5zaW4odGltZSAqIDQuMikgKiAwLjA2O1xuXG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgLy8gRm9yZ2VkIGlyb24gJiBicmFzcyBhbmNob3JpbmcgbG9jayBwbGF0ZVxuICAgICAgY29uc3QgcGxhdGVHcmFkID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KGxwLnggLSByICogMC4yNSwgbHAueSAtIHIgKiAwLjI1LCByICogMC4xLCBscC54LCBscC55LCByICogMC45Mik7XG4gICAgICBwbGF0ZUdyYWQuYWRkQ29sb3JTdG9wKDAsICcjNWE0NDI3Jyk7XG4gICAgICBwbGF0ZUdyYWQuYWRkQ29sb3JTdG9wKDAuNTUsICcjMmIyMDE2Jyk7XG4gICAgICBwbGF0ZUdyYWQuYWRkQ29sb3JTdG9wKDEsICcjMTIwZDBhJyk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gcGxhdGVHcmFkO1xuICAgICAgY3R4LnNoYWRvd0NvbG9yID0gJ3JnYmEoMCwgMCwgMCwgMC45KSc7XG4gICAgICBjdHguc2hhZG93Qmx1ciA9IDE2O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhscC54LCBscC55LCByICogMC44OCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGwoKTtcblxuICAgICAgLy8gSW5uZXIgYnJhc3MgYmV6ZWxcbiAgICAgIGN0eC5zaGFkb3dCbHVyID0gMDtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IHMzLmJpbmRpbmdDb21wbGV0ZSA/ICcjYzA4NGZjJyA6ICcjYjg4YjQzJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAyLjU7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKGxwLngsIGxwLnksIHIgKiAwLjcyLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIC8vIEdvdGhpYyBrZXlob2xlIHNsb3QgaW4gdGhlIGNlbnRlciBvZiB0aGUgYnJhc3MgcGxhdGVcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzA3MDUwNic7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyNDIsIDIwMSwgMTA5LCAwLjY1KSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMS41O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhscC54LCBscC55IC0gciAqIDAuMTQsIHIgKiAwLjE4LCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhscC54IC0gciAqIDAuMDgsIGxwLnkgLSByICogMC4wMik7XG4gICAgICBjdHgubGluZVRvKGxwLnggKyByICogMC4wOCwgbHAueSAtIHIgKiAwLjAyKTtcbiAgICAgIGN0eC5saW5lVG8obHAueCArIHIgKiAwLjE0LCBscC55ICsgciAqIDAuMzQpO1xuICAgICAgY3R4LmxpbmVUbyhscC54IC0gciAqIDAuMTQsIGxwLnkgKyByICogMC4zNCk7XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAvLyBQdWxzaW5nIG91dGVyIGhpZ2hsaWdodCByaW5nXG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBzMy5iaW5kaW5nQ29tcGxldGUgPyAnI2MwODRmYycgOiAnI2YyYzk2ZCc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMztcbiAgICAgIGN0eC5zaGFkb3dDb2xvciA9IHMzLmJpbmRpbmdDb21wbGV0ZSA/ICcjYTg1NWY3JyA6ICcjZjJjOTZkJztcbiAgICAgIGN0eC5zaGFkb3dCbHVyID0gMTg7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKGxwLngsIGxwLnksIHIgKiAoczMuYmluZGluZ0NvbXBsZXRlID8gMS4wMiA6IHB1bHNlKSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAvLyBUdXJuIHByb2dyZXNzIGFyYyB3aGlsZSB0dXJuaW5nIHRoZSBrZXlcbiAgICAgIGlmIChzMy5rZXlJbnNlcnRlZCAmJiAhczMuYmluZGluZ0NvbXBsZXRlICYmIHMzLmtleVR1cm5Qcm9ncmVzcyA+IDApIHtcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyNmZmUyOGEnO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gNTtcbiAgICAgICAgY3R4LmxpbmVDYXAgPSAncm91bmQnO1xuICAgICAgICBjdHguc2hhZG93Q29sb3IgPSAnI2Y3ZDI3Mic7XG4gICAgICAgIGN0eC5zaGFkb3dCbHVyID0gMTQ7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4LmFyYyhcbiAgICAgICAgICBscC54LFxuICAgICAgICAgIGxwLnksXG4gICAgICAgICAgciAqIDEuMTYsXG4gICAgICAgICAgLU1hdGguUEkgKiAwLjUsXG4gICAgICAgICAgLU1hdGguUEkgKiAwLjUgKyBzMy5rZXlUdXJuUHJvZ3Jlc3MgKiBNYXRoLlBJICogMlxuICAgICAgICApO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICB9XG5cbiAgICAgIC8vIENlbnRlcmVkIHJvdGF0aW5nIFNlcnBlbnRpbmUgS2V5IG9uY2UgaW5zZXJ0ZWRcbiAgICAgIGlmIChzMy5rZXlJbnNlcnRlZCB8fCBzMy5iaW5kaW5nQ29tcGxldGUpIHtcbiAgICAgICAgY29uc3Qga2ggPSByZWN0LmggKiAwLjE0O1xuICAgICAgICBjb25zdCBrdyA9IGtoICogMC41MjtcbiAgICAgICAgY3R4LnNhdmUoKTtcbiAgICAgICAgY3R4LnRyYW5zbGF0ZShscC54LCBscC55KTtcbiAgICAgICAgY3R4LnJvdGF0ZShzMy5rZXlUdXJuUHJvZ3Jlc3MgKiBNYXRoLlBJICogMC41KTtcbiAgICAgICAgY3R4LnNoYWRvd0NvbG9yID0gJ3JnYmEoMCwgMCwgMCwgMC44NSknO1xuICAgICAgICBjdHguc2hhZG93Qmx1ciA9IDEyO1xuICAgICAgICBjdHguZHJhd0ltYWdlKGFzc2V0cy5zcHJpdGVLZXksIC1rdyAqIDAuNSwgLWtoICogMC41LCBrdywga2gpO1xuICAgICAgICBjdHgucmVzdG9yZSgpO1xuICAgICAgfVxuICAgICAgY3R4LnJlc3RvcmUoKTtcblxuICAgICAgLy8gUGVyc2lzdGVudCBoaWdoLWNvbnRyYXN0IHByb21wdCBwaWxsIGFib3ZlIHRoZSBrZXlob2xlXG4gICAgICBjb25zdCBwcm9tcHRZID0gbHAueSAtIHIgKiAxLjM1IC0gMTY7XG4gICAgICBpZiAoczMuYmluZGluZ0NvbXBsZXRlKSB7XG4gICAgICAgIHRoaXMuZHJhd1Byb21wdFBpbGwoY3R4LCBscC54LCBwcm9tcHRZLCAnTUlSUk9SIEFOQ0hPUkVEIFx1MjcxMycsICcjZTlkNWZmJywgJ3JnYmEoMTkyLCAxMzIsIDI1MiwgMC44KScpO1xuICAgICAgfSBlbHNlIGlmIChzMy5rZXlJbnNlcnRlZCkge1xuICAgICAgICBjb25zdCBwY3QgPSBNYXRoLm1pbig5OSwgTWF0aC5yb3VuZChzMy5rZXlUdXJuUHJvZ3Jlc3MgKiAxMDApKTtcbiAgICAgICAgdGhpcy5kcmF3UHJvbXB0UGlsbChjdHgsIGxwLngsIHByb21wdFksIGBIT0xEIE9SIENMSUNLIFRPIFRVUk4gS0VZICgke3BjdH0lKWApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5kcmF3UHJvbXB0UGlsbChjdHgsIGxwLngsIHByb21wdFksICdDTElDSyBUTyBJTlNFUlQgJiBUVVJOIFNFUlBFTlRJTkUgS0VZJyk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3UHJvbXB0UGlsbChcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICB4OiBudW1iZXIsXG4gICAgeTogbnVtYmVyLFxuICAgIGxhYmVsOiBzdHJpbmcsXG4gICAgdGV4dENvbG9yID0gJyNmN2U1YmMnLFxuICAgIGJvcmRlckNvbG9yID0gJ3JnYmEoMjEyLCAxNjgsIDgzLCAwLjcyKSdcbiAgKTogdm9pZCB7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguZm9udCA9ICc3MDAgMTNweCBTcGVjdHJhbCwgR2VvcmdpYSwgc2VyaWYnO1xuICAgIGNvbnN0IHcgPSBjdHgubWVhc3VyZVRleHQobGFiZWwpLndpZHRoICsgMjI7XG4gICAgY29uc3QgaCA9IDI4O1xuICAgIGNvbnN0IHZpZXdXID0gY3R4LmNhbnZhcy5jbGllbnRXaWR0aCB8fCAxMjgwO1xuICAgIGNvbnN0IHZpZXdIID0gY3R4LmNhbnZhcy5jbGllbnRIZWlnaHQgfHwgNzIwO1xuICAgIGNvbnN0IGJ4ID0gTWF0aC5tYXgoMTIsIE1hdGgubWluKHZpZXdXIC0gdyAtIDEyLCB4IC0gdyAqIDAuNSkpO1xuICAgIGNvbnN0IGJ5ID0gTWF0aC5tYXgoNjQsIE1hdGgubWluKHZpZXdIIC0gaCAtIDc2LCB5IC0gaCAqIDAuNSkpO1xuXG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDEyLCAxMCwgMTAsIDAuOTApJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBib3JkZXJDb2xvcjtcbiAgICBjdHgubGluZVdpZHRoID0gMS4yO1xuICAgIGN0eC5zaGFkb3dDb2xvciA9ICdyZ2JhKDAsIDAsIDAsIDAuODUpJztcbiAgICBjdHguc2hhZG93Qmx1ciA9IDEwO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgucm91bmRSZWN0KGJ4LCBieSwgdywgaCwgMyk7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICBjdHguc2hhZG93Qmx1ciA9IDA7XG4gICAgY3R4LmZpbGxTdHlsZSA9IHRleHRDb2xvcjtcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgIGN0eC5maWxsVGV4dChsYWJlbCwgYnggKyB3ICogMC41LCBieSArIGggKiAwLjUgKyAxKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3SXJvbkNoYWluKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHgwOiBudW1iZXIsXG4gICAgeTA6IG51bWJlcixcbiAgICB4MTogbnVtYmVyLFxuICAgIHkxOiBudW1iZXIsXG4gICAgcHJvZ3Jlc3M6IG51bWJlclxuICApOiB2b2lkIHtcbiAgICBjb25zdCBsaW5rcyA9IDE1O1xuICAgIGNvbnN0IGNvdW50ID0gTWF0aC5tYXgoMSwgTWF0aC5mbG9vcihsaW5rcyAqIHByb2dyZXNzKSk7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc2hhZG93Q29sb3IgPSAncmdiYSgwLDAsMCwwLjg1KSc7XG4gICAgY3R4LnNoYWRvd0JsdXIgPSA4O1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY291bnQ7IGkrKykge1xuICAgICAgY29uc3QgdCA9IGkgLyAobGlua3MgLSAxKTtcbiAgICAgIGNvbnN0IHggPSB4MCArICh4MSAtIHgwKSAqIHQ7XG4gICAgICBjb25zdCBzYWcgPSBNYXRoLnNpbih0ICogTWF0aC5QSSkgKiAxNjtcbiAgICAgIGNvbnN0IHkgPSB5MCArICh5MSAtIHkwKSAqIHQgKyBzYWc7XG4gICAgICBjb25zdCBhbmdsZSA9IE1hdGguYXRhbjIoeTEgLSB5MCwgeDEgLSB4MCkgKyAoaSAlIDIgPT09IDAgPyAwLjE4IDogLTAuMTgpO1xuXG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LnRyYW5zbGF0ZSh4LCB5KTtcbiAgICAgIGN0eC5yb3RhdGUoYW5nbGUpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gaSAlIDIgPT09IDAgPyAnIzVjNGI0MScgOiAnIzdiNjU1Nyc7XG4gICAgICBjdHgubGluZVdpZHRoID0gNTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5lbGxpcHNlKDAsIDAsIDEyLCA2LCAwLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyMTgsIDE3OCwgMTMwLCAwLjM1KSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMS40O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmVsbGlwc2UoMCwgLTEsIDEwLCA0LCAwLCAwLCBNYXRoLlBJKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cbn1cbiIsICJpbXBvcnQgeyBub3JtVG9TY3JlZW4gfSBmcm9tICcuLi9hc3NldHMnO1xuaW1wb3J0IHR5cGUgeyBBc3NldEJhbmsgfSBmcm9tICcuLi9hc3NldHMnO1xuaW1wb3J0IHR5cGUgeyBBdG1vc3BoZXJlU3lzdGVtIH0gZnJvbSAnLi4vYXRtb3NwaGVyZSc7XG5pbXBvcnQgdHlwZSB7IEdhbWVBdWRpbyB9IGZyb20gJy4uL2F1ZGlvJztcbmltcG9ydCB0eXBlIHsgR2FtZVN0YXRlLCBQb2ludGVySW5mbywgU2NlbmVSZWN0IH0gZnJvbSAnLi4vdHlwZXMnO1xuaW1wb3J0IHR5cGUgeyBVSUNvbnRyb2xsZXIgfSBmcm9tICcuLi91aSc7XG5cbmNvbnN0IEJPTFRfWSA9IFswLjM2LCAwLjYyXTtcblxuZXhwb3J0IGNsYXNzIFNjZW5lNFNlYWwge1xuICBwcml2YXRlIGRyYWdnaW5nRG9vciA9IGZhbHNlO1xuICBwcml2YXRlIGRyYWdnaW5nQm9sdCA9IC0xO1xuXG4gIHVwZGF0ZShcbiAgICBkdDogbnVtYmVyLFxuICAgIHN0YXRlOiBHYW1lU3RhdGUsXG4gICAgcG9pbnRlcjogUG9pbnRlckluZm8sXG4gICAgcmVjdDogU2NlbmVSZWN0LFxuICAgIGF1ZGlvOiBHYW1lQXVkaW8sXG4gICAgdWk6IFVJQ29udHJvbGxlcixcbiAgICBhdG1vOiBBdG1vc3BoZXJlU3lzdGVtLFxuICAgIG9uRmluaXNoOiAoKSA9PiB2b2lkXG4gICk6IHZvaWQge1xuICAgIHZvaWQgZHQ7XG4gICAgY29uc3QgczQgPSBzdGF0ZS5zY2VuZTQ7XG4gICAgaWYgKHN0YXRlLm1vZGFsT3BlbikgcmV0dXJuO1xuXG4gICAgLy8gU3RlcCA0QTogU2xhbSB0aGUgaGVhdnkgaXJvbi1iYW5kZWQgdGltYmVyIGRvb3Igc2h1dFxuICAgIGlmICghczQuZG9vckNsb3NlZCkge1xuICAgICAgaWYgKHBvaW50ZXIuanVzdERvd24gJiYgcG9pbnRlci5ueCA+IDAuMzMgJiYgcG9pbnRlci5ueCA8IDAuNjggJiYgcG9pbnRlci5ueSA+IDAuMjIgJiYgcG9pbnRlci5ueSA8IDAuODApIHtcbiAgICAgICAgdGhpcy5kcmFnZ2luZ0Rvb3IgPSB0cnVlO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMuZHJhZ2dpbmdEb29yICYmIHBvaW50ZXIuZG93bikge1xuICAgICAgICBjb25zdCBwdXNoID0gTWF0aC5tYXgoMCwgcG9pbnRlci5keCAqIDAuMDA2NSk7XG4gICAgICAgIHM0LmRvb3JEcmFnUHJvZ3Jlc3MgPSBNYXRoLm1pbigxLCBzNC5kb29yRHJhZ1Byb2dyZXNzICsgcHVzaCk7XG4gICAgICAgIGlmIChzNC5kb29yRHJhZ1Byb2dyZXNzID49IDAuODgpIHtcbiAgICAgICAgICB0aGlzLnNsYW1Eb29yKHN0YXRlLCByZWN0LCBhdWRpbywgYXRtbywgdWkpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICBpZiAocG9pbnRlci5qdXN0VXAgJiYgdGhpcy5kcmFnZ2luZ0Rvb3IpIHtcbiAgICAgICAgLy8gQWxzbyBhbGxvdyBhIGNyaXNwIGNsaWNrIG9uIHRoZSBvcGVuIGRvb3IgdG8gc2xhbSBpdCBzaHV0XG4gICAgICAgIGlmIChzNC5kb29yRHJhZ1Byb2dyZXNzIDwgMC4xNSkge1xuICAgICAgICAgIHRoaXMuc2xhbURvb3Ioc3RhdGUsIHJlY3QsIGF1ZGlvLCBhdG1vLCB1aSk7XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5kcmFnZ2luZ0Rvb3IgPSBmYWxzZTtcbiAgICAgIH1cbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBTdGVwIDRCOiBTbGlkZSB0aGUgdHdvIGhlYXZ5IGlyb24gc3RyYXAtYm9sdHMgYWNyb3NzIHRoZSBkb29yXG4gICAgaWYgKCFzNC5ib2x0c1NsaWRbMF0gfHwgIXM0LmJvbHRzU2xpZFsxXSkge1xuICAgICAgaWYgKHBvaW50ZXIuanVzdERvd24pIHtcbiAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCAyOyBpKyspIHtcbiAgICAgICAgICBpZiAoczQuYm9sdHNTbGlkW2ldKSBjb250aW51ZTtcbiAgICAgICAgICBpZiAocG9pbnRlci5ueCA+IDAuNDggJiYgcG9pbnRlci5ueCA8IDAuNzAgJiYgTWF0aC5hYnMocG9pbnRlci5ueSAtIEJPTFRfWVtpXSkgPCAwLjA5NSkge1xuICAgICAgICAgICAgdGhpcy5kcmFnZ2luZ0JvbHQgPSBpO1xuICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9XG4gICAgICBpZiAodGhpcy5kcmFnZ2luZ0JvbHQgPj0gMCAmJiBwb2ludGVyLmRvd24pIHtcbiAgICAgICAgY29uc3QgaSA9IHRoaXMuZHJhZ2dpbmdCb2x0O1xuICAgICAgICBjb25zdCBzbGlkZSA9IE1hdGgubWF4KDAsIHBvaW50ZXIuZHggKiAwLjAwOSk7XG4gICAgICAgIHM0LmJvbHREcmFnUHJvZ3Jlc3NbaV0gPSBNYXRoLm1pbigxLCBzNC5ib2x0RHJhZ1Byb2dyZXNzW2ldICsgc2xpZGUpO1xuICAgICAgICBpZiAoc2xpZGUgPiAwLjAxKSBhdWRpby5wbGF5KCdib2x0U2xpZGUnLCAwLjU1LCAwLjA1LCAzMDApO1xuICAgICAgICBpZiAoczQuYm9sdERyYWdQcm9ncmVzc1tpXSA+PSAwLjg4KSB7XG4gICAgICAgICAgdGhpcy5sb2NrQm9sdChpLCBzdGF0ZSwgcmVjdCwgYXVkaW8sIGF0bW8sIHVpKTtcbiAgICAgICAgICB0aGlzLmRyYWdnaW5nQm9sdCA9IC0xO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICBpZiAocG9pbnRlci5qdXN0VXAgJiYgdGhpcy5kcmFnZ2luZ0JvbHQgPj0gMCkge1xuICAgICAgICBjb25zdCBpID0gdGhpcy5kcmFnZ2luZ0JvbHQ7XG4gICAgICAgIGlmIChzNC5ib2x0RHJhZ1Byb2dyZXNzW2ldIDwgMC4xNSkge1xuICAgICAgICAgIHRoaXMubG9ja0JvbHQoaSwgc3RhdGUsIHJlY3QsIGF1ZGlvLCBhdG1vLCB1aSk7XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5kcmFnZ2luZ0JvbHQgPSAtMTtcbiAgICAgIH1cbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBTdGVwIDRDOiBQdXQgam91cm5hbCAmIHNlcnBlbnRpbmUga2V5IGludG8gdGhlIGxlYXRoZXIgYnJpZWZjYXNlICYgc3BpbiB0aGUgMy1jb21iaW5hdGlvbiBsb2NrXG4gICAgaWYgKCFzNC5icmllZmNhc2VMb2NrZWQpIHtcbiAgICAgIGlmIChwb2ludGVyLmp1c3REb3duICYmIE1hdGguaHlwb3QocG9pbnRlci5ueCAtIDAuODEsIHBvaW50ZXIubnkgLSAwLjU4KSA8IDAuMTQpIHtcbiAgICAgICAgczQucmVjb3Jkc1BhY2tlZCA9IHRydWU7XG4gICAgICAgIGF1ZGlvLnBsYXkoJ3BpY2t1cCcsIDAuOCk7XG4gICAgICAgIHVpLm9wZW5CcmllZmNhc2VNb2RhbCgoKSA9PiB7XG4gICAgICAgICAgczQuYnJpZWZjYXNlTG9ja2VkID0gdHJ1ZTtcbiAgICAgICAgICBzdGF0ZS5zY29yZSArPSAyMDA7XG4gICAgICAgICAgY29uc3QgYnAgPSBub3JtVG9TY3JlZW4ocmVjdCwgMC44MSwgMC41OCk7XG4gICAgICAgICAgYXRtby5zcGF3bkJ1cnN0KGJwLngsIGJwLnksIDIwLCAnI2YyYzk2ZCcsICdzcGFyaycsIDg1KTtcbiAgICAgICAgICB1aS5zaG93VG9hc3QoJ1RoZSBqb3VybmFsIGFuZCBrZXkgYXJlIGxvY2tlZCBhd2F5LiBQaWNrIHVwIHlvdXIgYnJhc3MgbGFudGVybiB0byBkZXBhcnQuJyk7XG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIFN0ZXAgNEQ6IFBpY2sgdXAgdGhlIGJyYXNzIGxhbnRlcm4gYW5kIHR1cm4gdG8gdGhlIHN0YWlyY2FzZVxuICAgIGlmICghczQubGFudGVyblBpY2tlZFVwKSB7XG4gICAgICBpZiAocG9pbnRlci5qdXN0RG93biAmJiBNYXRoLmh5cG90KHBvaW50ZXIubnggLSAwLjI2NSwgcG9pbnRlci5ueSAtIDAuNzMpIDwgMC4xMykge1xuICAgICAgICBzNC5sYW50ZXJuUGlja2VkVXAgPSB0cnVlO1xuICAgICAgICBzdGF0ZS5zY29yZSArPSAyNTA7XG4gICAgICAgIGF1ZGlvLnBsYXkoJ3BpY2t1cCcsIDAuODgpO1xuICAgICAgICBhdWRpby5wbGF5KCd3YXRjaFRpY2snLCAwLjcpO1xuICAgICAgICB1aS5zaG93VG9hc3QoJ1lvdSBsaWZ0IHRoZSBicmFzcyBsYW50ZXJuIGFuZCBkZXNjZW5kIGludG8gdGhlIHdpbnRlciBmb2cuLi4nKTtcbiAgICAgICAgb25GaW5pc2goKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNsYW1Eb29yKFxuICAgIHN0YXRlOiBHYW1lU3RhdGUsXG4gICAgcmVjdDogU2NlbmVSZWN0LFxuICAgIGF1ZGlvOiBHYW1lQXVkaW8sXG4gICAgYXRtbzogQXRtb3NwaGVyZVN5c3RlbSxcbiAgICB1aTogVUlDb250cm9sbGVyXG4gICk6IHZvaWQge1xuICAgIHN0YXRlLnNjZW5lNC5kb29yQ2xvc2VkID0gdHJ1ZTtcbiAgICBzdGF0ZS5zY2VuZTQuZG9vckRyYWdQcm9ncmVzcyA9IDE7XG4gICAgc3RhdGUuc2NvcmUgKz0gMTIwO1xuICAgIGF1ZGlvLnBsYXkoJ2Rvb3JTbGFtJywgMC45OCk7XG4gICAgYXRtby50cmlnZ2VyU2hha2UoMTEpO1xuICAgIGNvbnN0IGRwID0gbm9ybVRvU2NyZWVuKHJlY3QsIDAuNTgsIDAuNTApO1xuICAgIGF0bW8uc3Bhd25CdXJzdChkcC54LCBkcC55LCAyNCwgJyNjYmQ1ZTEnLCAnc2FsdCcsIDExMCk7XG4gICAgdWkuc2hvd1RvYXN0KCdUaGUgaGVhdnkgaXJvbi1iYW5kZWQgdGltYmVyIGRvb3Igc2xhbXMgc2h1dCEgU2xpZGUgYm90aCBpcm9uIHN0cmFwLWJvbHRzIGludG8gcGxhY2UuJyk7XG4gIH1cblxuICBwcml2YXRlIGxvY2tCb2x0KFxuICAgIGlkeDogbnVtYmVyLFxuICAgIHN0YXRlOiBHYW1lU3RhdGUsXG4gICAgcmVjdDogU2NlbmVSZWN0LFxuICAgIGF1ZGlvOiBHYW1lQXVkaW8sXG4gICAgYXRtbzogQXRtb3NwaGVyZVN5c3RlbSxcbiAgICB1aTogVUlDb250cm9sbGVyXG4gICk6IHZvaWQge1xuICAgIHN0YXRlLnNjZW5lNC5ib2x0c1NsaWRbaWR4XSA9IHRydWU7XG4gICAgc3RhdGUuc2NlbmU0LmJvbHREcmFnUHJvZ3Jlc3NbaWR4XSA9IDE7XG4gICAgc3RhdGUuc2NvcmUgKz0gMTAwO1xuICAgIGF1ZGlvLnBsYXkoJ2JvbHRTbGlkZScsIDAuOTUpO1xuICAgIGF0bW8udHJpZ2dlclNoYWtlKDUpO1xuICAgIGNvbnN0IGJwID0gbm9ybVRvU2NyZWVuKHJlY3QsIDAuNjQsIEJPTFRfWVtpZHhdKTtcbiAgICBhdG1vLnNwYXduQnVyc3QoYnAueCwgYnAueSwgMTYsICcjZjBjNDY3JywgJ3NwYXJrJywgNzUpO1xuICAgIGlmIChzdGF0ZS5zY2VuZTQuYm9sdHNTbGlkWzBdICYmIHN0YXRlLnNjZW5lNC5ib2x0c1NsaWRbMV0pIHtcbiAgICAgIHVpLnNob3dUb2FzdCgnVGhlIGF0dGljIGlzIGJvbHRlZCBzaHV0LiBOb3cgc2VhbCB0aGUgam91cm5hbCBhbmQgc2VycGVudGluZSBrZXkgaW5zaWRlIHRoZSBsZWF0aGVyIGJyaWVmY2FzZS4nKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdWkuc2hvd1RvYXN0KCdJcm9uIHN0cmFwLWJvbHQgZHJpdmVuIGhvbWUuIFNsaWRlIHRoZSBzZWNvbmQgYm9sdC4nKTtcbiAgICB9XG4gIH1cblxuICByZW5kZXIoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgc3RhdGU6IEdhbWVTdGF0ZSxcbiAgICByZWN0OiBTY2VuZVJlY3QsXG4gICAgYXNzZXRzOiBBc3NldEJhbmssXG4gICAgdGltZTogbnVtYmVyXG4gICk6IHZvaWQge1xuICAgIGN0eC5kcmF3SW1hZ2UoYXNzZXRzLmJnU2NlbmU0LCByZWN0LngsIHJlY3QueSwgcmVjdC53LCByZWN0LmgpO1xuICAgIGNvbnN0IHM0ID0gc3RhdGUuc2NlbmU0O1xuXG4gICAgLy8gMS4gUmVuZGVyIGNsb3NlZCBoZWF2eSBpcm9uLWJhbmRlZCB0aW1iZXIgZG9vciBsZWFmIG92ZXIgZG9vcndheSBvbmNlIHNsYW1tZWQgKG9yIGR1cmluZyBkcmFnKVxuICAgIGlmIChzNC5kb29yQ2xvc2VkIHx8IHM0LmRvb3JEcmFnUHJvZ3Jlc3MgPiAwLjA0KSB7XG4gICAgICBjb25zdCBkb29yWCA9IHJlY3QueCArIDAuNTA1ICogcmVjdC53O1xuICAgICAgY29uc3QgZG9vclkgPSByZWN0LnkgKyAwLjIyOCAqIHJlY3QuaDtcbiAgICAgIGNvbnN0IGZ1bGxXID0gMC4xNjUgKiByZWN0Lnc7XG4gICAgICBjb25zdCBkb29ySCA9IDAuNTU1ICogcmVjdC5oO1xuICAgICAgY29uc3QgY3VyVyA9IGZ1bGxXICogKHM0LmRvb3JDbG9zZWQgPyAxIDogczQuZG9vckRyYWdQcm9ncmVzcyk7XG5cbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICAvLyBEYXJrIHdlYXRoZXJlZCB0aW1iZXIgcGxhbmtzXG4gICAgICBjb25zdCB3b29kR3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudChkb29yWCwgZG9vclksIGRvb3JYICsgY3VyVywgZG9vclkpO1xuICAgICAgd29vZEdyYWQuYWRkQ29sb3JTdG9wKDAsICcjMmEyMDE4Jyk7XG4gICAgICB3b29kR3JhZC5hZGRDb2xvclN0b3AoMC41LCAnIzNhMmMyMCcpO1xuICAgICAgd29vZEdyYWQuYWRkQ29sb3JTdG9wKDEsICcjMjMxYTEzJyk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gd29vZEdyYWQ7XG4gICAgICBjdHguZmlsbFJlY3QoZG9vclgsIGRvb3JZLCBjdXJXLCBkb29ySCk7XG5cbiAgICAgIC8vIFZlcnRpY2FsIHBsYW5rIHNlYW1zXG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxMCwgNywgNSwgMC43MiknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDI7XG4gICAgICBmb3IgKGxldCBpID0gMTsgaSA8IDQ7IGkrKykge1xuICAgICAgICBjb25zdCBweCA9IGRvb3JYICsgKGN1clcgKiBpKSAvIDQ7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4Lm1vdmVUbyhweCwgZG9vclkpO1xuICAgICAgICBjdHgubGluZVRvKHB4LCBkb29yWSArIGRvb3JIKTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgfVxuXG4gICAgICAvLyBUaHJlZSBmb3JnZWQgaXJvbiBjcm9zcy1iYW5kcyB3aXRoIHJpdmV0c1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjMjUyNjJhJztcbiAgICAgIGZvciAoY29uc3QgYmFuZFkgb2YgWzAuMTgsIDAuNTIsIDAuODRdKSB7XG4gICAgICAgIGNvbnN0IGJ5ID0gZG9vclkgKyBkb29ySCAqIGJhbmRZO1xuICAgICAgICBjdHguZmlsbFJlY3QoZG9vclgsIGJ5LCBjdXJXLCAxNCk7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzUwNGI0Nic7XG4gICAgICAgIGZvciAobGV0IHIgPSAwOyByIDwgNDsgcisrKSB7XG4gICAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICAgIGN0eC5hcmMoZG9vclggKyBjdXJXICogKDAuMTQgKyByICogMC4yNCksIGJ5ICsgNywgMi42LCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgICAgfVxuICAgICAgICBjdHguZmlsbFN0eWxlID0gJyMyNTI2MmEnO1xuICAgICAgfVxuXG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzE0MTAwZCc7XG4gICAgICBjdHgubGluZVdpZHRoID0gNDtcbiAgICAgIGN0eC5zdHJva2VSZWN0KGRvb3JYLCBkb29yWSwgY3VyVywgZG9vckgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9IGVsc2Uge1xuICAgICAgLy8gUHJvbXB0IG92ZXIgdGhlIG9wZW4gZG9vclxuICAgICAgY29uc3QgZHAgPSBub3JtVG9TY3JlZW4ocmVjdCwgMC40NCwgMC40OCk7XG4gICAgICB0aGlzLmRyYXdCZWFjb24oY3R4LCBkcC54LCBkcC55LCAnU0xBTSBET09SIFNIVVQgXHUyMTkyJywgdGltZSk7XG4gICAgfVxuXG4gICAgLy8gMi4gSGVhdnkgZm9yZ2VkIGlyb24gc3RyYXAtYm9sdHMgb24gdGhlIGNsb3NlZCBkb29yXG4gICAgaWYgKHM0LmRvb3JDbG9zZWQpIHtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMjsgaSsrKSB7XG4gICAgICAgIGNvbnN0IGxvY2tlZCA9IHM0LmJvbHRzU2xpZFtpXTtcbiAgICAgICAgY29uc3QgcHJvZyA9IGxvY2tlZCA/IDEgOiBzNC5ib2x0RHJhZ1Byb2dyZXNzW2ldO1xuICAgICAgICBjb25zdCBiYXNlID0gbm9ybVRvU2NyZWVuKHJlY3QsIDAuNTQsIEJPTFRfWVtpXSk7XG4gICAgICAgIGNvbnN0IHNsaWRlUHggPSBwcm9nICogcmVjdC53ICogMC4wOTtcblxuICAgICAgICBjdHguc2F2ZSgpO1xuICAgICAgICAvLyBCcmFja2V0IHRyYWNrXG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzE4MTgxYic7XG4gICAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGxvY2tlZCA/ICcjZDRhODUzJyA6ICcjNmM2NjVmJztcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDI7XG4gICAgICAgIGN0eC5maWxsUmVjdChiYXNlLnggLSAxMCwgYmFzZS55IC0gMTAsIHJlY3QudyAqIDAuMTQsIDIwKTtcbiAgICAgICAgY3R4LnN0cm9rZVJlY3QoYmFzZS54IC0gMTAsIGJhc2UueSAtIDEwLCByZWN0LncgKiAwLjE0LCAyMCk7XG5cbiAgICAgICAgLy8gU2xpZGluZyBpcm9uIGJhclxuICAgICAgICBjdHguZmlsbFN0eWxlID0gbG9ja2VkID8gJyM3YzZiNTMnIDogJyM1MzU3NjAnO1xuICAgICAgICBjdHguZmlsbFJlY3QoYmFzZS54IC0gNiArIHNsaWRlUHgsIGJhc2UueSAtIDYsIHJlY3QudyAqIDAuMDgsIDEyKTtcbiAgICAgICAgLy8gSGFuZGxlIGtub2JcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9IGxvY2tlZCA/ICcjZTViYTYyJyA6ICcjYzc5YTRiJztcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHguYXJjKGJhc2UueCArIDEwICsgc2xpZGVQeCwgYmFzZS55LCA5LCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgIGN0eC5maWxsKCk7XG4gICAgICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAgICAgaWYgKCFsb2NrZWQpIHtcbiAgICAgICAgICB0aGlzLmRyYXdCZWFjb24oY3R4LCBiYXNlLnggKyByZWN0LncgKiAwLjA1LCBiYXNlLnkgLSAyNCwgYFNMSURFIEJPTFQgJHtpICsgMX0gXHUyMTkyYCwgdGltZSk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyAzLiBCcmllZmNhc2UgYmVhY29uIGFmdGVyIGJvdGggYm9sdHMgYXJlIHNsaWRcbiAgICBpZiAoczQuYm9sdHNTbGlkWzBdICYmIHM0LmJvbHRzU2xpZFsxXSAmJiAhczQuYnJpZWZjYXNlTG9ja2VkKSB7XG4gICAgICBjb25zdCBicCA9IG5vcm1Ub1NjcmVlbihyZWN0LCAwLjgxLCAwLjU1KTtcbiAgICAgIHRoaXMuZHJhd0JlYWNvbihjdHgsIGJwLngsIGJwLnksICdQQUNLICYgTE9DSyBCUklFRkNBU0UnLCB0aW1lKTtcbiAgICB9XG5cbiAgICAvLyA0LiBMYW50ZXJuIGJlYWNvbiBhZnRlciBicmllZmNhc2UgaXMgbG9ja2VkXG4gICAgaWYgKHM0LmJyaWVmY2FzZUxvY2tlZCAmJiAhczQubGFudGVyblBpY2tlZFVwKSB7XG4gICAgICBjb25zdCBscCA9IG5vcm1Ub1NjcmVlbihyZWN0LCAwLjI2NSwgMC42Nyk7XG4gICAgICB0aGlzLmRyYXdCZWFjb24oY3R4LCBscC54LCBscC55LCAnVEFLRSBMQU5URVJOICYgREVQQVJUJywgdGltZSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3QmVhY29uKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCB4OiBudW1iZXIsIHk6IG51bWJlciwgbGFiZWw6IHN0cmluZywgdGltZTogbnVtYmVyKTogdm9pZCB7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjb25zdCByID0gMTMgKyBNYXRoLnNpbih0aW1lICogMy44KSAqIDIuNTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyMzIsIDE4OCwgMTAyLCAwLjkyKSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDIuMjtcbiAgICBjdHguc2hhZG93Q29sb3IgPSAnI2U1YjI1NCc7XG4gICAgY3R4LnNoYWRvd0JsdXIgPSAxMjtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyh4LCB5LCByLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgY3R4LmZvbnQgPSAnNzAwIDEzcHggU3BlY3RyYWwsIEdlb3JnaWEsIHNlcmlmJztcbiAgICBjb25zdCB3ID0gY3R4Lm1lYXN1cmVUZXh0KGxhYmVsKS53aWR0aCArIDIwO1xuICAgIGNvbnN0IGggPSAyNjtcbiAgICBjb25zdCB2aWV3VyA9IGN0eC5jYW52YXMuY2xpZW50V2lkdGggfHwgMTI4MDtcbiAgICBjb25zdCB2aWV3SCA9IGN0eC5jYW52YXMuY2xpZW50SGVpZ2h0IHx8IDcyMDtcbiAgICBjb25zdCBieCA9IE1hdGgubWF4KDEyLCBNYXRoLm1pbih2aWV3VyAtIHcgLSAxMiwgeCAtIHcgKiAwLjUpKTtcbiAgICBjb25zdCBieSA9IE1hdGgubWF4KDY0LCBNYXRoLm1pbih2aWV3SCAtIGggLSA3NiwgeSAtIHIgLSBoIC0gNikpO1xuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgxMiwgMTAsIDEwLCAwLjg4KSc7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjEyLCAxNjgsIDgzLCAwLjY1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5yb3VuZFJlY3QoYngsIGJ5LCB3LCBoLCAzKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIGN0eC5maWxsU3R5bGUgPSAnI2Y2ZTdjNSc7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICBjdHguZmlsbFRleHQobGFiZWwsIGJ4ICsgdyAqIDAuNSwgYnkgKyBoICogMC41ICsgMSk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHsgR2FtZUF1ZGlvIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQgdHlwZSB7IEdhbWVTdGF0ZSwgU2NlbmVJZCB9IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIE1vZGFsQ29uZmlnIHtcbiAgdGl0bGU6IHN0cmluZztcbiAgYm9keUh0bWw6IHN0cmluZztcbiAgcGFyY2htZW50PzogYm9vbGVhbjtcbiAgdmlzdWFsSHRtbD86IHN0cmluZztcbiAgYWN0aW9uczogeyBsYWJlbDogc3RyaW5nOyBwcmltYXJ5PzogYm9vbGVhbjsgb25DbGljazogKCkgPT4gdm9pZCB9W107XG4gIG9uQ2xvc2U/OiAoKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgY2xhc3MgVUlDb250cm9sbGVyIHtcbiAgcHJpdmF0ZSB0aXRsZU92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGl0bGUtb3ZlcmxheScpIGFzIEhUTUxEaXZFbGVtZW50O1xuICBwcml2YXRlIGVuZGluZ092ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZW5kaW5nLW92ZXJsYXknKSBhcyBIVE1MRGl2RWxlbWVudDtcbiAgcHJpdmF0ZSBodWQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkJykgYXMgSFRNTERpdkVsZW1lbnQ7XG4gIHByaXZhdGUgc2NlbmVUYWcgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXNjZW5lLXRhZycpIGFzIEhUTUxEaXZFbGVtZW50O1xuICBwcml2YXRlIG9iamVjdGl2ZVRleHQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLW9iamVjdGl2ZScpIGFzIEhUTUxEaXZFbGVtZW50O1xuICBwcml2YXRlIGxhbnRlcm5NZXRlciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsYW50ZXJuLW1ldGVyJykgYXMgSFRNTERpdkVsZW1lbnQ7XG4gIHByaXZhdGUgbGFudGVybkZpbGwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbGFudGVybi1maWxsJykgYXMgSFRNTERpdkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuSm91cm5hbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tam91cm5hbCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGJ0bk11dGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW11dGUnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSB0b2FzdEVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ25hcnJhdGl2ZS10b2FzdCcpIGFzIEhUTUxEaXZFbGVtZW50O1xuICBwcml2YXRlIHNhdGNoZWxCYXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2F0Y2hlbC1iYXInKSBhcyBIVE1MRGl2RWxlbWVudDtcbiAgcHJpdmF0ZSBjdGFSb3cgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2NlbmUtY3RhLXJvdycpIGFzIEhUTUxEaXZFbGVtZW50O1xuICBwcml2YXRlIG1vZGFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2luc3BlY3QtbW9kYWwnKSBhcyBIVE1MRGl2RWxlbWVudDtcbiAgcHJpdmF0ZSBtb2RhbEJveCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdtb2RhbC1ib3gnKSBhcyBIVE1MRGl2RWxlbWVudDtcbiAgcHJpdmF0ZSBtb2RhbFRpdGxlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21vZGFsLXRpdGxlJykgYXMgSFRNTEhlYWRpbmdFbGVtZW50O1xuICBwcml2YXRlIG1vZGFsVmlzdWFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21vZGFsLXZpc3VhbCcpIGFzIEhUTUxEaXZFbGVtZW50O1xuICBwcml2YXRlIG1vZGFsQm9keSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdtb2RhbC1ib2R5JykgYXMgSFRNTERpdkVsZW1lbnQ7XG4gIHByaXZhdGUgbW9kYWxBY3Rpb25zID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21vZGFsLWFjdGlvbnMnKSBhcyBIVE1MRGl2RWxlbWVudDtcbiAgcHJpdmF0ZSBlbmRpbmdOb3RlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2VuZGluZy1ub3RlJykgYXMgSFRNTERpdkVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSB0b2FzdFRpbWVyID0gMDtcbiAgcHJpdmF0ZSBtb2RhbENsb3NlQ2I6ICgoKSA9PiB2b2lkKSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHdhdGNoQW5pbVJhZiA9IDA7XG4gIHByaXZhdGUgbGFzdEN0YUtleSA9ICcnO1xuXG4gIGNvbnN0cnVjdG9yKFxuICAgIHByaXZhdGUgc3RhdGU6IEdhbWVTdGF0ZSxcbiAgICBwcml2YXRlIGF1ZGlvOiBHYW1lQXVkaW8sXG4gICAgcHJpdmF0ZSBvblN0YXJ0OiAoKSA9PiB2b2lkLFxuICAgIHByaXZhdGUgb25SZXBsYXk6ICgpID0+IHZvaWQsXG4gICAgcHJpdmF0ZSBvbk9wZW5Kb3VybmFsOiAoKSA9PiB2b2lkXG4gICkge1xuICAgIGNvbnN0IHN0YXJ0QnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zdGFydCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHN0YXJ0QnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGUpID0+IHtcbiAgICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgICB0aGlzLm9uU3RhcnQoKTtcbiAgICB9KTtcbiAgICB0aGlzLnRpdGxlT3ZlcmxheS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGlmICh0aGlzLnN0YXRlLnNjZW5lID09PSAndGl0bGUnKSB0aGlzLm9uU3RhcnQoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuYnRuTXV0ZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGNvbnN0IG11dGVkID0gdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgICB0aGlzLmJ0bk11dGUudGV4dENvbnRlbnQgPSBtdXRlZCA/ICdTb3VuZDogT2ZmJyA6ICdTb3VuZDogT24nO1xuICAgIH0pO1xuXG4gICAgdGhpcy5idG5Kb3VybmFsLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5vbk9wZW5Kb3VybmFsKCk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWN0YS1hbWF6b24nKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXkoJ3BhZ2UnLCAwLjY1KTtcbiAgICAgIHRoaXMuZW5kaW5nTm90ZS50ZXh0Q29udGVudCA9XG4gICAgICAgICdTZWFyY2ggXCJUaGUgRGFyayBNaXJyb3Igb2YgU2hhZGVzXCIgb24gQW1hem9uIC8gS2luZGxlIERpcmVjdCBQdWJsaXNoaW5nIHRvIGNvbnRpbnVlIEp1bGlhbiBCbGFja3dvb2RcdTIwMTlzIHN0b3J5Lic7XG4gICAgICB3aW5kb3cub3BlbignaHR0cHM6Ly93d3cuYW1hem9uLmNvbS9zP2s9VGhlK0RhcmsrTWlycm9yK29mK1NoYWRlcycsICdfYmxhbmsnLCAnbm9vcGVuZXIsbm9yZWZlcnJlcicpO1xuICAgIH0pO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1jdGEtc2l0ZScpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheSgncGFnZScsIDAuNjUpO1xuICAgICAgdGhpcy5lbmRpbmdOb3RlLnRleHRDb250ZW50ID1cbiAgICAgICAgJ1Zpc2l0IHBhdHJpY2tiYXJiZXJ3cml0aW5ncy5jb20gZm9yIGNoYXB0ZXJzLCBsb3JlIG5vdGVzLCBhbmQgdXBjb21pbmcgcmVsZWFzZXMuJztcbiAgICAgIHdpbmRvdy5vcGVuKCdodHRwczovL3BhdHJpY2tiYXJiZXJ3cml0aW5ncy5jb20nLCAnX2JsYW5rJywgJ25vb3BlbmVyLG5vcmVmZXJyZXInKTtcbiAgICB9KTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcmVwbGF5Jyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5lbmRpbmdOb3RlLnRleHRDb250ZW50ID0gJyc7XG4gICAgICB0aGlzLm9uUmVwbGF5KCk7XG4gICAgfSk7XG4gIH1cblxuICBzaG93VG9hc3QobWVzc2FnZTogc3RyaW5nLCBkdXJhdGlvbiA9IDQuNik6IHZvaWQge1xuICAgIHRoaXMudG9hc3RFbC50ZXh0Q29udGVudCA9IG1lc3NhZ2U7XG4gICAgdGhpcy50b2FzdEVsLmNsYXNzTGlzdC5hZGQoJ3Zpc2libGUnKTtcbiAgICB0aGlzLnRvYXN0VGltZXIgPSBkdXJhdGlvbjtcbiAgfVxuXG4gIHVwZGF0ZVRvYXN0KGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAodGhpcy50b2FzdFRpbWVyID4gMCkge1xuICAgICAgdGhpcy50b2FzdFRpbWVyIC09IGR0O1xuICAgICAgaWYgKHRoaXMudG9hc3RUaW1lciA8PSAwKSB7XG4gICAgICAgIHRoaXMudG9hc3RFbC5jbGFzc0xpc3QucmVtb3ZlKCd2aXNpYmxlJyk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgb3Blbk1vZGFsKGNmZzogTW9kYWxDb25maWcpOiB2b2lkIHtcbiAgICB0aGlzLmNsb3NlTW9kYWwoZmFsc2UpO1xuICAgIHRoaXMuc3RhdGUubW9kYWxPcGVuID0gdHJ1ZTtcbiAgICB0aGlzLm1vZGFsQm94LmNsYXNzTGlzdC50b2dnbGUoJ3BhcmNobWVudCcsIEJvb2xlYW4oY2ZnLnBhcmNobWVudCkpO1xuICAgIHRoaXMubW9kYWxUaXRsZS50ZXh0Q29udGVudCA9IGNmZy50aXRsZTtcbiAgICB0aGlzLm1vZGFsVmlzdWFsLmlubmVySFRNTCA9IGNmZy52aXN1YWxIdG1sID8/ICcnO1xuICAgIHRoaXMubW9kYWxCb2R5LmlubmVySFRNTCA9IGNmZy5ib2R5SHRtbDtcbiAgICB0aGlzLm1vZGFsQWN0aW9ucy5pbm5lckhUTUwgPSAnJztcbiAgICB0aGlzLm1vZGFsQ2xvc2VDYiA9IGNmZy5vbkNsb3NlID8/IG51bGw7XG5cbiAgICBmb3IgKGNvbnN0IGFjdCBvZiBjZmcuYWN0aW9ucykge1xuICAgICAgY29uc3QgYnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBidG4udHlwZSA9ICdidXR0b24nO1xuICAgICAgYnRuLmNsYXNzTmFtZSA9IGFjdC5wcmltYXJ5ID8gJ2dvdGhpYy1idG4nIDogJ2dvdGhpYy1idG4gc2Vjb25kYXJ5JztcbiAgICAgIGJ0bi50ZXh0Q29udGVudCA9IGFjdC5sYWJlbDtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IGFjdC5vbkNsaWNrKCkpO1xuICAgICAgdGhpcy5tb2RhbEFjdGlvbnMuYXBwZW5kQ2hpbGQoYnRuKTtcbiAgICB9XG5cbiAgICB0aGlzLm1vZGFsLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICB9XG5cbiAgY2xvc2VNb2RhbChydW5DYWxsYmFjayA9IHRydWUpOiB2b2lkIHtcbiAgICBpZiAodGhpcy53YXRjaEFuaW1SYWYpIHtcbiAgICAgIGNhbmNlbEFuaW1hdGlvbkZyYW1lKHRoaXMud2F0Y2hBbmltUmFmKTtcbiAgICAgIHRoaXMud2F0Y2hBbmltUmFmID0gMDtcbiAgICB9XG4gICAgdGhpcy5tb2RhbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLnN0YXRlLm1vZGFsT3BlbiA9IGZhbHNlO1xuICAgIGlmIChydW5DYWxsYmFjayAmJiB0aGlzLm1vZGFsQ2xvc2VDYikge1xuICAgICAgY29uc3QgY2IgPSB0aGlzLm1vZGFsQ2xvc2VDYjtcbiAgICAgIHRoaXMubW9kYWxDbG9zZUNiID0gbnVsbDtcbiAgICAgIGNiKCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMubW9kYWxDbG9zZUNiID0gbnVsbDtcbiAgICB9XG4gIH1cblxuICBvcGVuSm91cm5hbE1vZGFsKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8ucGxheSgncGFnZScsIDAuODUpO1xuICAgIHRoaXMuc3RhdGUuaW52ZW50b3J5LmpvdXJuYWxSZWFkID0gdHJ1ZTtcbiAgICB0aGlzLm9wZW5Nb2RhbCh7XG4gICAgICB0aXRsZTogJ1ZveWFnZXMgJiBFc290ZXJpY2EgKDE4ODhcdTIwMTMxODk0KScsXG4gICAgICBwYXJjaG1lbnQ6IHRydWUsXG4gICAgICBib2R5SHRtbDogYFxuICAgICAgICA8cCBzdHlsZT1cIm1hcmdpbi10b3A6MDsgZm9udC1zaXplOjAuOTJlbTsgb3BhY2l0eTowLjg7XCI+PHN0cm9uZz5DYXBlIERlc3BhaXIgXHUyMDE0IERlY2VtYmVyIDE4OTQ8L3N0cm9uZz48YnIvPlxuICAgICAgICBUcmFuc2NyaWJlZCBmcm9tIHRoZSAxNjEyIGxlZGdlciBvZiBMb3JkIEdlb3JnZSBCbGFja3dvb2Q6PC9wPlxuICAgICAgICA8ZGl2IGNsYXNzPVwibW9kYWwtcXVvdGVcIj5cbiAgICAgICAgICBcdTIwMUNDcmltc29uIFZlbHZldCB0byBibGluZCB0aGUgZXllLCBDb2xkIElyb24gY2hhaW5zIHRvIGJpbmQgdGhlIGZyYW1lLCBUaHJlZSBTZWFscyBvZiBTb2xvbW9uIHRvIGdyb3VuZCB0aGUgdGhyZXNob2xkLlx1MjAxRFxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPHAgc3R5bGU9XCJtYXJnaW4tYm90dG9tOjA7XCI+XG4gICAgICAgICAgPHN0cm9uZz5QZXJpbWV0ZXIgV2FyZHM6PC9zdHJvbmc+IFJpbmcgdGhlIG9ic2lkaWFuIGFyY2ggaW4gY29uc2VjcmF0ZWQgc2VhIHNhbHQsIHRoZW4gaW5zY3JpYmUgdGhlIHRocmVlIEVub2NoaWFuIGdseXBocyBcdTIwMTQgPHN0cm9uZz5HRUQ8L3N0cm9uZz4sIDxzdHJvbmc+UEFMPC9zdHJvbmc+LCBhbmQgPHN0cm9uZz5EUlVYPC9zdHJvbmc+IFx1MjAxNCBpbiBzaWx2ZXItbml0cmF0ZSBjaGFsay4gRmVlZCB0aGUgYnJhc3MgbGFudGVybiB3aXRoIGJheS1sYXVyZWwgb2lsIGxlc3QgdGhlIHN1Yi16ZXJvIGdsYXNzIHNudWZmIHRoZSBmbGFtZS5cbiAgICAgICAgPC9wPlxuICAgICAgYCxcbiAgICAgIGFjdGlvbnM6IFtcbiAgICAgICAge1xuICAgICAgICAgIGxhYmVsOiAnQ2xvc2UgSm91cm5hbCcsXG4gICAgICAgICAgcHJpbWFyeTogdHJ1ZSxcbiAgICAgICAgICBvbkNsaWNrOiAoKSA9PiB7XG4gICAgICAgICAgICB0aGlzLmF1ZGlvLnBsYXkoJ3BhZ2UnLCAwLjY1KTtcbiAgICAgICAgICAgIHRoaXMuY2xvc2VNb2RhbCgpO1xuICAgICAgICAgIH0sXG4gICAgICAgIH0sXG4gICAgICBdLFxuICAgIH0pO1xuICB9XG5cbiAgb3BlblBvY2tldFdhdGNoTW9kYWwoKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby5wbGF5KCd3YXRjaFRpY2snLCAwLjg1KTtcbiAgICB0aGlzLnN0YXRlLmludmVudG9yeS53YXRjaEluc3BlY3RlZCA9IHRydWU7XG4gICAgdGhpcy5vcGVuTW9kYWwoe1xuICAgICAgdGl0bGU6ICdDYXB0YWluXHUyMDE5cyBCcmFzcyBQb2NrZXQgV2F0Y2gnLFxuICAgICAgdmlzdWFsSHRtbDogYDxjYW52YXMgaWQ9XCJ3YXRjaC1jYW52YXNcIiB3aWR0aD1cIjE2MFwiIGhlaWdodD1cIjE2MFwiIHN0eWxlPVwid2lkdGg6MTQwcHg7aGVpZ2h0OjE0MHB4O1wiPjwvY2FudmFzPmAsXG4gICAgICBib2R5SHRtbDogYFxuICAgICAgICA8cCBzdHlsZT1cInRleHQtYWxpZ246Y2VudGVyOyBtYXJnaW46MDtcIj5cbiAgICAgICAgICBUaGUgYnJhc3MgY2FzaW5nIGlzIHJpbWVkIHdpdGggZnJvc3QuIEJlbmVhdGggdGhlIGNyYWNrZWQgY3J5c3RhbCwgdGhlIHNsZW5kZXIgc2Vjb25kIGhhbmQgPHN0cm9uZz5zdHV0dGVycyBjb3VudGVyLWNsb2Nrd2lzZTwvc3Ryb25nPlx1MjAxNGRyYWdnaW5nIHRpbWUgYmFja3dhcmQgdG93YXJkIHRoZSBnbGFzcy5cbiAgICAgICAgPC9wPlxuICAgICAgYCxcbiAgICAgIGFjdGlvbnM6IFtcbiAgICAgICAge1xuICAgICAgICAgIGxhYmVsOiAnUHV0IEF3YXknLFxuICAgICAgICAgIHByaW1hcnk6IHRydWUsXG4gICAgICAgICAgb25DbGljazogKCkgPT4gdGhpcy5jbG9zZU1vZGFsKCksXG4gICAgICAgIH0sXG4gICAgICBdLFxuICAgIH0pO1xuXG4gICAgY29uc3QgYyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd3YXRjaC1jYW52YXMnKSBhcyBIVE1MQ2FudmFzRWxlbWVudCB8IG51bGw7XG4gICAgaWYgKCFjKSByZXR1cm47XG4gICAgY29uc3QgZyA9IGMuZ2V0Q29udGV4dCgnMmQnKTtcbiAgICBpZiAoIWcpIHJldHVybjtcbiAgICBsZXQgYW5nbGUgPSAtTWF0aC5QSSAvIDI7XG4gICAgbGV0IGFjY3VtID0gMDtcbiAgICBsZXQgbGFzdFRzID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgY29uc3QgdGljayA9IChub3c6IG51bWJlcikgPT4ge1xuICAgICAgY29uc3QgZHQgPSBNYXRoLm1pbigwLjEsIChub3cgLSBsYXN0VHMpIC8gMTAwMCk7XG4gICAgICBsYXN0VHMgPSBub3c7XG4gICAgICBhY2N1bSArPSBkdDtcbiAgICAgIGlmIChhY2N1bSA+PSAwLjQyKSB7XG4gICAgICAgIGFjY3VtID0gMDtcbiAgICAgICAgYW5nbGUgLT0gKE1hdGguUEkgLyAzMCkgKiAoTWF0aC5yYW5kb20oKSA8IDAuMzUgPyAyIDogMSk7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheSgnd2F0Y2hUaWNrJywgMC40NSwgMC4wOCwgMzUwKTtcbiAgICAgIH1cbiAgICAgIGcuY2xlYXJSZWN0KDAsIDAsIDE2MCwgMTYwKTtcbiAgICAgIGcuc2F2ZSgpO1xuICAgICAgZy50cmFuc2xhdGUoODAsIDgwKTtcbiAgICAgIGcuZmlsbFN0eWxlID0gJyMyYjIwMTQnO1xuICAgICAgZy5iZWdpblBhdGgoKTtcbiAgICAgIGcuYXJjKDAsIDAsIDcyLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBnLmZpbGwoKTtcbiAgICAgIGcuc3Ryb2tlU3R5bGUgPSAnI2Q0YTg1Myc7XG4gICAgICBnLmxpbmVXaWR0aCA9IDY7XG4gICAgICBnLnN0cm9rZSgpO1xuXG4gICAgICBnLmZpbGxTdHlsZSA9ICcjZTdkY2MyJztcbiAgICAgIGcuYmVnaW5QYXRoKCk7XG4gICAgICBnLmFyYygwLCAwLCA2MiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgZy5maWxsKCk7XG5cbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMTI7IGkrKykge1xuICAgICAgICBjb25zdCBhID0gKGkgLyAxMikgKiBNYXRoLlBJICogMjtcbiAgICAgICAgZy5zdHJva2VTdHlsZSA9ICcjMjQxOTEwJztcbiAgICAgICAgZy5saW5lV2lkdGggPSBpICUgMyA9PT0gMCA/IDMgOiAxLjU7XG4gICAgICAgIGcuYmVnaW5QYXRoKCk7XG4gICAgICAgIGcubW92ZVRvKE1hdGguY29zKGEpICogNTAsIE1hdGguc2luKGEpICogNTApO1xuICAgICAgICBnLmxpbmVUbyhNYXRoLmNvcyhhKSAqIDU4LCBNYXRoLnNpbihhKSAqIDU4KTtcbiAgICAgICAgZy5zdHJva2UoKTtcbiAgICAgIH1cbiAgICAgIC8vIEhvdXIgJiBtaW51dGUgaGFuZHNcbiAgICAgIGcuc3Ryb2tlU3R5bGUgPSAnIzFlMTYxMCc7XG4gICAgICBnLmxpbmVXaWR0aCA9IDQ7XG4gICAgICBnLmJlZ2luUGF0aCgpO1xuICAgICAgZy5tb3ZlVG8oMCwgMCk7XG4gICAgICBnLmxpbmVUbyhNYXRoLmNvcygtMC42KSAqIDMyLCBNYXRoLnNpbigtMC42KSAqIDMyKTtcbiAgICAgIGcuc3Ryb2tlKCk7XG4gICAgICBnLmxpbmVXaWR0aCA9IDIuNTtcbiAgICAgIGcuYmVnaW5QYXRoKCk7XG4gICAgICBnLm1vdmVUbygwLCAwKTtcbiAgICAgIGcubGluZVRvKE1hdGguY29zKC0yLjEpICogNDQsIE1hdGguc2luKC0yLjEpICogNDQpO1xuICAgICAgZy5zdHJva2UoKTtcblxuICAgICAgLy8gU3R1dHRlcmluZyBiYWNrd2FyZCBzZWNvbmQgaGFuZFxuICAgICAgY29uc3Qgaml0dGVyID0gTWF0aC5zaW4obm93ICogMC4wMykgKiAwLjA1O1xuICAgICAgZy5zdHJva2VTdHlsZSA9ICcjOGIxZTI4JztcbiAgICAgIGcubGluZVdpZHRoID0gMS44O1xuICAgICAgZy5iZWdpblBhdGgoKTtcbiAgICAgIGcubW92ZVRvKDAsIDApO1xuICAgICAgZy5saW5lVG8oTWF0aC5jb3MoYW5nbGUgKyBqaXR0ZXIpICogNTIsIE1hdGguc2luKGFuZ2xlICsgaml0dGVyKSAqIDUyKTtcbiAgICAgIGcuc3Ryb2tlKCk7XG5cbiAgICAgIGcuZmlsbFN0eWxlID0gJyNiOThkM2MnO1xuICAgICAgZy5iZWdpblBhdGgoKTtcbiAgICAgIGcuYXJjKDAsIDAsIDUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGcuZmlsbCgpO1xuICAgICAgZy5yZXN0b3JlKCk7XG4gICAgICB0aGlzLndhdGNoQW5pbVJhZiA9IHJlcXVlc3RBbmltYXRpb25GcmFtZSh0aWNrKTtcbiAgICB9O1xuICAgIHRoaXMud2F0Y2hBbmltUmFmID0gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHRpY2spO1xuICB9XG5cbiAgb3BlbkNvbXBhc3NNb2RhbCgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnBsYXkoJ3BpY2t1cCcsIDAuNjUpO1xuICAgIHRoaXMuc3RhdGUuaW52ZW50b3J5LmNvbXBhc3NJbnNwZWN0ZWQgPSB0cnVlO1xuICAgIHRoaXMub3Blbk1vZGFsKHtcbiAgICAgIHRpdGxlOiAnTWFyaW5lclx1MjAxOXMgQnJhc3MgQ29tcGFzcycsXG4gICAgICB2aXN1YWxIdG1sOiBgPGNhbnZhcyBpZD1cImNvbXBhc3MtY2FudmFzXCIgd2lkdGg9XCIxNjBcIiBoZWlnaHQ9XCIxNjBcIiBzdHlsZT1cIndpZHRoOjE0MHB4O2hlaWdodDoxNDBweDtcIj48L2NhbnZhcz5gLFxuICAgICAgYm9keUh0bWw6IGBcbiAgICAgICAgPHAgc3R5bGU9XCJ0ZXh0LWFsaWduOmNlbnRlcjsgbWFyZ2luOjA7XCI+XG4gICAgICAgICAgTm9ydGggbWVhbnMgbm90aGluZyBpbiB0aGlzIGF0dGljLiBUaGUgbWFnbmV0aXplZCBuZWVkbGUgPHN0cm9uZz5zaGl2ZXJzIHZpb2xlbnRseSB0b3dhcmQgdGhlIG9ic2lkaWFuIG1pcnJvcjwvc3Ryb25nPiwgcHVsbGVkIGJ5IGFuIHVuc2VlbiBkaW1lbnNpb25hbCB0aWRlLlxuICAgICAgICA8L3A+XG4gICAgICBgLFxuICAgICAgYWN0aW9uczogW1xuICAgICAgICB7XG4gICAgICAgICAgbGFiZWw6ICdTZXQgRG93bicsXG4gICAgICAgICAgcHJpbWFyeTogdHJ1ZSxcbiAgICAgICAgICBvbkNsaWNrOiAoKSA9PiB0aGlzLmNsb3NlTW9kYWwoKSxcbiAgICAgICAgfSxcbiAgICAgIF0sXG4gICAgfSk7XG5cbiAgICBjb25zdCBjID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NvbXBhc3MtY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQgfCBudWxsO1xuICAgIGlmICghYykgcmV0dXJuO1xuICAgIGNvbnN0IGcgPSBjLmdldENvbnRleHQoJzJkJyk7XG4gICAgaWYgKCFnKSByZXR1cm47XG4gICAgY29uc3QgZHJhdyA9IChub3c6IG51bWJlcikgPT4ge1xuICAgICAgZy5jbGVhclJlY3QoMCwgMCwgMTYwLCAxNjApO1xuICAgICAgZy5zYXZlKCk7XG4gICAgICBnLnRyYW5zbGF0ZSg4MCwgODApO1xuICAgICAgZy5maWxsU3R5bGUgPSAnIzI1MWQxNCc7XG4gICAgICBnLmJlZ2luUGF0aCgpO1xuICAgICAgZy5hcmMoMCwgMCwgNzIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGcuZmlsbCgpO1xuICAgICAgZy5zdHJva2VTdHlsZSA9ICcjYzg5YjQ0JztcbiAgICAgIGcubGluZVdpZHRoID0gNjtcbiAgICAgIGcuc3Ryb2tlKCk7XG5cbiAgICAgIGcuZmlsbFN0eWxlID0gJyNkZmQyYjUnO1xuICAgICAgZy5iZWdpblBhdGgoKTtcbiAgICAgIGcuYXJjKDAsIDAsIDYyLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBnLmZpbGwoKTtcblxuICAgICAgZy5maWxsU3R5bGUgPSAnIzJhMWYxNSc7XG4gICAgICBnLmZvbnQgPSAnNzAwIDE0cHggU3BlY3RyYWwsIEdlb3JnaWEsIHNlcmlmJztcbiAgICAgIGcudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgICBnLnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgICAgZy5maWxsVGV4dCgnTicsIDAsIC00OCk7XG4gICAgICBnLmZpbGxUZXh0KCdTJywgMCwgNDgpO1xuICAgICAgZy5maWxsVGV4dCgnRScsIDQ4LCAwKTtcbiAgICAgIGcuZmlsbFRleHQoJ1cnLCAtNDgsIDApO1xuXG4gICAgICAvLyBOZWVkbGUgcG9pbnRpbmcgdXAtbGVmdCB0b3dhcmQgdGhlIG1pcnJvciwgc2hpdmVyaW5nIHZpb2xlbnRseVxuICAgICAgY29uc3Qgc2hpdmVyID1cbiAgICAgICAgLU1hdGguUEkgKiAwLjU2ICtcbiAgICAgICAgTWF0aC5zaW4obm93ICogMC4wNDIpICogMC4xMiArXG4gICAgICAgIE1hdGguc2luKG5vdyAqIDAuMDk3KSAqIDAuMDc7XG4gICAgICBnLnJvdGF0ZShzaGl2ZXIpO1xuICAgICAgZy5maWxsU3R5bGUgPSAnIzhiMWUyOCc7XG4gICAgICBnLmJlZ2luUGF0aCgpO1xuICAgICAgZy5tb3ZlVG8oMCwgLTQ2KTtcbiAgICAgIGcubGluZVRvKDcsIDApO1xuICAgICAgZy5saW5lVG8oLTcsIDApO1xuICAgICAgZy5jbG9zZVBhdGgoKTtcbiAgICAgIGcuZmlsbCgpO1xuICAgICAgZy5maWxsU3R5bGUgPSAnIzJiMmEyOSc7XG4gICAgICBnLmJlZ2luUGF0aCgpO1xuICAgICAgZy5tb3ZlVG8oMCwgNDIpO1xuICAgICAgZy5saW5lVG8oNywgMCk7XG4gICAgICBnLmxpbmVUbygtNywgMCk7XG4gICAgICBnLmNsb3NlUGF0aCgpO1xuICAgICAgZy5maWxsKCk7XG4gICAgICBnLmZpbGxTdHlsZSA9ICcjZDRhODUzJztcbiAgICAgIGcuYmVnaW5QYXRoKCk7XG4gICAgICBnLmFyYygwLCAwLCA1LCAwLCBNYXRoLlBJICogMik7XG4gICAgICBnLmZpbGwoKTtcbiAgICAgIGcucmVzdG9yZSgpO1xuICAgICAgdGhpcy53YXRjaEFuaW1SYWYgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoZHJhdyk7XG4gICAgfTtcbiAgICB0aGlzLndhdGNoQW5pbVJhZiA9IHJlcXVlc3RBbmltYXRpb25GcmFtZShkcmF3KTtcbiAgfVxuXG4gIG9wZW5LZXlJbnNwZWN0TW9kYWwob25UYWtlOiAoKSA9PiB2b2lkKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby5wbGF5KCdrZXlIdW0nLCAwLjg1KTtcbiAgICB0aGlzLm9wZW5Nb2RhbCh7XG4gICAgICB0aXRsZTogJ1NlcnBlbnRpbmUgT3JpY2hhbGN1bSBLZXknLFxuICAgICAgdmlzdWFsSHRtbDogYDxpbWcgc3JjPVwiYXNzZXRzL3Nwcml0ZXMvc2VycGVudGluZV9rZXkucG5nXCIgYWx0PVwiU2VycGVudGluZSBLZXlcIiBzdHlsZT1cImhlaWdodDoxNTBweDsgZmlsdGVyOmRyb3Atc2hhZG93KDAgMCAxNHB4IHJnYmEoMjEyLDE2OCw4MywwLjQ1KSk7XCIgLz5gLFxuICAgICAgYm9keUh0bWw6IGBcbiAgICAgICAgPHAgc3R5bGU9XCJ0ZXh0LWFsaWduOmNlbnRlcjsgbWFyZ2luOjA7XCI+XG4gICAgICAgICAgQ2FzdCBmcm9tIGFuY2llbnQgdGFybmlzaGVkIG9yaWNoYWxjdW0uIFRoZSBjb2lsZWQgdHdpbi1zZXJwZW50IGJvdyBpcyBpY2UtY29sZCwgeWV0IHRoZSA8c3Ryb25nPnByZS1TdW1lcmlhbiBnbHlwaHMgYWxvbmcgaXRzIHNoYWZ0IGh1bSBmYWludGx5PC9zdHJvbmc+IGFnYWluc3QgeW91ciBnbG92ZWQgcGFsbS5cbiAgICAgICAgPC9wPlxuICAgICAgYCxcbiAgICAgIGFjdGlvbnM6IFtcbiAgICAgICAge1xuICAgICAgICAgIGxhYmVsOiAnVGFrZSBTZXJwZW50aW5lIEtleScsXG4gICAgICAgICAgcHJpbWFyeTogdHJ1ZSxcbiAgICAgICAgICBvbkNsaWNrOiAoKSA9PiB7XG4gICAgICAgICAgICBvblRha2UoKTtcbiAgICAgICAgICAgIHRoaXMuY2xvc2VNb2RhbCgpO1xuICAgICAgICAgIH0sXG4gICAgICAgIH0sXG4gICAgICBdLFxuICAgIH0pO1xuICB9XG5cbiAgb3BlbkJyaWVmY2FzZU1vZGFsKG9uU2VhbGVkOiAoKSA9PiB2b2lkKTogdm9pZCB7XG4gICAgY29uc3QgZGlhbHMgPSB0aGlzLnN0YXRlLnNjZW5lNC5icmllZmNhc2VEaWFscztcbiAgICBsZXQgc3BpbnMgPSAwO1xuXG4gICAgY29uc3QgcmVuZGVyRGlhbHMgPSAoKSA9PiB7XG4gICAgICBjb25zdCBjb250YWluZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZGlhbC1jb250YWluZXInKTtcbiAgICAgIGlmICghY29udGFpbmVyKSByZXR1cm47XG4gICAgICBjb250YWluZXIuaW5uZXJIVE1MID0gJyc7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IDM7IGkrKykge1xuICAgICAgICBjb25zdCB1bml0ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICAgIHVuaXQuY2xhc3NOYW1lID0gJ2RpYWwtdW5pdCc7XG4gICAgICAgIGNvbnN0IHVwID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICAgIHVwLmNsYXNzTmFtZSA9ICdkaWFsLWJ0bic7XG4gICAgICAgIHVwLnRleHRDb250ZW50ID0gJ1x1MjVCMic7XG4gICAgICAgIHVwLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICAgIGRpYWxzW2ldID0gKGRpYWxzW2ldICsgMSkgJSAxMDtcbiAgICAgICAgICBzcGlucysrO1xuICAgICAgICAgIHRoaXMuYXVkaW8ucGxheSgnZGlhbENsaWNrJywgMC44LCAwLjA1LCA0MCk7XG4gICAgICAgICAgcmVuZGVyRGlhbHMoKTtcbiAgICAgICAgfSk7XG4gICAgICAgIGNvbnN0IHZhbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgICB2YWwuY2xhc3NOYW1lID0gJ2RpYWwtdmFsJztcbiAgICAgICAgdmFsLnRleHRDb250ZW50ID0gU3RyaW5nKGRpYWxzW2ldKTtcbiAgICAgICAgY29uc3QgZG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgICAgZG4uY2xhc3NOYW1lID0gJ2RpYWwtYnRuJztcbiAgICAgICAgZG4udGV4dENvbnRlbnQgPSAnXHUyNUJDJztcbiAgICAgICAgZG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgICAgZGlhbHNbaV0gPSAoZGlhbHNbaV0gKyA5KSAlIDEwO1xuICAgICAgICAgIHNwaW5zKys7XG4gICAgICAgICAgdGhpcy5hdWRpby5wbGF5KCdkaWFsQ2xpY2snLCAwLjgsIDAuMDUsIDQwKTtcbiAgICAgICAgICByZW5kZXJEaWFscygpO1xuICAgICAgICB9KTtcbiAgICAgICAgdW5pdC5hcHBlbmQodXAsIHZhbCwgZG4pO1xuICAgICAgICBjb250YWluZXIuYXBwZW5kQ2hpbGQodW5pdCk7XG4gICAgICB9XG4gICAgfTtcblxuICAgIHRoaXMub3Blbk1vZGFsKHtcbiAgICAgIHRpdGxlOiAnQnJhc3MtQ29ybmVyZWQgTGVhdGhlciBCcmllZmNhc2UnLFxuICAgICAgYm9keUh0bWw6IGBcbiAgICAgICAgPHAgc3R5bGU9XCJ0ZXh0LWFsaWduOmNlbnRlcjsgbWFyZ2luLXRvcDowO1wiPlxuICAgICAgICAgIFlvdSBsYXkgPGVtPlZveWFnZXMgJmFtcDsgRXNvdGVyaWNhPC9lbT4gYW5kIHRoZSBTZXJwZW50aW5lIE9yaWNoYWxjdW0gS2V5IGluc2lkZSB0aGUgdmVsdmV0IGxpbmluZyBhbmQgc25hcCB0aGUgbGlkIHNodXQuPGJyLz5cbiAgICAgICAgICA8c3Ryb25nPlNwaW4gdGhlIHRocmVlIGJyYXNzIGNvbWJpbmF0aW9uIGRpYWxzPC9zdHJvbmc+IHRvIHNjcmFtYmxlIGFuZCBsb2NrIHRoZSByZWNvcmRzIGZvcmV2ZXIuXG4gICAgICAgIDwvcD5cbiAgICAgICAgPGRpdiBjbGFzcz1cImRpYWwtcm93XCIgaWQ9XCJkaWFsLWNvbnRhaW5lclwiPjwvZGl2PlxuICAgICAgYCxcbiAgICAgIGFjdGlvbnM6IFtcbiAgICAgICAge1xuICAgICAgICAgIGxhYmVsOiAnTG9jayBCcmllZmNhc2UnLFxuICAgICAgICAgIHByaW1hcnk6IHRydWUsXG4gICAgICAgICAgb25DbGljazogKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHNwaW5zID09PSAwKSB7XG4gICAgICAgICAgICAgIC8vIEF1dG8tc2NyYW1ibGUgb25lIHR1cm4gaWYgcGxheWVyIGNsaWNrcyBpbW1lZGlhdGVseVxuICAgICAgICAgICAgICBkaWFsc1swXSA9IChkaWFsc1swXSArIDMpICUgMTA7XG4gICAgICAgICAgICAgIGRpYWxzWzFdID0gKGRpYWxzWzFdICsgNykgJSAxMDtcbiAgICAgICAgICAgICAgZGlhbHNbMl0gPSAoZGlhbHNbMl0gKyA1KSAlIDEwO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgdGhpcy5hdWRpby5wbGF5KCdwYWRsb2NrU25hcCcsIDAuOSk7XG4gICAgICAgICAgICBvblNlYWxlZCgpO1xuICAgICAgICAgICAgdGhpcy5jbG9zZU1vZGFsKCk7XG4gICAgICAgICAgfSxcbiAgICAgICAgfSxcbiAgICAgIF0sXG4gICAgfSk7XG4gICAgcmVuZGVyRGlhbHMoKTtcbiAgfVxuXG4gIHN5bmNIdWQoc2NlbmVBY3Rpb25zOiB7IGxhYmVsOiBzdHJpbmc7IHByaW1hcnk/OiBib29sZWFuOyBvbkNsaWNrOiAoKSA9PiB2b2lkIH1bXSk6IHZvaWQge1xuICAgIGNvbnN0IHMgPSB0aGlzLnN0YXRlO1xuICAgIHRoaXMudGl0bGVPdmVybGF5LmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIHMuc2NlbmUgIT09ICd0aXRsZScpO1xuICAgIHRoaXMuZW5kaW5nT3ZlcmxheS5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCBzLnNjZW5lICE9PSAnZW5kaW5nJyk7XG4gICAgdGhpcy5odWQuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgcy5zY2VuZSA9PT0gJ3RpdGxlJyB8fCBzLnNjZW5lID09PSAnZW5kaW5nJyk7XG5cbiAgICB0aGlzLmJ0bkpvdXJuYWwuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgIXMuaW52ZW50b3J5LmpvdXJuYWxSZWFkIHx8IHMuc2NlbmUgPT09ICdzY2VuZTQnKTtcblxuICAgIGNvbnN0IHNob3dXYXJtdGggPSBzLnNjZW5lID09PSAnc2NlbmUyJztcbiAgICB0aGlzLmxhbnRlcm5NZXRlci5jbGFzc0xpc3QudG9nZ2xlKCd2aXNpYmxlJywgc2hvd1dhcm10aCk7XG4gICAgaWYgKHNob3dXYXJtdGgpIHtcbiAgICAgIHRoaXMubGFudGVybkZpbGwuc3R5bGUud2lkdGggPSBgJHtNYXRoLm1heCgwLCBNYXRoLm1pbigxMDAsIHMuc2NlbmUyLmxhbnRlcm5XYXJtdGgpKX0lYDtcbiAgICB9XG5cbiAgICBjb25zdCB0aXRsZXM6IFJlY29yZDxTY2VuZUlkLCBzdHJpbmc+ID0ge1xuICAgICAgdGl0bGU6ICdQUk9MT0dVRScsXG4gICAgICBzY2VuZTE6ICdJIFx1MDBCNyBUSEUgQ0FQVEFJTlx1MjAxOVMgTE9HIChUSEUgREVTSyknLFxuICAgICAgc2NlbmUyOiAnSUkgXHUwMEI3IFRIRSBQRVJJTUVURVIgKFRIRSBGTE9PUiknLFxuICAgICAgc2NlbmUzOiAnSUlJIFx1MDBCNyBUSEUgQklORElORyAoVEhFIE1JUlJPUiknLFxuICAgICAgc2NlbmU0OiAnSVYgXHUwMEI3IFRIRSBTRUFMIChUSEUgRVhJVCknLFxuICAgICAgZW5kaW5nOiAnVEhFIExBU1QgRU5UUlknLFxuICAgIH07XG4gICAgdGhpcy5zY2VuZVRhZy50ZXh0Q29udGVudCA9IHRpdGxlc1tzLnNjZW5lXTtcblxuICAgIC8vIE9iamVjdGl2ZSB0ZXh0XG4gICAgaWYgKHMuc2NlbmUgPT09ICdzY2VuZTEnKSB7XG4gICAgICBjb25zdCBpbnYgPSBzLmludmVudG9yeTtcbiAgICAgIGlmICghaW52LmpvdXJuYWxSZWFkKSB7XG4gICAgICAgIHRoaXMub2JqZWN0aXZlVGV4dC50ZXh0Q29udGVudCA9ICdJbnNwZWN0IHRoZSBvcGVuIGpvdXJuYWwgdG8gcmVhZCB0aGUgMTYxMiBjb250YWlubWVudCBpbnN0cnVjdGlvbnMuJztcbiAgICAgIH0gZWxzZSBpZiAoIWludi5rZXkgfHwgIWludi5zYWx0IHx8ICFpbnYuY2hhbGsgfHwgIWludi5sYW50ZXJuKSB7XG4gICAgICAgIHRoaXMub2JqZWN0aXZlVGV4dC50ZXh0Q29udGVudCA9ICdHYXRoZXIgdGhlIFNlcnBlbnRpbmUgS2V5LCBTZWEgU2FsdCwgQ2hhbGsgUG91Y2gsIGFuZCBCcmFzcyBMYW50ZXJuLic7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLm9iamVjdGl2ZVRleHQudGV4dENvbnRlbnQgPSAnVG9vbHMgcmVhZHkuIEFwcHJvYWNoIHRoZSBvYnNpZGlhbiBtaXJyb3IgdG8gZHJhdyB0aGUgcGVyaW1ldGVyLic7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmIChzLnNjZW5lID09PSAnc2NlbmUyJykge1xuICAgICAgaWYgKCFzLnNjZW5lMi5zYWx0Q29tcGxldGUpIHtcbiAgICAgICAgdGhpcy5vYmplY3RpdmVUZXh0LnRleHRDb250ZW50ID0gJ0RyYWcgYXJvdW5kIHRoZSBmbG9vciByaW5nIHRvIHBvdXIgdGhlIGNvbnNlY3JhdGVkIHNlYSBzYWx0IGNpcmNsZS4gS2VlcCB0aGUgbGFudGVybiBmZWQuJztcbiAgICAgIH0gZWxzZSBpZiAocy5zY2VuZTIud2FyZHMuc29tZSgodykgPT4gIXcuY29tcGxldGUpKSB7XG4gICAgICAgIGNvbnN0IHJlbSA9IHMuc2NlbmUyLndhcmRzLmZpbHRlcigodykgPT4gIXcuY29tcGxldGUpLm1hcCgodykgPT4gdy5pZCkuam9pbignLCAnKTtcbiAgICAgICAgdGhpcy5vYmplY3RpdmVUZXh0LnRleHRDb250ZW50ID0gYFRyYWNlIHRoZSByZW1haW5pbmcgRW5vY2hpYW4gd2FyZHMgaW4gY2hhbGs6ICR7cmVtfS4gR3VhcmQgdGhlIGxhbnRlcm4gZmxhbWUhYDtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMub2JqZWN0aXZlVGV4dC50ZXh0Q29udGVudCA9ICdUaGUgcGVyaW1ldGVyIGhvbGRzLiBTdGVwIHVwIHRvIHRoZSBtaXJyb3IgdG8gYmxpbmQgYW5kIGJpbmQgaXQuJztcbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKHMuc2NlbmUgPT09ICdzY2VuZTMnKSB7XG4gICAgICBpZiAoIXMuc2NlbmUzLnNocm91ZENvbXBsZXRlKSB7XG4gICAgICAgIHRoaXMub2JqZWN0aXZlVGV4dC50ZXh0Q29udGVudCA9ICdEcmFnIHRoZSBjcmltc29uIHZlbHZldCBzaHJvdWQgdXAgYW5kIG92ZXIgdGhlIG9ic2lkaWFuIGFyY2ggdG8gYmxpbmQgdGhlIGdsYXNzLic7XG4gICAgICB9IGVsc2UgaWYgKHMuc2NlbmUzLmNoYWluc0NvaWxlZCA8IDMpIHtcbiAgICAgICAgdGhpcy5vYmplY3RpdmVUZXh0LnRleHRDb250ZW50ID0gYERyYWcgaGVhdnkgaXJvbiBjaGFpbnMgYWNyb3NzIHRoZSBzaHJvdWRlZCBmcmFtZSAoJHtzLnNjZW5lMy5jaGFpbnNDb2lsZWR9LzMpLmA7XG4gICAgICB9IGVsc2UgaWYgKHMuc2NlbmUzLnBhZGxvY2tzU25hcHBlZC5zb21lKChwKSA9PiAhcCkpIHtcbiAgICAgICAgY29uc3QgY291bnQgPSBzLnNjZW5lMy5wYWRsb2Nrc1NuYXBwZWQuZmlsdGVyKEJvb2xlYW4pLmxlbmd0aDtcbiAgICAgICAgdGhpcy5vYmplY3RpdmVUZXh0LnRleHRDb250ZW50ID0gYFNuYXAgdGhlIHRocmVlIGNvbWJpbmF0aW9uIHBhZGxvY2tzIHNodXQgKCR7Y291bnR9LzMpLmA7XG4gICAgICB9IGVsc2UgaWYgKCFzLnNjZW5lMy5iaW5kaW5nQ29tcGxldGUpIHtcbiAgICAgICAgdGhpcy5vYmplY3RpdmVUZXh0LnRleHRDb250ZW50ID0gJ0NsaWNrIG9yIGhvbGQgdGhlIGxvd2VyIGFuY2hvciBsb2NrIHRvIGluc2VydCBhbmQgdHVybiB0aGUgU2VycGVudGluZSBLZXkuJztcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMub2JqZWN0aXZlVGV4dC50ZXh0Q29udGVudCA9ICdUaGUgbWlycm9yIGlzIGJvdW5kLiBSZXRyZWF0IHRvIHRoZSBoZWF2eSBpcm9uLWJhbmRlZCBhdHRpYyBkb29yLic7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmIChzLnNjZW5lID09PSAnc2NlbmU0Jykge1xuICAgICAgaWYgKCFzLnNjZW5lNC5kb29yQ2xvc2VkKSB7XG4gICAgICAgIHRoaXMub2JqZWN0aXZlVGV4dC50ZXh0Q29udGVudCA9ICdEcmFnIG9yIGNsaWNrIHRoZSBoZWF2eSBpcm9uLWJhbmRlZCBhdHRpYyBkb29yIHRvIHNsYW0gaXQgc2h1dC4nO1xuICAgICAgfSBlbHNlIGlmICghcy5zY2VuZTQuYm9sdHNTbGlkWzBdIHx8ICFzLnNjZW5lNC5ib2x0c1NsaWRbMV0pIHtcbiAgICAgICAgdGhpcy5vYmplY3RpdmVUZXh0LnRleHRDb250ZW50ID0gJ1NsaWRlIGJvdGggaGVhdnkgaXJvbiBzdHJhcC1ib2x0cyBhY3Jvc3MgdGhlIGRvb3IgdG8gYmFyIHRoZSB0aHJlc2hvbGQuJztcbiAgICAgIH0gZWxzZSBpZiAoIXMuc2NlbmU0LmJyaWVmY2FzZUxvY2tlZCkge1xuICAgICAgICB0aGlzLm9iamVjdGl2ZVRleHQudGV4dENvbnRlbnQgPSAnUGxhY2UgdGhlIGpvdXJuYWwgJiBzZXJwZW50aW5lIGtleSBpbnRvIHRoZSBsZWF0aGVyIGJyaWVmY2FzZSBhbmQgc3BpbiB0aGUgbG9jay4nO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5vYmplY3RpdmVUZXh0LnRleHRDb250ZW50ID0gJ1BpY2sgdXAgeW91ciBicmFzcyBsYW50ZXJuIGFuZCBkZXNjZW5kIHRoZSBzdGFpcmNhc2UgaW50byB0aGUgZm9nLic7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gU2F0Y2hlbCBiYXIgKHNob3duIGluIFNjZW5lcyAxLTMpXG4gICAgaWYgKHMuc2NlbmUgPT09ICdzY2VuZTEnIHx8IHMuc2NlbmUgPT09ICdzY2VuZTInIHx8IHMuc2NlbmUgPT09ICdzY2VuZTMnKSB7XG4gICAgICBjb25zdCBpdGVtcyA9IFtcbiAgICAgICAgeyBsYWJlbDogJzE2MTIgTm90ZXMnLCBvd25lZDogcy5pbnZlbnRvcnkuam91cm5hbFJlYWQgfSxcbiAgICAgICAgeyBsYWJlbDogJ1NlcnBlbnRpbmUgS2V5Jywgb3duZWQ6IHMuaW52ZW50b3J5LmtleSB9LFxuICAgICAgICB7IGxhYmVsOiAnU2VhIFNhbHQnLCBvd25lZDogcy5pbnZlbnRvcnkuc2FsdCB9LFxuICAgICAgICB7IGxhYmVsOiAnU2lsdmVyIENoYWxrJywgb3duZWQ6IHMuaW52ZW50b3J5LmNoYWxrIH0sXG4gICAgICAgIHsgbGFiZWw6ICdCcmFzcyBMYW50ZXJuJywgb3duZWQ6IHMuaW52ZW50b3J5LmxhbnRlcm4gfSxcbiAgICAgIF07XG4gICAgICB0aGlzLnNhdGNoZWxCYXIuaW5uZXJIVE1MID0gaXRlbXNcbiAgICAgICAgLm1hcChcbiAgICAgICAgICAoaXQpID0+XG4gICAgICAgICAgICBgPHNwYW4gY2xhc3M9XCJzYXRjaGVsLXBpbGwgJHtpdC5vd25lZCA/ICdvd25lZCcgOiAnJ31cIj48c3BhbiBjbGFzcz1cInNhdGNoZWwtZG90XCI+PC9zcGFuPiR7aXQubGFiZWx9PC9zcGFuPmBcbiAgICAgICAgKVxuICAgICAgICAuam9pbignJyk7XG4gICAgICB0aGlzLnNhdGNoZWxCYXIuc3R5bGUuZGlzcGxheSA9ICdmbGV4JztcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5zYXRjaGVsQmFyLnN0eWxlLmRpc3BsYXkgPSAnbm9uZSc7XG4gICAgfVxuXG4gICAgLy8gQ29udGV4dHVhbCBDVEEgYnV0dG9ucyAob25seSByZWJ1aWxkIHdoZW4ga2V5IGNoYW5nZXMpXG4gICAgY29uc3QgY3RhS2V5ID0gc2NlbmVBY3Rpb25zLm1hcCgoYSkgPT4gYS5sYWJlbCkuam9pbignfCcpO1xuICAgIGlmIChjdGFLZXkgIT09IHRoaXMubGFzdEN0YUtleSkge1xuICAgICAgdGhpcy5sYXN0Q3RhS2V5ID0gY3RhS2V5O1xuICAgICAgdGhpcy5jdGFSb3cuaW5uZXJIVE1MID0gJyc7XG4gICAgICBmb3IgKGNvbnN0IGFjdCBvZiBzY2VuZUFjdGlvbnMpIHtcbiAgICAgICAgY29uc3QgYiA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgICAgICBiLnR5cGUgPSAnYnV0dG9uJztcbiAgICAgICAgYi5jbGFzc05hbWUgPSBhY3QucHJpbWFyeSA/ICdnb3RoaWMtYnRuJyA6ICdnb3RoaWMtYnRuIHNlY29uZGFyeSc7XG4gICAgICAgIGIudGV4dENvbnRlbnQgPSBhY3QubGFiZWw7XG4gICAgICAgIGIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZSkgPT4ge1xuICAgICAgICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgICAgICAgYWN0Lm9uQ2xpY2soKTtcbiAgICAgICAgfSk7XG4gICAgICAgIHRoaXMuY3RhUm93LmFwcGVuZENoaWxkKGIpO1xuICAgICAgfVxuICAgIH1cbiAgfVxufVxuIiwgImltcG9ydCB7IGNvbXB1dGVTY2VuZVJlY3QsIGxvYWRBc3NldHMsIG5vcm1Ub1NjcmVlbiwgc2NyZWVuVG9Ob3JtLCB0eXBlIEFzc2V0QmFuayB9IGZyb20gJy4vYXNzZXRzJztcbmltcG9ydCB7IEF0bW9zcGhlcmVTeXN0ZW0gfSBmcm9tICcuL2F0bW9zcGhlcmUnO1xuaW1wb3J0IHsgR2FtZUF1ZGlvIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQgeyBTY2VuZTFEZXNrIH0gZnJvbSAnLi9zY2VuZXMvc2NlbmUxRGVzayc7XG5pbXBvcnQgeyBTY2VuZTJQZXJpbWV0ZXIgfSBmcm9tICcuL3NjZW5lcy9zY2VuZTJQZXJpbWV0ZXInO1xuaW1wb3J0IHsgU2NlbmUzQmluZGluZyB9IGZyb20gJy4vc2NlbmVzL3NjZW5lM0JpbmRpbmcnO1xuaW1wb3J0IHsgU2NlbmU0U2VhbCB9IGZyb20gJy4vc2NlbmVzL3NjZW5lNFNlYWwnO1xuaW1wb3J0IHR5cGUgeyBHYW1lU3RhdGUsIFBvaW50ZXJJbmZvLCBTY2VuZUlkLCBTY2VuZVJlY3QgfSBmcm9tICcuL3R5cGVzJztcbmltcG9ydCB7IFVJQ29udHJvbGxlciB9IGZyb20gJy4vdWknO1xuXG5mdW5jdGlvbiBjcmVhdGVJbml0aWFsU3RhdGUoKTogR2FtZVN0YXRlIHtcbiAgcmV0dXJuIHtcbiAgICBzY3JlZW46ICd0aXRsZScsXG4gICAgc2NlbmU6ICd0aXRsZScsXG4gICAgc2NvcmU6IDAsXG4gICAgbGl2ZXM6IDEsXG4gICAgcGxheWVyOiB7IHg6IDAuNSwgeTogMC41LCB3YXJtdGg6IDEwMCB9LFxuICAgIGVsYXBzZWQ6IDAsXG4gICAgcGF1c2VkOiBmYWxzZSxcbiAgICBtb2RhbE9wZW46IGZhbHNlLFxuICAgIGludmVudG9yeToge1xuICAgICAgam91cm5hbFJlYWQ6IGZhbHNlLFxuICAgICAga2V5OiBmYWxzZSxcbiAgICAgIHNhbHQ6IGZhbHNlLFxuICAgICAgY2hhbGs6IGZhbHNlLFxuICAgICAgbGFudGVybjogZmFsc2UsXG4gICAgICB3YXRjaEluc3BlY3RlZDogZmFsc2UsXG4gICAgICBjb21wYXNzSW5zcGVjdGVkOiBmYWxzZSxcbiAgICB9LFxuICAgIHNjZW5lMjoge1xuICAgICAgc2FsdE5vZGVzOiBuZXcgQXJyYXkoMzIpLmZpbGwoZmFsc2UpLFxuICAgICAgc2FsdENvbXBsZXRlOiBmYWxzZSxcbiAgICAgIHdhcmRzOiBbXG4gICAgICAgIHsgaWQ6ICdHRUQnLCBsYWJlbDogJ0dFRCcsIHByb2dyZXNzOiAwLCBjb21wbGV0ZTogZmFsc2UsIHNwYXJrVGltZXI6IDAgfSxcbiAgICAgICAgeyBpZDogJ1BBTCcsIGxhYmVsOiAnUEFMJywgcHJvZ3Jlc3M6IDAsIGNvbXBsZXRlOiBmYWxzZSwgc3BhcmtUaW1lcjogMCB9LFxuICAgICAgICB7IGlkOiAnRFJVWCcsIGxhYmVsOiAnRFJVWCcsIHByb2dyZXNzOiAwLCBjb21wbGV0ZTogZmFsc2UsIHNwYXJrVGltZXI6IDAgfSxcbiAgICAgIF0sXG4gICAgICBsYW50ZXJuV2FybXRoOiAxMDAsXG4gICAgICBvaWxQb3VyczogMCxcbiAgICAgIGJlbGxvd3NQdW1wczogMCxcbiAgICB9LFxuICAgIHNjZW5lMzoge1xuICAgICAgc2hyb3VkUHJvZ3Jlc3M6IDAsXG4gICAgICBzaHJvdWRDb21wbGV0ZTogZmFsc2UsXG4gICAgICBjaGFpbnNDb2lsZWQ6IDAsXG4gICAgICBjaGFpbkRyYWdQcm9ncmVzczogMCxcbiAgICAgIHBhZGxvY2tzU25hcHBlZDogW2ZhbHNlLCBmYWxzZSwgZmFsc2VdLFxuICAgICAga2V5SW5zZXJ0ZWQ6IGZhbHNlLFxuICAgICAga2V5VHVyblByb2dyZXNzOiAwLFxuICAgICAgYmluZGluZ0NvbXBsZXRlOiBmYWxzZSxcbiAgICAgIHdoaXNwZXJUaW1lcjogMi41LFxuICAgIH0sXG4gICAgc2NlbmU0OiB7XG4gICAgICBkb29yQ2xvc2VkOiBmYWxzZSxcbiAgICAgIGRvb3JEcmFnUHJvZ3Jlc3M6IDAsXG4gICAgICBib2x0c1NsaWQ6IFtmYWxzZSwgZmFsc2VdLFxuICAgICAgYm9sdERyYWdQcm9ncmVzczogWzAsIDBdLFxuICAgICAgcmVjb3Jkc1BhY2tlZDogZmFsc2UsXG4gICAgICBicmllZmNhc2VMb2NrZWQ6IGZhbHNlLFxuICAgICAgYnJpZWZjYXNlRGlhbHM6IFsxLCA4LCA5XSxcbiAgICAgIGxhbnRlcm5QaWNrZWRVcDogZmFsc2UsXG4gICAgfSxcbiAgfTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gYm9vdCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3QgY2FudmFzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dhbWUtY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQ7XG4gIGNvbnN0IGN0eCA9IGNhbnZhcy5nZXRDb250ZXh0KCcyZCcpO1xuICBpZiAoIWN0eCkgdGhyb3cgbmV3IEVycm9yKCcyRCBjYW52YXMgY29udGV4dCB1bmF2YWlsYWJsZScpO1xuXG4gIGNvbnN0IHN0YXRlID0gY3JlYXRlSW5pdGlhbFN0YXRlKCk7XG4gIGNvbnN0IGF1ZGlvID0gbmV3IEdhbWVBdWRpbygpO1xuICBjb25zdCBhdG1vID0gbmV3IEF0bW9zcGhlcmVTeXN0ZW0oKTtcblxuICBjb25zdCBzY2VuZTEgPSBuZXcgU2NlbmUxRGVzaygpO1xuICBjb25zdCBzY2VuZTIgPSBuZXcgU2NlbmUyUGVyaW1ldGVyKCk7XG4gIGNvbnN0IHNjZW5lMyA9IG5ldyBTY2VuZTNCaW5kaW5nKCk7XG4gIGNvbnN0IHNjZW5lNCA9IG5ldyBTY2VuZTRTZWFsKCk7XG5cbiAgbGV0IGFzc2V0czogQXNzZXRCYW5rIHwgbnVsbCA9IG51bGw7XG4gIGxldCB2aWV3VyA9IHdpbmRvdy5pbm5lcldpZHRoO1xuICBsZXQgdmlld0ggPSB3aW5kb3cuaW5uZXJIZWlnaHQ7XG4gIGxldCBzY2VuZVJlY3Q6IFNjZW5lUmVjdCA9IHsgeDogMCwgeTogMCwgdzogdmlld1csIGg6IHZpZXdIIH07XG4gIGxldCBmYWRlQWxwaGEgPSAwO1xuICBsZXQgZW5kaW5nVGlja1RpbWVyID0gMS4xO1xuXG4gIGNvbnN0IHBvaW50ZXI6IFBvaW50ZXJJbmZvID0ge1xuICAgIHg6IHZpZXdXICogMC41LFxuICAgIHk6IHZpZXdIICogMC41LFxuICAgIG54OiAwLjUsXG4gICAgbnk6IDAuNSxcbiAgICBkb3duOiBmYWxzZSxcbiAgICBqdXN0RG93bjogZmFsc2UsXG4gICAganVzdFVwOiBmYWxzZSxcbiAgICBkeDogMCxcbiAgICBkeTogMCxcbiAgfTtcblxuICBjb25zdCB0cmFuc2l0aW9uVG8gPSAobmV4dDogU2NlbmVJZCk6IHZvaWQgPT4ge1xuICAgIHN0YXRlLnNjZW5lID0gbmV4dDtcbiAgICBmYWRlQWxwaGEgPSAxO1xuICAgIGlmIChuZXh0ID09PSAndGl0bGUnKSB7XG4gICAgICBzdGF0ZS5zY3JlZW4gPSAndGl0bGUnO1xuICAgIH0gZWxzZSBpZiAobmV4dCA9PT0gJ2VuZGluZycpIHtcbiAgICAgIHN0YXRlLnNjcmVlbiA9ICdnYW1lb3Zlcic7XG4gICAgfSBlbHNlIHtcbiAgICAgIHN0YXRlLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICB9XG4gICAgaWYgKG5leHQgPT09ICdzY2VuZTEnKSB7XG4gICAgICB1aS5zaG93VG9hc3QoJ0RlY2VtYmVyIDE4OTQuIFJlYWQgdGhlIDE2MTIgYW5jZXN0cmFsIG5vdGVzIGFuZCBnYXRoZXIgeW91ciBiaW5kaW5nIHRvb2xzLicsIDUpO1xuICAgIH0gZWxzZSBpZiAobmV4dCA9PT0gJ3NjZW5lMicpIHtcbiAgICAgIHVpLnNob3dUb2FzdCgnRHJhZyBhcm91bmQgdGhlIGZsb29yYm9hcmRzIHRvIHRyYWNlIHRoZSBzYWx0IGNpcmNsZS4gS2VlcCB0aGUgYnJhc3MgbGFudGVybiBmZWQhJywgNSk7XG4gICAgfSBlbHNlIGlmIChuZXh0ID09PSAnc2NlbmUzJykge1xuICAgICAgdWkuc2hvd1RvYXN0KCdUaGUgbWlycm9yIHJpcHBsZXMgbGlrZSBibGFjayBtZXJjdXJ5LiBIZWF2ZSB0aGUgY3JpbXNvbiB2ZWx2ZXQgc2hyb3VkIHVwIGFuZCBvdmVyIHRoZSBhcmNoLicsIDUpO1xuICAgIH0gZWxzZSBpZiAobmV4dCA9PT0gJ3NjZW5lNCcpIHtcbiAgICAgIHVpLnNob3dUb2FzdCgnU2xhbSB0aGUgaXJvbi1iYW5kZWQgYXR0aWMgZG9vciwgc2xpZGUgYm90aCBzdHJhcC1ib2x0cywgYW5kIGxvY2sgdGhlIHJlY29yZHMgaW4gdGhlIGJyaWVmY2FzZS4nLCA1KTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgcmVzZXRBbGwgPSAoKTogdm9pZCA9PiB7XG4gICAgY29uc3QgZnJlc2ggPSBjcmVhdGVJbml0aWFsU3RhdGUoKTtcbiAgICBPYmplY3QuYXNzaWduKHN0YXRlLCBmcmVzaCk7XG4gICAgdWkuY2xvc2VNb2RhbChmYWxzZSk7XG4gICAgdHJhbnNpdGlvblRvKCdzY2VuZTEnKTtcbiAgfTtcblxuICBjb25zdCBzdGFydEdhbWUgPSAoKTogdm9pZCA9PiB7XG4gICAgYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICBhdWRpby5wbGF5KCdwYWdlJywgMC43NSk7XG4gICAgaWYgKHN0YXRlLnNjZW5lID09PSAndGl0bGUnKSB7XG4gICAgICB0cmFuc2l0aW9uVG8oJ3NjZW5lMScpO1xuICAgIH1cbiAgfTtcblxuICBjb25zdCB1aSA9IG5ldyBVSUNvbnRyb2xsZXIoXG4gICAgc3RhdGUsXG4gICAgYXVkaW8sXG4gICAgc3RhcnRHYW1lLFxuICAgICgpID0+IHtcbiAgICAgIGF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICByZXNldEFsbCgpO1xuICAgIH0sXG4gICAgKCkgPT4gdWkub3BlbkpvdXJuYWxNb2RhbCgpXG4gICk7XG5cbiAgLy8gUmVzaXplIGhhbmRsZXJcbiAgY29uc3QgaGFuZGxlUmVzaXplID0gKCk6IHZvaWQgPT4ge1xuICAgIGNvbnN0IGRwciA9IE1hdGgubWluKHdpbmRvdy5kZXZpY2VQaXhlbFJhdGlvIHx8IDEsIDIpO1xuICAgIHZpZXdXID0gd2luZG93LmlubmVyV2lkdGg7XG4gICAgdmlld0ggPSB3aW5kb3cuaW5uZXJIZWlnaHQ7XG4gICAgY2FudmFzLndpZHRoID0gTWF0aC5tYXgoMSwgTWF0aC5mbG9vcih2aWV3VyAqIGRwcikpO1xuICAgIGNhbnZhcy5oZWlnaHQgPSBNYXRoLm1heCgxLCBNYXRoLmZsb29yKHZpZXdIICogZHByKSk7XG4gICAgY3R4LnNldFRyYW5zZm9ybShkcHIsIDAsIDAsIGRwciwgMCwgMCk7XG4gIH07XG4gIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdyZXNpemUnLCBoYW5kbGVSZXNpemUpO1xuICBoYW5kbGVSZXNpemUoKTtcblxuICAvLyBVbmlmaWVkIFBvaW50ZXIgLyBUb3VjaCBJbnB1dFxuICBjb25zdCB1cGRhdGVQb2ludGVyUG9zID0gKGNsaWVudFg6IG51bWJlciwgY2xpZW50WTogbnVtYmVyKTogdm9pZCA9PiB7XG4gICAgcG9pbnRlci5keCArPSBjbGllbnRYIC0gcG9pbnRlci54O1xuICAgIHBvaW50ZXIuZHkgKz0gY2xpZW50WSAtIHBvaW50ZXIueTtcbiAgICBwb2ludGVyLnggPSBjbGllbnRYO1xuICAgIHBvaW50ZXIueSA9IGNsaWVudFk7XG4gICAgY29uc3Qgbm9ybSA9IHNjcmVlblRvTm9ybShzY2VuZVJlY3QsIGNsaWVudFgsIGNsaWVudFkpO1xuICAgIHBvaW50ZXIubnggPSBub3JtLm54O1xuICAgIHBvaW50ZXIubnkgPSBub3JtLm55O1xuICAgIHN0YXRlLnBsYXllci54ID0gTWF0aC5yb3VuZChub3JtLm54ICogMTAwMCkgLyAxMDAwO1xuICAgIHN0YXRlLnBsYXllci55ID0gTWF0aC5yb3VuZChub3JtLm55ICogMTAwMCkgLyAxMDAwO1xuICB9O1xuXG4gIGNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChlKSA9PiB7XG4gICAgYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICBjYW52YXMuc2V0UG9pbnRlckNhcHR1cmUoZS5wb2ludGVySWQpO1xuICAgIHBvaW50ZXIueCA9IGUuY2xpZW50WDtcbiAgICBwb2ludGVyLnkgPSBlLmNsaWVudFk7XG4gICAgcG9pbnRlci5keCA9IDA7XG4gICAgcG9pbnRlci5keSA9IDA7XG4gICAgdXBkYXRlUG9pbnRlclBvcyhlLmNsaWVudFgsIGUuY2xpZW50WSk7XG4gICAgcG9pbnRlci5kb3duID0gdHJ1ZTtcbiAgICBwb2ludGVyLmp1c3REb3duID0gdHJ1ZTtcbiAgfSk7XG5cbiAgY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgKGUpID0+IHtcbiAgICB1cGRhdGVQb2ludGVyUG9zKGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgfSk7XG5cbiAgY29uc3QgZW5kUG9pbnRlciA9IChlOiBQb2ludGVyRXZlbnQpOiB2b2lkID0+IHtcbiAgICB1cGRhdGVQb2ludGVyUG9zKGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICBwb2ludGVyLmRvd24gPSBmYWxzZTtcbiAgICBwb2ludGVyLmp1c3RVcCA9IHRydWU7XG4gIH07XG4gIGNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCBlbmRQb2ludGVyKTtcbiAgY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJjYW5jZWwnLCBlbmRQb2ludGVyKTtcblxuICAvLyBLZXlib2FyZCBzaG9ydGN1dHNcbiAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgIGlmICgoZS5rZXkgPT09ICdFbnRlcicgfHwgZS5rZXkgPT09ICcgJykgJiYgc3RhdGUuc2NlbmUgPT09ICd0aXRsZScpIHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIHN0YXJ0R2FtZSgpO1xuICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICdFc2NhcGUnICYmIHN0YXRlLm1vZGFsT3Blbikge1xuICAgICAgdWkuY2xvc2VNb2RhbCgpO1xuICAgIH1cbiAgfSk7XG5cbiAgY29uc3QgZ2V0QWN0aXZlQmcgPSAoKTogSFRNTEltYWdlRWxlbWVudCB8IG51bGwgPT4ge1xuICAgIGlmICghYXNzZXRzKSByZXR1cm4gbnVsbDtcbiAgICBzd2l0Y2ggKHN0YXRlLnNjZW5lKSB7XG4gICAgICBjYXNlICd0aXRsZSc6XG4gICAgICAgIHJldHVybiBhc3NldHMuYmdUaXRsZTtcbiAgICAgIGNhc2UgJ3NjZW5lMSc6XG4gICAgICAgIHJldHVybiBhc3NldHMuYmdTY2VuZTE7XG4gICAgICBjYXNlICdzY2VuZTInOlxuICAgICAgICByZXR1cm4gYXNzZXRzLmJnU2NlbmUyO1xuICAgICAgY2FzZSAnc2NlbmUzJzpcbiAgICAgICAgcmV0dXJuIGFzc2V0cy5iZ1NjZW5lMztcbiAgICAgIGNhc2UgJ3NjZW5lNCc6XG4gICAgICBjYXNlICdlbmRpbmcnOlxuICAgICAgICByZXR1cm4gYXNzZXRzLmJnU2NlbmU0O1xuICAgIH1cbiAgfTtcblxuICBjb25zdCBzdGVwU2ltdWxhdGlvbiA9IChkdDogbnVtYmVyKTogdm9pZCA9PiB7XG4gICAgaWYgKHN0YXRlLnBhdXNlZCkgcmV0dXJuO1xuICAgIHN0YXRlLmVsYXBzZWQgKz0gZHQ7XG4gICAgZmFkZUFscGhhID0gTWF0aC5tYXgoMCwgZmFkZUFscGhhIC0gZHQgKiAzLjQpO1xuICAgIHVpLnVwZGF0ZVRvYXN0KGR0KTtcblxuICAgIGNvbnN0IGJnID0gZ2V0QWN0aXZlQmcoKTtcbiAgICBpZiAoYmcpIHtcbiAgICAgIHNjZW5lUmVjdCA9IGNvbXB1dGVTY2VuZVJlY3Qodmlld1csIHZpZXdILCBiZy5uYXR1cmFsV2lkdGggfHwgMTM0NCwgYmcubmF0dXJhbEhlaWdodCB8fCA3NTYpO1xuICAgICAgY29uc3Qgbm9ybSA9IHNjcmVlblRvTm9ybShzY2VuZVJlY3QsIHBvaW50ZXIueCwgcG9pbnRlci55KTtcbiAgICAgIHBvaW50ZXIubnggPSBub3JtLm54O1xuICAgICAgcG9pbnRlci5ueSA9IG5vcm0ubnk7XG4gICAgfVxuXG4gICAgY29uc3QgZnJvc3RMZXZlbCA9XG4gICAgICBzdGF0ZS5zY2VuZSA9PT0gJ3NjZW5lMidcbiAgICAgICAgPyBNYXRoLm1heCgwLjA4LCAxIC0gc3RhdGUuc2NlbmUyLmxhbnRlcm5XYXJtdGggLyAxMDApXG4gICAgICAgIDogc3RhdGUuc2NlbmUgPT09ICdzY2VuZTMnICYmICFzdGF0ZS5zY2VuZTMuc2hyb3VkQ29tcGxldGVcbiAgICAgICAgICA/IDAuMjhcbiAgICAgICAgICA6IDAuMTQ7XG5cbiAgICBhdG1vLnVwZGF0ZShkdCwgdmlld1csIHZpZXdILCBmcm9zdExldmVsLCBhdWRpbywgc3RhdGUuc2NlbmUgIT09ICdlbmRpbmcnKTtcblxuICAgIGNvbnN0IGN0YUJ1dHRvbnM6IHsgbGFiZWw6IHN0cmluZzsgcHJpbWFyeT86IGJvb2xlYW47IG9uQ2xpY2s6ICgpID0+IHZvaWQgfVtdID0gW107XG5cbiAgICBpZiAoc3RhdGUuc2NlbmUgPT09ICdzY2VuZTEnKSB7XG4gICAgICBzY2VuZTEudXBkYXRlKGR0LCBzdGF0ZSwgcG9pbnRlciwgc2NlbmVSZWN0LCBhdWRpbywgdWksIGF0bW8sICgpID0+IHRyYW5zaXRpb25Ubygnc2NlbmUyJykpO1xuICAgICAgaWYgKHNjZW5lMS5pc1JlYWR5VG9BZHZhbmNlKHN0YXRlKSkge1xuICAgICAgICBjdGFCdXR0b25zLnB1c2goe1xuICAgICAgICAgIGxhYmVsOiAnQXBwcm9hY2ggdGhlIE1pcnJvciBcdTIxOTInLFxuICAgICAgICAgIHByaW1hcnk6IHRydWUsXG4gICAgICAgICAgb25DbGljazogKCkgPT4ge1xuICAgICAgICAgICAgYXVkaW8ucGxheSgnd2hpc3BlcicsIDAuNjUpO1xuICAgICAgICAgICAgdHJhbnNpdGlvblRvKCdzY2VuZTInKTtcbiAgICAgICAgICB9LFxuICAgICAgICB9KTtcbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKHN0YXRlLnNjZW5lID09PSAnc2NlbmUyJykge1xuICAgICAgc2NlbmUyLnVwZGF0ZShkdCwgc3RhdGUsIHBvaW50ZXIsIHNjZW5lUmVjdCwgYXVkaW8sIHVpLCBhdG1vKTtcbiAgICAgIGlmICghc2NlbmUyLmlzQ29tcGxldGUoc3RhdGUpKSB7XG4gICAgICAgIGN0YUJ1dHRvbnMucHVzaChcbiAgICAgICAgICB7XG4gICAgICAgICAgICBsYWJlbDogJ1B1bXAgQmVsbG93cycsXG4gICAgICAgICAgICBvbkNsaWNrOiAoKSA9PiBzY2VuZTIucHVtcEJlbGxvd3Moc3RhdGUsIHNjZW5lUmVjdCwgYXVkaW8sIGF0bW8sIHVpKSxcbiAgICAgICAgICB9LFxuICAgICAgICAgIHtcbiAgICAgICAgICAgIGxhYmVsOiAnUG91ciBCYXktTGF1cmVsIE9pbCcsXG4gICAgICAgICAgICBvbkNsaWNrOiAoKSA9PiBzY2VuZTIucG91ck9pbChzdGF0ZSwgc2NlbmVSZWN0LCBhdWRpbywgYXRtbywgdWkpLFxuICAgICAgICAgIH1cbiAgICAgICAgKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGN0YUJ1dHRvbnMucHVzaCh7XG4gICAgICAgICAgbGFiZWw6ICdTdGVwIFVwIHRvIHRoZSBNaXJyb3IgXHUyMTkyJyxcbiAgICAgICAgICBwcmltYXJ5OiB0cnVlLFxuICAgICAgICAgIG9uQ2xpY2s6ICgpID0+IHtcbiAgICAgICAgICAgIGF1ZGlvLnBsYXkoJ3doaXNwZXInLCAwLjgpO1xuICAgICAgICAgICAgdHJhbnNpdGlvblRvKCdzY2VuZTMnKTtcbiAgICAgICAgICB9LFxuICAgICAgICB9KTtcbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKHN0YXRlLnNjZW5lID09PSAnc2NlbmUzJykge1xuICAgICAgc2NlbmUzLnVwZGF0ZShkdCwgc3RhdGUsIHBvaW50ZXIsIHNjZW5lUmVjdCwgYXVkaW8sIHVpLCBhdG1vKTtcbiAgICAgIGlmIChzdGF0ZS5zY2VuZTMuYmluZGluZ0NvbXBsZXRlKSB7XG4gICAgICAgIGN0YUJ1dHRvbnMucHVzaCh7XG4gICAgICAgICAgbGFiZWw6ICdSZXRyZWF0IHRvIEF0dGljIERvb3IgXHUyMTkyJyxcbiAgICAgICAgICBwcmltYXJ5OiB0cnVlLFxuICAgICAgICAgIG9uQ2xpY2s6ICgpID0+IHtcbiAgICAgICAgICAgIGF1ZGlvLnBsYXkoJ3BpY2t1cCcsIDAuNyk7XG4gICAgICAgICAgICB0cmFuc2l0aW9uVG8oJ3NjZW5lNCcpO1xuICAgICAgICAgIH0sXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAoc3RhdGUuc2NlbmUgPT09ICdzY2VuZTQnKSB7XG4gICAgICBzY2VuZTQudXBkYXRlKGR0LCBzdGF0ZSwgcG9pbnRlciwgc2NlbmVSZWN0LCBhdWRpbywgdWksIGF0bW8sICgpID0+IHtcbiAgICAgICAgc2V0VGltZW91dCgoKSA9PiB0cmFuc2l0aW9uVG8oJ2VuZGluZycpLCA3NTApO1xuICAgICAgfSk7XG4gICAgfSBlbHNlIGlmIChzdGF0ZS5zY2VuZSA9PT0gJ2VuZGluZycpIHtcbiAgICAgIGVuZGluZ1RpY2tUaW1lciAtPSBkdDtcbiAgICAgIGlmIChlbmRpbmdUaWNrVGltZXIgPD0gMCkge1xuICAgICAgICBlbmRpbmdUaWNrVGltZXIgPSAxLjI1O1xuICAgICAgICBhdWRpby5wbGF5KCd3YXRjaFRpY2snLCAwLjQyLCAwLjA0LCA2MDApO1xuICAgICAgfVxuICAgIH1cblxuICAgIHVpLnN5bmNIdWQoY3RhQnV0dG9ucyk7XG5cbiAgICAvLyBDbGVhciBwZXItZnJhbWUgcG9pbnRlciBlZGdlc1xuICAgIHBvaW50ZXIuanVzdERvd24gPSBmYWxzZTtcbiAgICBwb2ludGVyLmp1c3RVcCA9IGZhbHNlO1xuICAgIHBvaW50ZXIuZHggPSAwO1xuICAgIHBvaW50ZXIuZHkgPSAwO1xuICB9O1xuXG4gIGNvbnN0IHJlbmRlckZyYW1lID0gKCk6IHZvaWQgPT4ge1xuICAgIGN0eC5maWxsU3R5bGUgPSAnIzA3MDYwNyc7XG4gICAgY3R4LmZpbGxSZWN0KDAsIDAsIHZpZXdXLCB2aWV3SCk7XG5cbiAgICBpZiAoIWFzc2V0cykgcmV0dXJuO1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICBpZiAoYXRtby5zaGFrZU1hZyA+IDAuMikge1xuICAgICAgY29uc3Qgc3ggPSAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiBhdG1vLnNoYWtlTWFnICogMjtcbiAgICAgIGNvbnN0IHN5ID0gKE1hdGgucmFuZG9tKCkgLSAwLjUpICogYXRtby5zaGFrZU1hZyAqIDI7XG4gICAgICBjdHgudHJhbnNsYXRlKHN4LCBzeSk7XG4gICAgfVxuXG4gICAgbGV0IGxhbnRlcm5Ob3JtID0geyBueDogMC44OCwgbnk6IDAuNzIgfTtcbiAgICBsZXQgbGFudGVybldhcm10aCA9IDg4O1xuICAgIGxldCBmcm9zdExldmVsID0gMC4xNDtcblxuICAgIGlmIChzdGF0ZS5zY2VuZSA9PT0gJ3RpdGxlJykge1xuICAgICAgY3R4LmRyYXdJbWFnZShhc3NldHMuYmdUaXRsZSwgc2NlbmVSZWN0LngsIHNjZW5lUmVjdC55LCBzY2VuZVJlY3Qudywgc2NlbmVSZWN0LmgpO1xuICAgICAgbGFudGVybk5vcm0gPSB7IG54OiAwLjg4LCBueTogMC43MiB9O1xuICAgICAgZnJvc3RMZXZlbCA9IDAuMjtcbiAgICB9IGVsc2UgaWYgKHN0YXRlLnNjZW5lID09PSAnc2NlbmUxJykge1xuICAgICAgc2NlbmUxLnJlbmRlcihjdHgsIHN0YXRlLCBzY2VuZVJlY3QsIGFzc2V0cywgc3RhdGUuZWxhcHNlZCk7XG4gICAgICBsYW50ZXJuTm9ybSA9IHsgbng6IDAuNzY1LCBueTogMC41NSB9O1xuICAgIH0gZWxzZSBpZiAoc3RhdGUuc2NlbmUgPT09ICdzY2VuZTInKSB7XG4gICAgICBzY2VuZTIucmVuZGVyKGN0eCwgc3RhdGUsIHNjZW5lUmVjdCwgYXNzZXRzLCBzdGF0ZS5lbGFwc2VkKTtcbiAgICAgIGxhbnRlcm5Ob3JtID0geyBueDogMC43OSwgbnk6IDAuNzUgfTtcbiAgICAgIGxhbnRlcm5XYXJtdGggPSBzdGF0ZS5zY2VuZTIubGFudGVybldhcm10aDtcbiAgICAgIGZyb3N0TGV2ZWwgPSBNYXRoLm1heCgwLjA4LCAxIC0gbGFudGVybldhcm10aCAvIDEwMCk7XG4gICAgfSBlbHNlIGlmIChzdGF0ZS5zY2VuZSA9PT0gJ3NjZW5lMycpIHtcbiAgICAgIHNjZW5lMy5yZW5kZXIoY3R4LCBzdGF0ZSwgc2NlbmVSZWN0LCBhc3NldHMsIHN0YXRlLmVsYXBzZWQpO1xuICAgICAgbGFudGVybk5vcm0gPSB7IG54OiAwLjg4LCBueTogMC43NyB9O1xuICAgICAgZnJvc3RMZXZlbCA9IHN0YXRlLnNjZW5lMy5zaHJvdWRDb21wbGV0ZSA/IDAuMTIgOiAwLjI4O1xuICAgIH0gZWxzZSBpZiAoc3RhdGUuc2NlbmUgPT09ICdzY2VuZTQnIHx8IHN0YXRlLnNjZW5lID09PSAnZW5kaW5nJykge1xuICAgICAgc2NlbmU0LnJlbmRlcihjdHgsIHN0YXRlLCBzY2VuZVJlY3QsIGFzc2V0cywgc3RhdGUuZWxhcHNlZCk7XG4gICAgICBsYW50ZXJuTm9ybSA9IHsgbng6IDAuMjYsIG55OiAwLjc4IH07XG4gICAgICBmcm9zdExldmVsID0gMC4xODtcbiAgICB9XG5cbiAgICBjb25zdCBsYW50ZXJuUG9zID0gbm9ybVRvU2NyZWVuKHNjZW5lUmVjdCwgbGFudGVybk5vcm0ubngsIGxhbnRlcm5Ob3JtLm55KTtcbiAgICBhdG1vLnJlbmRlck92ZXJsYXkoY3R4LCB2aWV3Vywgdmlld0gsIGxhbnRlcm5Qb3MsIGxhbnRlcm5XYXJtdGgsIGZyb3N0TGV2ZWwpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICBpZiAoZmFkZUFscGhhID4gMC4wMSkge1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGByZ2JhKDQsIDQsIDYsICR7ZmFkZUFscGhhfSlgO1xuICAgICAgY3R4LmZpbGxSZWN0KDAsIDAsIHZpZXdXLCB2aWV3SCk7XG4gICAgfVxuICB9O1xuXG4gIC8vIEV4cG9zZSBkZXRlcm1pbmlzdGljIGhhbmRsZSBmb3IgYXV0b21hdGVkIHZlcmlmaWNhdGlvblxuICB3aW5kb3cuZ2FtZSA9IHtcbiAgICBzdGF0ZSxcbiAgICBzaW0oc2Vjb25kczogbnVtYmVyKSB7XG4gICAgICBjb25zdCBzdGVwcyA9IE1hdGgubWF4KDEsIE1hdGgucm91bmQoc2Vjb25kcyAqIDYwKSk7XG4gICAgICBjb25zdCBkdCA9IHNlY29uZHMgLyBzdGVwcztcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgICBzdGVwU2ltdWxhdGlvbihkdCk7XG4gICAgICB9XG4gICAgICByZW5kZXJGcmFtZSgpO1xuICAgIH0sXG4gICAgcGF1c2UoKSB7XG4gICAgICBzdGF0ZS5wYXVzZWQgPSB0cnVlO1xuICAgIH0sXG4gICAgcmVzdW1lKCkge1xuICAgICAgc3RhdGUucGF1c2VkID0gZmFsc2U7XG4gICAgfSxcbiAgICBzdGFydEdhbWUsXG4gICAgc2tpcFRvU2NlbmUoc2NlbmU6IFNjZW5lSWQpIHtcbiAgICAgIGlmIChzY2VuZSAhPT0gJ3RpdGxlJykge1xuICAgICAgICBzdGF0ZS5pbnZlbnRvcnkuam91cm5hbFJlYWQgPSB0cnVlO1xuICAgICAgICBzdGF0ZS5pbnZlbnRvcnkua2V5ID0gdHJ1ZTtcbiAgICAgICAgc3RhdGUuaW52ZW50b3J5LnNhbHQgPSB0cnVlO1xuICAgICAgICBzdGF0ZS5pbnZlbnRvcnkuY2hhbGsgPSB0cnVlO1xuICAgICAgICBzdGF0ZS5pbnZlbnRvcnkubGFudGVybiA9IHRydWU7XG4gICAgICB9XG4gICAgICB0cmFuc2l0aW9uVG8oc2NlbmUpO1xuICAgICAgcmVuZGVyRnJhbWUoKTtcbiAgICB9LFxuICB9O1xuXG4gIC8vIExvYWQgZm9udHMsIHZpc3VhbCBhc3NldHMsIGFuZCBhdWRpbyBpbiBwYXJhbGxlbFxuICBhd2FpdCBQcm9taXNlLmFsbChbXG4gICAgZG9jdW1lbnQuZm9udHMucmVhZHkuY2F0Y2goKCkgPT4gdW5kZWZpbmVkKSxcbiAgICBsb2FkQXNzZXRzKCkudGhlbigoYmFuaykgPT4ge1xuICAgICAgYXNzZXRzID0gYmFuaztcbiAgICB9KSxcbiAgICBhdWRpby5pbml0KCkuY2F0Y2goKCkgPT4gdW5kZWZpbmVkKSxcbiAgXSk7XG5cbiAgbGV0IGxhc3RUaW1lID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gIGNvbnN0IGxvb3AgPSAobm93OiBudW1iZXIpOiB2b2lkID0+IHtcbiAgICBjb25zdCBkdCA9IE1hdGgubWluKDAuMDUsIE1hdGgubWF4KDAsIChub3cgLSBsYXN0VGltZSkgLyAxMDAwKSk7XG4gICAgbGFzdFRpbWUgPSBub3c7XG4gICAgc3RlcFNpbXVsYXRpb24oZHQpO1xuICAgIHJlbmRlckZyYW1lKCk7XG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKGxvb3ApO1xuICB9O1xuICByZXF1ZXN0QW5pbWF0aW9uRnJhbWUobG9vcCk7XG59XG5cbmJvb3QoKS5jYXRjaCgoZXJyKSA9PiB7XG4gIGNvbnNvbGUuZXJyb3IoJ0Jvb3QgZXJyb3I6JywgZXJyKTtcbn0pO1xuIl0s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
