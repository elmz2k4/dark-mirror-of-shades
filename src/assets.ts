import type { SceneRect } from './types';

export interface AssetBank {
  bgTitle: HTMLImageElement;
  bgScene1: HTMLImageElement;
  bgScene2: HTMLImageElement;
  bgScene3: HTMLImageElement;
  bgScene4: HTMLImageElement;
  spriteChalk: HTMLImageElement;
  spriteKey: HTMLImageElement;
  spriteShroud: HTMLImageElement;
  spritePadlock: HTMLImageElement;
  patchScene1Key: HTMLImageElement;
  patchScene1Salt: HTMLImageElement;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

export async function loadAssets(): Promise<AssetBank> {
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
    patchScene1Salt,
  ] = await Promise.all([
    loadImage('assets/backgrounds/title_keyart.jpg'),
    loadImage('assets/backgrounds/scene1_desk.jpg'),
    loadImage('assets/backgrounds/scene2_floor.png'),
    loadImage('assets/backgrounds/scene3_mirror.png'),
    loadImage('assets/backgrounds/scene4_door.png'),
    loadImage('assets/sprites/chalk_pouch.png'),
    loadImage('assets/sprites/serpentine_key.png'),
    loadImage('assets/sprites/velvet_shroud.png'),
    loadImage('assets/sprites/padlock.png'),
    loadImage('assets/sprites/scene1_patch_key.png'),
    loadImage('assets/sprites/scene1_patch_salt.png'),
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
    patchScene1Salt,
  };
}

/**
 * Computes a cover-fit rectangle for a 16:9 illustrated scene inside the viewport,
 * clamping excess horizontal crop on portrait phones so interactive focal zones
 * stay centered and accessible.
 */
export function computeSceneRect(
  viewW: number,
  viewH: number,
  imgW: number,
  imgH: number
): SceneRect {
  const imgAspect = imgW / Math.max(1, imgH);
  const viewAspect = viewW / Math.max(1, viewH);

  let w: number;
  let h: number;
  if (viewAspect > imgAspect) {
    w = viewW;
    h = viewW / imgAspect;
  } else {
    h = viewH;
    w = viewH * imgAspect;
  }

  // On narrow portrait phones, keep the interactive center nicely visible
  const x = (viewW - w) * 0.5;
  const y = (viewH - h) * 0.5;
  return { x, y, w, h };
}

export function normToScreen(rect: SceneRect, nx: number, ny: number): { x: number; y: number } {
  return {
    x: rect.x + nx * rect.w,
    y: rect.y + ny * rect.h,
  };
}

export function screenToNorm(rect: SceneRect, sx: number, sy: number): { nx: number; ny: number } {
  return {
    nx: (sx - rect.x) / Math.max(1, rect.w),
    ny: (sy - rect.y) / Math.max(1, rect.h),
  };
}
