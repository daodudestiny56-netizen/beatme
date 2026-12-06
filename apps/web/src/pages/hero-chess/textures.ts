/** Textures drawn in code, so the board needs no image downloads. */
import * as THREE from "three";

/** A small seeded random generator, so the grain looks the same on every visit. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/**
 * Wood grain: long, slightly wavy fibres in a darker and a lighter tone over a base colour,
 * with fine pores. Wraps in both directions so squares can sample different parts of it.
 */
export function woodTexture(
  base: string,
  dark: string,
  light: string,
  seed: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!;
  const random = rng(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);

  // Broad tonal bands, then fine fibres.
  for (let pass = 0; pass < 2; pass++) {
    const count = pass === 0 ? 18 : 150;
    for (let i = 0; i < count; i++) {
      const x0 = random() * size;
      const width = pass === 0 ? 8 + random() * 26 : 0.6 + random() * 1.8;
      const wave = 4 + random() * 10;
      const freq = 0.004 + random() * 0.01;
      const phase = random() * Math.PI * 2;
      g.strokeStyle = random() < 0.6 ? dark : light;
      g.globalAlpha = pass === 0 ? 0.05 + random() * 0.08 : 0.08 + random() * 0.22;
      g.lineWidth = width;
      g.beginPath();
      for (let y = -4; y <= size + 4; y += 4) {
        const x = x0 + Math.sin(y * freq + phase) * wave;
        if (y === -4) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
      // Draw again one tile over, so the texture wraps without a seam.
      g.save();
      g.translate(x0 > size / 2 ? -size : size, 0);
      g.stroke();
      g.restore();
    }
  }
  // Pores.
  g.globalAlpha = 0.18;
  g.fillStyle = dark;
  for (let i = 0; i < 2_500; i++) {
    g.fillRect(random() * size, random() * size, 1, 1 + random() * 3);
  }
  g.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/** A soft round shadow for under the board, darkest in the middle. */
export function contactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!;
  const gradient = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(0,0,0,0.75)");
  gradient.addColorStop(0.45, "rgba(0,0,0,0.5)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gradient;
  g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}
