import { useEffect, useRef } from "react";

export interface LightningTrigger {
  id: number;
  x?: number;
  y?: number;
}

interface CosmicBackgroundProps {
  isWarping: boolean;
  lightningTrigger?: LightningTrigger | null;
}

interface Star {
  x: number;
  y: number;
  z: number;
  size: number;
  color: string;
}

interface Point {
  x: number;
  y: number;
}

interface LightningBolt {
  segments: Point[][];
  color: string;
  alpha: number;
  decay: number;
}

interface ShockRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

interface MoonAsteroid {
  x: number;
  y: number;
  z: number;
  startZ: number;
  vx: number;
  vy: number;
  baseRadius: number;
  rotation: number;
  rotationSpeed: number;
  sprite: HTMLCanvasElement;
  rimColor: string;
  dust: DustParticle[];
}

const STAR_COLORS = ["#ffffff", "#bae6fd", "#c4b5fd", "#fed7aa", "#67e8f9"];
const LIGHTNING_COLORS = ["#00e5ff", "#a855f7", "#38bdf8", "#f472b6"];
const ASTEROID_INTERVAL_MS = 15_000;
const FIRST_ASTEROID_DELAY_MS = 2_000;

function generateLightningPath(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  steps: number,
  jitter: number,
): Point[] {
  const points: Point[] = [{ x: startX, y: startY }];
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const baseX = startX + (endX - startX) * t;
    const baseY = startY + (endY - startY) * t;
    const offset = (Math.random() - 0.5) * jitter;
    const offsetY = (Math.random() - 0.5) * (jitter * 0.45);
    points.push({ x: baseX + offset, y: baseY + offsetY });
  }
  points.push({ x: endX, y: endY });
  return points;
}

function createLightningBolt(
  width: number,
  height: number,
  targetX?: number,
  targetY?: number,
): LightningBolt {
  const startX =
    targetX !== undefined
      ? Math.max(40, Math.min(width - 40, targetX + (Math.random() - 0.5) * 260))
      : Math.random() * width;
  const startY = 0;
  const endX =
    targetX !== undefined
      ? targetX
      : startX + (Math.random() - 0.5) * width * 0.45;
  const endY =
    targetY !== undefined ? targetY : height * (0.45 + Math.random() * 0.45);

  const mainTrunk = generateLightningPath(startX, startY, endX, endY, 15, 72);
  const segments: Point[][] = [mainTrunk];

  const branchCount = 2 + Math.floor(Math.random() * 3);
  for (let b = 0; b < branchCount; b += 1) {
    const originIdx = 2 + Math.floor(Math.random() * (mainTrunk.length - 4));
    const origin = mainTrunk[originIdx];
    const branchEndX = origin.x + (Math.random() - 0.5) * 220;
    const branchEndY = origin.y + 70 + Math.random() * 170;
    segments.push(
      generateLightningPath(origin.x, origin.y, branchEndX, branchEndY, 7, 38),
    );
  }

  return {
    segments,
    color:
      LIGHTNING_COLORS[Math.floor(Math.random() * LIGHTNING_COLORS.length)],
    alpha: 1,
    decay: 0.032 + Math.random() * 0.02,
  };
}

