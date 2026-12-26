import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export type SfxKey =
  | 'page'
  | 'keyHum'
  | 'pickup'
  | 'watchTick'
  | 'saltHiss'
  | 'chalkScrape'
  | 'wardChime'
  | 'bellows'
  | 'oilPour'
  | 'velvetHeave'
  | 'chainClank'
  | 'padlockSnap'
  | 'keyTurn'
  | 'doorSlam'
  | 'boltSlide'
  | 'dialClick'
  | 'whisper'
  | 'shadowWhoosh';

const SFX_URLS: Record<SfxKey, string> = {
  page: 'assets/audio/sfx_page_turn.wav',
  keyHum: 'assets/audio/sfx_key_hum.wav',
  pickup: 'assets/audio/sfx_pickup.wav',
  watchTick: 'assets/audio/sfx_watch_tick.wav',
  saltHiss: 'assets/audio/sfx_salt_hiss.wav',
  chalkScrape: 'assets/audio/sfx_chalk_scrape.wav',
  wardChime: 'assets/audio/sfx_ward_chime.wav',
  bellows: 'assets/audio/sfx_bellows.wav',
  oilPour: 'assets/audio/sfx_oil_pour.wav',
  velvetHeave: 'assets/audio/sfx_velvet_heave.wav',
  chainClank: 'assets/audio/sfx_chain_clank.wav',
  padlockSnap: 'assets/audio/sfx_padlock_snap.wav',
  keyTurn: 'assets/audio/sfx_key_turn.wav',
  doorSlam: 'assets/audio/sfx_door_slam.wav',
  boltSlide: 'assets/audio/sfx_bolt_slide.wav',
  dialClick: 'assets/audio/sfx_dial_click.wav',
  whisper: 'assets/audio/sfx_whisper.wav',
  shadowWhoosh: 'assets/audio/sfx_shadow_whoosh.wav',
};

export class GameAudio {
  private mgr: AudioManager;
  private loaded = false;
  private unlocked = false;

  constructor() {
    this.mgr = createAudio({
      bgmVolume: 0.48,
      sfxVolume: 0.78,
      muteStorageKey: 'dark_mirror_prologue_muted',
      defaultSfxMinGapMs: 65,
    });
  }

  async init(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    await this.mgr.load({
      bgm: 'assets/audio/attic_ambience.mp3',
      ...SFX_URLS,
    });
  }

  unlockAndStartBgm(): void {
    if (!this.unlocked) {
      this.unlocked = true;
      void this.mgr.unlock();
      this.mgr.playBgm('bgm', { loop: true, volume: 0.48, fadeMs: 900 });
    }
  }

  play(key: SfxKey, volume = 0.8, jitter = 0.06, minGapMs = 70): void {
    if (!this.unlocked) return;
    this.mgr.playSfx(key, { volume, jitter, minGapMs });
  }

  toggleMute(): boolean {
    const muted = this.mgr.toggleMute();
    return muted;
  }

  isMuted(): boolean {
    return this.mgr.isMuted();
  }
}
