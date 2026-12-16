import * as T from "three";

export function texture(
  w: number,
  h: number,
  paint: (c: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext("2d")!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function landscape() {
  return texture(1500, 1000, (c) => {
    let seed = 42;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const oval = (
      x: number,
      y: number,
      w: number,
      h: number,
      color: string,
    ) => {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
      c.fill();
    };
    function poly(color: string, ...pts: number[]) {
      c.fillStyle = color;
      c.beginPath();
      for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
      c.fill();
    }
    const sky = c.createLinearGradient(0, 0, 0, 1000);
    ["#72bddd", "#ffdcc1", "#fff1ba", "#81bec2", "#396f86"].forEach((v, i) =>
      sky.addColorStop([0, 0.38, 0.54, 0.58, 1][i], v),
    );
    c.fillStyle = sky;
    c.fillRect(0, 0, 1500, 1000);
    for (let i = 0; i < 20; i++) {
      const x = rnd() * 1500,
        y = rnd() * 320;
      for (let j = 0; j < 9; j++)
        oval(
          x + rnd() * 172,
          y - rnd() * 16,
          15 + rnd() * 61,
          3 + rnd() * 16,
          "#fff6dc60",
        );
    }
    const glow = c.createRadialGradient(510, 310, 45, 510, 310, 360);
    glow.addColorStop(0, "#ffec9f");
    glow.addColorStop(1, "#ffd79500");
    c.fillStyle = glow;
    c.fillRect(0, 0, 1500, 650);
    oval(510, 310, 62, 62, "#fffde0");
    for (let i = 0; i < 12; i++) {
      const x = i * 144 - 60,
        y = 370 - rnd() * 180 + 165 * Math.exp(-((x - 510) ** 2) / 60000);
      const b = 548;
      poly(
        "#9396b2",
        x - 320,
        b,
        x - 49,
        y + 39,
        x,
        y,
        x + 100,
        y + 73,
        x + 360,
        b,
      );
      poly("#e5adb0", x, y, x - 320, b, x - 132, b, x + 11, y + 50);
      poly(
        "#fff3d9",
        x - 72,
        y + 62,
        x,
        y,
        x + 74,
        y + 57,
        x + 22,
        y + 38,
        x + 26,
        y + 66,
        x - 11,
        y + 31,
      );
    }
    function fir(x: number, y: number, h: number, col: string) {
      c.fillStyle = col;
      c.fillRect(x - h * 0.015, y - h * 0.7, h * 0.03, h * 0.7);
      for (let i = 0; i < 8; i++) {
        const a = y - h + i * h * 0.09,
          w = h * (0.045 + i * 0.018);
        poly(
          col,
          x,
          a,
          x + w,
          a + 0.21 * h,
          x,
          a + 0.17 * h,
          x - w,
          a + 0.22 * h,
        );
      }
    }
    for (let j = 0; j < 3; j++) {
      for (let x = 0; x < 1500; x += 3) {
        const y =
          400 +
          j * 72 +
          Math.sin(x * 0.01 + j) * 26 +
          Math.sin(x * 0.025) * 8 +
          110 * Math.sin(x * 0.002);
        const col = ["#7788a0", "#57869a", "#42727a"][j];
        if (y < 548 + j * 42) {
          c.fillStyle = col;
          c.fillRect(x, y, 4, 550 + j * 42 - y);
          fir(x, y + 4, 8 + rnd() * 20, col);
        }
      }
    }
    for (let i = 0; i < 760; i++) {
      const y = 551 + rnd() * 440,
        x = rnd() * 1500;
      oval(
        x,
        y,
        rnd() * 33,
        1 + rnd() * 2,
        Math.abs(x - 510) < rnd() * (y - 438) * 0.65
          ? "#ffe8a5dd"
          : "#faffef44",
      );
    }
    for (let i = 0; i < 7; i++) {
      const x = 705 + rnd() * 300,
        y = 150 + rnd() * 100;
      c.strokeStyle = "#56647c";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x - 12, y - 5);
      c.quadraticCurveTo(x, y, x, y + 4);
      c.quadraticCurveTo(x + 4, y - 3, x + 12, y - 6);
      c.stroke();
    }
    for (let i = 0; i < 130; i++) {
      const x = rnd() * 1500;
      fir(
        x,
        1040,
        (90 + 450 * Math.pow(Math.abs(x - 710) / 800, 2)) * (0.4 + rnd()),
        ["#275454", "#376666", "#4f8075"][i % 3],
      );
    }
    for (let i = 0; i < 19000; i++)
      oval(rnd() * 1500, rnd() * 1000, rnd() * 1.5, 1, "#ffffff18");
  });
}
export function rug() {
  return texture(1000, 700, (c) => {
    c.fillStyle = "#b45638";
    c.fillRect(0, 0, 1000, 700);
    c.strokeStyle = "#ffcc84";
    for (const n of [16, 29, 72, 83]) {
      c.lineWidth = n % 2 ? 4 : 8;
      c.strokeRect(n, n, 1000 - 2 * n, 700 - 2 * n);
    }
    for (let y = 50; y <= 650; y += 100)
      for (let x = 50; x <= 950; x += 100) {
        const small = y === 50 || y === 650 || x === 50 || x === 950;
        c.save();
        c.translate(x, y);
        c.rotate(Math.PI / 4);
        c.strokeStyle = small ? "#ffdb97" : "#e39054";
        c.lineWidth = 5;
        c.strokeRect(-10, -10, 20, 20);
        if (!small) c.strokeRect(-33, -33, 66, 66);
        c.restore();
      }
  });
}