function createMoonAsteroidSprite(rimColor: string): HTMLCanvasElement {
  const size = 384;
  const half = size / 2;
  const radius = 152;
  const offscreen = document.createElement("canvas");
  offscreen.width = size;
  offscreen.height = size;
  const octx = offscreen.getContext("2d");
  if (!octx) return offscreen;

  const p1 = Math.random() * Math.PI * 2;
  const p2 = Math.random() * Math.PI * 2;
  const p3 = Math.random() * Math.PI * 2;
  const outlineSteps = 72;

  const traceSilhouette = () => {
    octx.beginPath();
    for (let i = 0; i <= outlineSteps; i += 1) {
      const theta = (i / outlineSteps) * Math.PI * 2;
      const bump =
        1 +
        Math.sin(theta * 3 + p1) * 0.022 +
        Math.sin(theta * 7 + p2) * 0.015 +
        Math.sin(theta * 13 + p3) * 0.008;
      const r = radius * bump;
      const px = half + Math.cos(theta) * r;
      const py = half + Math.sin(theta) * r;
      if (i === 0) octx.moveTo(px, py);
      else octx.lineTo(px, py);
    }
    octx.closePath();
  };

  octx.save();
  traceSilhouette();
  octx.clip();

  const baseGrad = octx.createRadialGradient(
    half - radius * 0.36,
    half - radius * 0.34,
    radius * 0.08,
    half + radius * 0.08,
    half + radius * 0.1,
    radius * 1.18,
  );
  baseGrad.addColorStop(0, "#eef2fa");
  baseGrad.addColorStop(0.28, "#c2cad8");
  baseGrad.addColorStop(0.58, "#7c8599");
  baseGrad.addColorStop(0.84, "#31394d");
  baseGrad.addColorStop(1, "#0d1220");
  octx.fillStyle = baseGrad;
  octx.fillRect(0, 0, size, size);

  const mareCount = 6 + Math.floor(Math.random() * 4);
  for (let i = 0; i < mareCount; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.random() * radius * 0.72;
    const mx = half + Math.cos(angle) * dist;
    const my = half + Math.sin(angle) * dist;
    const mr = 24 + Math.random() * 46;
    const mareGrad = octx.createRadialGradient(mx, my, mr * 0.15, mx, my, mr);
    mareGrad.addColorStop(0, "rgba(26, 33, 48, 0.38)");
    mareGrad.addColorStop(0.7, "rgba(38, 46, 64, 0.18)");
    mareGrad.addColorStop(1, "rgba(26, 33, 48, 0)");
    octx.fillStyle = mareGrad;
    octx.beginPath();
    octx.ellipse(
      mx,
      my,
      mr,
      mr * (0.65 + Math.random() * 0.45),
      Math.random() * Math.PI,
      0,
      Math.PI * 2,
    );
    octx.fill();
  }

  for (let i = 0; i < 280; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.sqrt(Math.random()) * radius;
    const gx = half + Math.cos(angle) * dist;
    const gy = half + Math.sin(angle) * dist;
    const gr = 0.7 + Math.random() * 2.1;
    const bright = Math.random() > 0.5;
    octx.fillStyle = bright
      ? `rgba(241, 245, 249, ${0.06 + Math.random() * 0.12})`
      : `rgba(15, 23, 42, ${0.08 + Math.random() * 0.16})`;
    octx.beginPath();
    octx.arc(gx, gy, gr, 0, Math.PI * 2);
    octx.fill();
  }

  const craterCount = 24 + Math.floor(Math.random() * 8);
  for (let i = 0; i < craterCount; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.sqrt(Math.random()) * radius * 0.84;
    const cx = half + Math.cos(angle) * dist;
    const cy = half + Math.sin(angle) * dist;
    const edgeFactor = Math.max(0.45, 1 - (dist / radius) * 0.52);
    const cr = i < 4 ? 18 + Math.random() * 22 : 5 + Math.random() * 14;

    octx.save();
    octx.translate(cx, cy);
    octx.rotate(angle);
    octx.scale(edgeFactor, 1);
    octx.rotate(-angle);

    octx.beginPath();
    octx.arc(0, 0, cr * 1.18, 0, Math.PI * 2);
    octx.strokeStyle = "rgba(226, 232, 240, 0.12)";
    octx.lineWidth = Math.max(1, cr * 0.12);
    octx.stroke();

    const bowlGrad = octx.createLinearGradient(-cr, -cr, cr, cr);
    bowlGrad.addColorStop(0, "rgba(10, 15, 28, 0.62)");
    bowlGrad.addColorStop(0.55, "rgba(51, 61, 82, 0.34)");
    bowlGrad.addColorStop(1, "rgba(226, 232, 240, 0.38)");
    octx.fillStyle = bowlGrad;
    octx.beginPath();
    octx.arc(0, 0, cr, 0, Math.PI * 2);
    octx.fill();

    octx.beginPath();
    octx.arc(0, 0, cr * 0.94, Math.PI * 0.05, Math.PI * 0.65);
    octx.strokeStyle = "rgba(248, 250, 252, 0.34)";
    octx.lineWidth = Math.max(0.8, cr * 0.08);
    octx.stroke();

    octx.restore();
  }

  const shadowGrad = octx.createRadialGradient(
    half - radius * 0.42,
    half - radius * 0.4,
    radius * 0.25,
    half,
    half,
    radius * 1.08,
  );
  shadowGrad.addColorStop(0, "rgba(255, 255, 255, 0.06)");
  shadowGrad.addColorStop(0.58, "rgba(15, 23, 42, 0.06)");
  shadowGrad.addColorStop(0.84, "rgba(4, 9, 22, 0.62)");
  shadowGrad.addColorStop(1, "rgba(2, 6, 18, 0.88)");
  octx.fillStyle = shadowGrad;
  octx.fillRect(0, 0, size, size);

  octx.strokeStyle = rimColor;
  octx.globalAlpha = 0.32;
  octx.lineWidth = 4;
  traceSilhouette();
  octx.stroke();

  octx.restore();
  return offscreen;
}

