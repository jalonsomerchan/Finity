import { useEffect, useRef } from "react";
export function Sky() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    function draw() {
      const canvas = ref.current!,
        ctx = canvas.getContext("2d")!,
        w = innerWidth,
        h = innerHeight,
        k = Math.min(devicePixelRatio, 2);
      canvas.width = w * k;
      canvas.height = h * k;
      ctx.scale(k, k);
      let seed = 92;
      const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
      function glow(x: number, y: number, r: number, c: string) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, c);
        g.addColorStop(1, "transparent");
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      for (let i = 0; i < (w * h) / 3400; i++) {
        const x = w * rand(),
          y = h * rand() * 0.84,
          r = 0.3 + rand() ** 5 * 1.35;
        ctx.fillStyle = "rgba(194,228,255," + (0.18 + rand() * 0.66) + ")";
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 7);
        ctx.fill();
        if (r > 1.45) {
          ctx.fillRect(x - 0.4, y - 4, 0.8, 8);
          ctx.fillRect(x - 4, y - 0.4, 8, 0.8);
          glow(x, y, 11, "#70ceff66");
        }
      }
      const x = w * 0.815,
        y = h * (w < 740 ? 0.115 : 0.265),
        r = Math.min(w * 0.03, 33);
      glow(x, y, r * 4, "#67caff40");
      ctx.fillStyle = "#caeeff";
      ctx.beginPath();
      ctx.arc(x, y, r, 0.05, 4.25);
      ctx.bezierCurveTo(
        x - r * 0.68,
        y + r * 0.24,
        x + r * 0.35,
        y + r * 0.68,
        x + r * Math.cos(0.05),
        y + r * Math.sin(0.05),
      );
      ctx.fill();
      for (const [a, b] of [
        [0.155, 0.32],
        [0.72, 0.13],
        [0.93, 0.48],
      ]) {
        const x = w * a,
          y = h * b,
          g = ctx.createLinearGradient(x, y, x + 95, y - 45);
        g.addColorStop(0, "#bdeaff");
        g.addColorStop(1, "transparent");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 95, y - 45);
        ctx.lineTo(x + 4, y);
        ctx.fill();
      }
      const layers = [
        [
          0.49, 0.57, 0.45, 0.56, 0.63, 0.69, 0.66, 0.55, 0.49, 0.59, 0.51,
          0.44, 0.53,
        ],
        [
          0.55, 0.64, 0.59, 0.66, 0.73, 0.77, 0.71, 0.65, 0.59, 0.66, 0.55,
          0.61, 0.54,
        ],
        [
          0.64, 0.69, 0.74, 0.71, 0.78, 0.85, 0.82, 0.77, 0.75, 0.7, 0.67, 0.61,
          0.65,
        ],
        [
          0.73, 0.78, 0.8, 0.86, 0.89, 0.92, 0.89, 0.84, 0.83, 0.76, 0.74, 0.71,
          0.68,
        ],
        [
          0.84, 0.87, 0.91, 0.94, 0.97, 0.99, 0.97, 0.93, 0.91, 0.87, 0.84,
          0.83, 0.78,
        ],
      ];
      layers.forEach((pts, l) => {
        const g = ctx.createLinearGradient(0, 0.52 * h, 0, h);
        g.addColorStop(
          0,
          ["#284484", "#1d3874", "#142c5b", "#0a1e45", "#071530"][l],
        );
        g.addColorStop(
          1,
          ["#5687ac", "#467da0", "#265178", "#102949", "#050d24"][l],
        );
        ctx.fillStyle = g;
        let jitter = 0;
        for (let x = 0; x < w; x++) {
          const f = (x / w) * 12,
            i = Math.floor(f);
          jitter = jitter * 0.95 + rand() * 3 - 1.5;
          const y =
            h * (pts[i] + (pts[i + 1] - pts[i]) * (f - i)) +
            jitter +
            4 * Math.sin(x / 17);
          ctx.fillRect(x, y, 1.2, h);
          if (l >= 2 && rand() < 0.22) {
            const size =
              (0.08 + rand() ** 3) * h * [0, 0, 0.029, 0.065, 0.14][l];
            ctx.beginPath();
            ctx.moveTo(x, y - size);
            for (const s of [-1, 1]) {
              ctx.moveTo(x, y - size);
              for (let j = 1; j <= 14; j++) {
                ctx.lineTo(
                  x + s * j * size * (0.009 + 0.009 * rand()),
                  y - size + (j * size) / 13,
                );
                ctx.lineTo(
                  x + s * j * size * 0.006,
                  y - size + (j * size) / 14,
                );
              }
              ctx.lineTo(x, y + 5);
              ctx.closePath();
            }
            ctx.fill();
          }
        }
      });
    }
    draw();
    addEventListener("resize", draw);
    return () => removeEventListener("resize", draw);
  }, []);
  return <canvas ref={ref} />;
}
