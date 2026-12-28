// Finds which way the movement in front of the camera went.
//
// Each frame is shrunk to 48x36 gray dots, then compared with the one before it.
// There is no face detection, and frames are thrown away as soon as they're compared.
//
// The quick answer is optical flow (Lucas-Kanade over the whole picture): which way did
// the moving part slide, and how far? Adding those slides up tells us where it is,
// even after it stops moving. That sum drifts over time, so a slow, rough answer
// (the middle of everything that moved) keeps pulling it back to the truth.

const W = 48, H = 36, SIZE = W * H;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function blur(a) {
  const o = new Float32Array(SIZE);
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      o[i] = (a[i] * 4
        + (a[i - 1] + a[i + 1] + a[i - W] + a[i + W]) * 2
        + a[i - W - 1] + a[i - W + 1] + a[i + W - 1] + a[i + W + 1]) / 16;
    }
  return o;
}

export class Tracker {
  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    this.ctx = canvas.getContext('2d', { willReadFrequently: true });
    this.reset();
  }

  reset() {
    this.prev = null;
    this.fx = this.fy = 0;            // where we think the movement is, in dots from the middle
    this.hx = this.hy = this.hw = 0;  // running middle of everything that moved
    this.x = this.y = 0;              // the answer, -1 to 1, flipped like a mirror
  }

  update(source) {
    this.ctx.drawImage(source, 0, 0, W, H);
    const px = this.ctx.getImageData(0, 0, W, H).data;
    let now = new Float32Array(SIZE);
    for (let i = 0; i < SIZE; i++)
      now[i] = px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11;
    now = blur(blur(now));
    const was = this.prev;
    this.prev = now;
    if (!was) return;

    // The whole picture getting brighter or darker isn't movement, so take that out.
    let mean = 0;
    for (let i = 0; i < SIZE; i++) mean += (now[i] - was[i]) / SIZE;

    let xx = 0, yy = 0, xy = 0, xt = 0, yt = 0;
    let sw = 0, sx = 0, sy = 0, sx2 = 0;
    for (let y = 2; y < H - 2; y++)
      for (let x = 2; x < W - 2; x++) {
        const i = y * W + x;
        const it = now[i] - was[i] - mean;
        const q = Math.abs(it);
        if (q < 4) continue;          // camera noise
        const ix = (now[i + 1] - now[i - 1] + was[i + 1] - was[i - 1]) / 4;
        const iy = (now[i + W] - now[i - W] + was[i + W] - was[i - W]) / 4;
        xx += ix * ix; yy += iy * iy; xy += ix * iy;
        xt += ix * it; yt += iy * it;
        sw += q; sx += q * x; sy += q * y; sx2 += q * x * x;
      }

    if (sw < 190) return;             // nothing really moved, so hold still
    const mid = sx / sw;
    const spread = Math.sqrt(Math.max(0, sx2 / sw - mid * mid));
    if (spread > 14.5) return;        // everything moved at once: the camera got bumped

    const e = 40;                     // keeps the math steady when there's little detail
    const det = (xx + e) * (yy + e) - xy * xy;
    this.fx += clamp(-((yy + e) * xt - xy * yt) / det, -4, 4);
    this.fy += clamp(-((xx + e) * yt - xy * xt) / det, -3, 3);

    // The slow, rough answer keeps the quick one honest, but only on big movements.
    this.hx = this.hx * 0.93 + sx;
    this.hy = this.hy * 0.93 + sy;
    this.hw = this.hw * 0.93 + sw;
    const pull = 0.07 * clamp((sw - 300) / 1200, 0, 1);
    this.fx += (this.hx / this.hw - 23.5 - this.fx) * pull;
    this.fy += (this.hy / this.hw - 17.5 - this.fy) * pull;
    this.fx = clamp(this.fx, -22, 22);
    this.fy = clamp(this.fy, -16, 16);

    this.x = clamp(-this.fx / 15, -1, 1);
    this.y = clamp(this.fy / 13, -1, 1);
  }
}