function createMoonAsteroid(width: number, height: number): MoonAsteroid {
  const quadrantAngles = [
    -Math.PI * 0.78,
    -Math.PI * 0.22,
    Math.PI * 0.76,
    Math.PI * 0.24,
  ];
  const baseAngle =
    quadrantAngles[Math.floor(Math.random() * quadrantAngles.length)] +
    (Math.random() - 0.5) * 0.28;

  const offsetScale = 0.22 + Math.random() * 0.14;
  const startX = Math.cos(baseAngle) * width * offsetScale;
  const startY = Math.sin(baseAngle) * height * offsetScale;
  const rimColors = ["#7dd3fc", "#c4b5fd", "#fdba74"];
  const rimColor = rimColors[Math.floor(Math.random() * rimColors.length)];

  return {
    x: startX,
    y: startY,
    z: 2100,
    startZ: 2100,
    vx: Math.cos(baseAngle) * (0.28 + Math.random() * 0.22),
    vy: Math.sin(baseAngle) * (0.22 + Math.random() * 0.18),
    baseRadius: 118 + Math.random() * 34,
    rotation: Math.random() * Math.PI * 2,
    rotationSpeed:
      (Math.random() > 0.5 ? 1 : -1) * (0.0022 + Math.random() * 0.0026),
    sprite: createMoonAsteroidSprite(rimColor),
    rimColor,
    dust: [],
  };
}

export function CosmicBackground({
  isWarping,
  lightningTrigger,
}: CosmicBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const warpingRef = useRef(isWarping);
  const boltsRef = useRef<LightningBolt[]>([]);
  const ringsRef = useRef<ShockRing[]>([]);
  const asteroidsRef = useRef<MoonAsteroid[]>([]);
  const flashAlphaRef = useRef(0);

  useEffect(() => {
    warpingRef.current = isWarping;
  }, [isWarping]);

  useEffect(() => {
    if (!lightningTrigger) return;
    const width = window.innerWidth;
    const height = window.innerHeight;
    const tx = lightningTrigger.x;
    const ty = lightningTrigger.y;

    boltsRef.current.push(createLightningBolt(width, height, tx, ty));
    flashAlphaRef.current = Math.min(0.28, flashAlphaRef.current + 0.22);

    if (tx !== undefined && ty !== undefined) {
      ringsRef.current.push({
        x: tx,
        y: ty,
        radius: 12,
        maxRadius: 210,
        alpha: 0.9,
        color: "#00e5ff",
      });
    }
  }, [lightningTrigger]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);
    const startNow = performance.now();
    let nextAutoLightningAt = startNow + 2600 + Math.random() * 3500;
    let nextAsteroidAt = startNow + FIRST_ASTEROID_DELAY_MS;

    const starCount = 150;
    const stars: Star[] = Array.from({ length: starCount }, () => ({
      x: (Math.random() - 0.5) * width * 1.4,
      y: (Math.random() - 0.5) * height * 1.4,
      z: Math.random() * width,
      size: Math.random() * 1.6 + 0.5,
      color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)],
    }));

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", handleResize);

    const render = (now: number) => {
      const speed = warpingRef.current ? 16 : 1.1;
      ctx.clearRect(0, 0, width, height);

      if (now >= nextAsteroidAt) {
        asteroidsRef.current.push(createMoonAsteroid(width, height));
        nextAsteroidAt = now + ASTEROID_INTERVAL_MS;
      }

      if (now >= nextAutoLightningAt) {
        boltsRef.current.push(createLightningBolt(width, height));
        flashAlphaRef.current = Math.min(0.2, flashAlphaRef.current + 0.14);
        const interval = warpingRef.current
          ? 1200 + Math.random() * 1800
          : 4200 + Math.random() * 5200;
        nextAutoLightningAt = now + interval;
      }

      if (flashAlphaRef.current > 0.005) {
        ctx.fillStyle = `rgba(125, 211, 252, ${flashAlphaRef.current})`;
        ctx.fillRect(0, 0, width, height);
        flashAlphaRef.current *= 0.86;
      } else {
        flashAlphaRef.current = 0;
      }

      const cx = width / 2;
      const cy = height / 2;

      for (const star of stars) {
        const prevZ = star.z;
        star.z -= speed;
        if (star.z <= 1) {
          star.x = (Math.random() - 0.5) * width * 1.4;
          star.y = (Math.random() - 0.5) * height * 1.4;
          star.z = width;
          continue;
        }

        const k = 320 / star.z;
        const px = star.x * k + cx;
        const py = star.y * k + cy;

        if (px < -20 || px > width + 20 || py < -20 || py > height + 20) {
          continue;
        }

        const alpha = Math.min(1, (1 - star.z / width) * 1.15);

        if (warpingRef.current) {
          const prevK = 320 / prevZ;
          const prevX = star.x * prevK + cx;
          const prevY = star.y * prevK + cy;
          ctx.beginPath();
          ctx.strokeStyle = star.color;
          ctx.globalAlpha = alpha * 0.85;
          ctx.lineWidth = Math.max(1, star.size * 0.9);
          ctx.moveTo(prevX, prevY);
          ctx.lineTo(px, py);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.fillStyle = star.color;
          ctx.globalAlpha = alpha;
          const radius = Math.max(0.6, (1 - star.z / width) * star.size * 1.6);
          ctx.arc(px, py, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      asteroidsRef.current.sort((a, b) => b.z - a.z);
      for (let i = asteroidsRef.current.length - 1; i >= 0; i -= 1) {
        const asteroid = asteroidsRef.current[i];
        const approachSpeed = warpingRef.current ? 11.5 : 3.6;
        asteroid.z -= approachSpeed;
        asteroid.x += asteroid.vx;
        asteroid.y += asteroid.vy;
        asteroid.rotation += asteroid.rotationSpeed;

        if (asteroid.z <= 95) {
          asteroidsRef.current.splice(i, 1);
          continue;
        }

        const perspective = 360 / asteroid.z;
        const screenX = asteroid.x * perspective + cx;
        const screenY = asteroid.y * perspective + cy;
        const drawRadius = asteroid.baseRadius * perspective;

        if (
          screenX + drawRadius < -160 ||
          screenX - drawRadius > width + 160 ||
          screenY + drawRadius < -160 ||
          screenY - drawRadius > height + 160
        ) {
          asteroidsRef.current.splice(i, 1);
          continue;
        }

        const fadeIn = Math.min(1, (asteroid.startZ - asteroid.z) / 360);
        const fadeOut = asteroid.z < 180 ? (asteroid.z - 95) / 85 : 1;
        const alpha = Math.max(0, Math.min(0.95, fadeIn * fadeOut));

        if (drawRadius > 32 && Math.random() < 0.42) {
          const dustAngle = Math.random() * Math.PI * 2;
          asteroid.dust.push({
            x: screenX + Math.cos(dustAngle) * drawRadius * 0.72,
            y: screenY + Math.sin(dustAngle) * drawRadius * 0.72,
            vx: (Math.random() - 0.5) * 0.9,
            vy: (Math.random() - 0.5) * 0.9,
            size: 1 + Math.random() * 2.2,
            alpha: 0.45 * alpha,
          });
        }

        for (let d = asteroid.dust.length - 1; d >= 0; d -= 1) {
          const dust = asteroid.dust[d];
          dust.x += dust.vx;
          dust.y += dust.vy;
          dust.alpha *= 0.94;
          if (dust.alpha < 0.02) {
            asteroid.dust.splice(d, 1);
            continue;
          }
          ctx.beginPath();
          ctx.fillStyle = "#e2e8f0";
          ctx.globalAlpha = dust.alpha;
          ctx.arc(dust.x, dust.y, dust.size, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.save();
        ctx.translate(screenX, screenY);

        const haloGrad = ctx.createRadialGradient(
          -drawRadius * 0.22,
          -drawRadius * 0.22,
          drawRadius * 0.55,
          0,
          0,
          drawRadius * 1.45,
        );
        haloGrad.addColorStop(0, "rgba(226, 232, 240, 0.16)");
        haloGrad.addColorStop(0.55, "rgba(56, 189, 248, 0.07)");
        haloGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.globalAlpha = alpha;
        ctx.fillStyle = haloGrad;
        ctx.beginPath();
        ctx.arc(0, 0, drawRadius * 1.45, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(asteroid.rotation);
        const spriteDrawSize = drawRadius * (384 / 152);
        ctx.drawImage(
          asteroid.sprite,
          -spriteDrawSize / 2,
          -spriteDrawSize / 2,
          spriteDrawSize,
          spriteDrawSize,
        );
        ctx.restore();
      }

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (let i = boltsRef.current.length - 1; i >= 0; i -= 1) {
        const bolt = boltsRef.current[i];

        bolt.segments.forEach((segment, segIdx) => {
          if (segment.length < 2) return;
          const isMain = segIdx === 0;

          ctx.beginPath();
          ctx.moveTo(segment[0].x, segment[0].y);
          for (let p = 1; p < segment.length; p += 1) {
            ctx.lineTo(segment[p].x, segment[p].y);
          }
          ctx.globalAlpha = bolt.alpha * 0.7;
          ctx.strokeStyle = bolt.color;
          ctx.shadowColor = bolt.color;
          ctx.shadowBlur = isMain ? 24 : 12;
          ctx.lineWidth = isMain ? 4.5 : 2.2;
          ctx.stroke();

          ctx.globalAlpha = bolt.alpha;
          ctx.strokeStyle = "#ffffff";
          ctx.shadowBlur = 8;
          ctx.lineWidth = isMain ? 1.8 : 0.9;
          ctx.stroke();
        });

        bolt.alpha -= bolt.decay;
        if (bolt.alpha <= 0) {
          boltsRef.current.splice(i, 1);
        }
      }
      ctx.restore();

      ctx.save();
      for (let i = ringsRef.current.length - 1; i >= 0; i -= 1) {
        const ring = ringsRef.current[i];
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
        ctx.strokeStyle = ring.color;
        ctx.shadowColor = ring.color;
        ctx.shadowBlur = 18;
        ctx.globalAlpha = ring.alpha;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ring.radius += 11;
        ring.alpha *= 0.88;
        if (ring.radius >= ring.maxRadius || ring.alpha <= 0.02) {
          ringsRef.current.splice(i, 1);
        }
      }
      ctx.restore();

      ctx.globalAlpha = 1;
      animationFrameId = window.requestAnimationFrame(render);
    };

    animationFrameId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animationFrameId);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  return (
    <div className={`cosmic-bg ${isWarping ? "warping" : ""}`} aria-hidden="true">
      <div className="nebula-layer nebula-cyan" />
      <div className="nebula-layer nebula-purple" />
      <div className="nebula-layer nebula-amber" />
      <canvas ref={canvasRef} className="starfield-canvas" />
    </div>
  );
}
