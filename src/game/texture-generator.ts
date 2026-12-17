import type Phaser from 'phaser';
import { TARGETS } from '../data/targets';

/**
 * Generates crisp, high-contrast 2D arcade vector sprites onto Phaser canvas textures
 * for all 33 configured targets across the 5 modes. Zero external URLs, instant load.
 */
export function registerTargetTextures(scene: Phaser.Scene): void {
  const size = 96;
  const spriteCanvas = document.createElement('canvas');
  spriteCanvas.width = size;
  spriteCanvas.height = size;
  const spriteCtx = spriteCanvas.getContext('2d');

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = size;
  maskCanvas.height = size;
  const maskCtx = maskCanvas.getContext('2d');

  for (const target of TARGETS) {
    if (scene.textures.exists(target.assetKey)) continue;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    if (spriteCtx && maskCtx) {
      spriteCtx.clearRect(0, 0, size, size);
      spriteCtx.save();
      spriteCtx.translate(size / 2, size / 2);
      drawTargetIllustration(spriteCtx, target.targetId);
      spriteCtx.restore();

      // Build opaque dark silhouette mask tracing exact vector contours
      maskCtx.globalCompositeOperation = 'source-over';
      maskCtx.clearRect(0, 0, size, size);
      maskCtx.drawImage(spriteCanvas, 0, 0);
      maskCtx.globalCompositeOperation = 'source-in';
      maskCtx.fillStyle = '#080E1A';
      maskCtx.fillRect(0, 0, size, size);
      maskCtx.globalCompositeOperation = 'source-over';

      // Subtle contrast aura for dark-toned targets against night/twilight skies
      ctx.save();
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, 41, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(248, 250, 252, 0.14)';
      ctx.fill();
      ctx.restore();

      // Crisp 8-point radial dark silhouette rim (3px contour)
      const rimRadius = 3;
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        ctx.drawImage(
          maskCanvas,
          Math.round(Math.cos(ang) * rimRadius),
          Math.round(Math.sin(ang) * rimRadius)
        );
      }

      // Draw crisp foreground target artwork directly over the dark silhouette contour
      ctx.drawImage(spriteCanvas, 0, 0);
    } else {
      ctx.save();
      ctx.translate(size / 2, size / 2);
      drawTargetIllustration(ctx, target.targetId);
      ctx.restore();
    }

    scene.textures.addCanvas(target.assetKey, canvas);
  }
}

function strokeAndFill(
  ctx: CanvasRenderingContext2D,
  fill: string,
  stroke = '#111827',
  lineWidth = 3
): void {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function drawEye(ctx: CanvasRenderingContext2D, x: number, y: number, r = 3.2): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
}

function drawTargetIllustration(ctx: CanvasRenderingContext2D, targetId: string): void {
  switch (targetId) {
    // ──────── HERBIVORES ────────
    case 'deer': {
      // Antlers
      ctx.strokeStyle = '#5C3A21';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(8, -14); ctx.lineTo(14, -32); ctx.lineTo(22, -36);
      ctx.moveTo(14, -26); ctx.lineTo(6, -34);
      ctx.moveTo(16, -12); ctx.lineTo(24, -28); ctx.lineTo(31, -30);
      ctx.stroke();
      // Body + Head
      ctx.beginPath();
      ctx.ellipse(-6, 10, 22, 13, 0, 0, Math.PI * 2);
      strokeAndFill(ctx, '#C68B59');
      ctx.beginPath();
      ctx.ellipse(14, -6, 13, 10, -0.2, 0, Math.PI * 2);
      strokeAndFill(ctx, '#D49A6A');
      drawEye(ctx, 18, -8);
      break;
    }
    case 'elephant': {
      // Big ear
      ctx.beginPath();
      ctx.ellipse(-2, -2, 16, 20, -0.2, 0, Math.PI * 2);
      strokeAndFill(ctx, '#7C8798');
      // Body & head
      ctx.beginPath();
      ctx.ellipse(-10, 8, 22, 18, 0, 0, Math.PI * 2);
      strokeAndFill(ctx, '#94A3B8');
      ctx.beginPath();
      ctx.arc(14, -2, 15, 0, Math.PI * 2);
      strokeAndFill(ctx, '#94A3B8');
      // Trunk
      ctx.beginPath();
      ctx.moveTo(26, -2);
      ctx.quadraticCurveTo(38, 8, 30, 22);
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#94A3B8';
      ctx.stroke();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#111827';
      ctx.stroke();
      // Tusk
      ctx.beginPath();
      ctx.moveTo(22, 7); ctx.lineTo(34, 12); ctx.lineTo(22, 13); ctx.closePath();
      strokeAndFill(ctx, '#FEF3C7', '#111827', 2);
      drawEye(ctx, 17, -6);
      break;
    }
    case 'giraffe': {
      // Neck
      ctx.beginPath();
      ctx.moveTo(-4, 14); ctx.lineTo(10, -24); ctx.lineTo(20, -20); ctx.lineTo(8, 16);
      ctx.closePath();
      strokeAndFill(ctx, '#FBBF24');
      // Body
      ctx.beginPath();
      ctx.ellipse(-10, 14, 18, 12, 0, 0, Math.PI * 2);
      strokeAndFill(ctx, '#FBBF24');
      // Spots
      ctx.fillStyle = '#92400E';
      [[-14, 12], [-4, 16], [4, 2], [9, -10]].forEach(([sx, sy]) => {
        ctx.beginPath(); ctx.arc(sx, sy, 3.6, 0, Math.PI * 2); ctx.fill();
      });
      // Head
      ctx.beginPath();
      ctx.ellipse(18, -24, 11, 7, 0.2, 0, Math.PI * 2);
      strokeAndFill(ctx, '#FDE047');
      drawEye(ctx, 20, -25, 2.5);
      break;
    }
    case 'zebra': {
      ctx.beginPath();
      ctx.ellipse(-6, 8, 22, 14, 0, 0, Math.PI * 2);
      strokeAndFill(ctx, '#F8FAFC');
      // Stripes
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 3.5;
      [-16, -8, 0, 6].forEach((sx) => {
        ctx.beginPath(); ctx.moveTo(sx, -4); ctx.lineTo(sx - 3, 20); ctx.stroke();
      });
      // Head
      ctx.beginPath();
      ctx.ellipse(16, -8, 13, 9, -0.25, 0, Math.PI * 2);
      strokeAndFill(ctx, '#F8FAFC');
      drawEye(ctx, 19, -10);
      break;
    }
    case 'rabbit': {
      // Tall ears
      ctx.beginPath();
      ctx.ellipse(-4, -22, 5, 14, -0.15, 0, Math.PI * 2);
      strokeAndFill(ctx, '#E2E8F0');
      ctx.beginPath();
      ctx.ellipse(8, -22, 5, 14, 0.2, 0, Math.PI * 2);
      strokeAndFill(ctx, '#E2E8F0');
      // Fluffy tail
      ctx.beginPath(); ctx.arc(-20, 12, 7, 0, Math.PI * 2); strokeAndFill(ctx, '#FFFFFF');
      // Body & head
      ctx.beginPath(); ctx.ellipse(-4, 10, 17, 13, 0, 0, Math.PI * 2); strokeAndFill(ctx, '#F1F5F9');
      ctx.beginPath(); ctx.arc(12, -2, 11, 0, Math.PI * 2); strokeAndFill(ctx, '#F8FAFC');
      drawEye(ctx, 15, -4);
      break;
    }
    case 'buffalo': {
      ctx.beginPath();
      ctx.ellipse(-6, 6, 24, 17, 0, 0, Math.PI * 2);
      strokeAndFill(ctx, '#47362B');
      ctx.beginPath();
      ctx.arc(16, 2, 14, 0, Math.PI * 2);
      strokeAndFill(ctx, '#33251D');
      // Curved horns
      ctx.strokeStyle = '#E5E7EB';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(16, -12, 13, 0.2, Math.PI - 0.2, false);
      ctx.stroke();
      drawEye(ctx, 20, 0);
      break;
    }
    case 'cow': {
      ctx.beginPath();
      ctx.ellipse(-6, 8, 24, 16, 0, 0, Math.PI * 2);
      strokeAndFill(ctx, '#F8FAFC');
      // Dairy spots
      ctx.fillStyle = '#1E293B';
      [[-14, 6], [-2, 14], [-6, -2]].forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.arc(sx, sy, 5.2, 0, Math.PI * 2);
        ctx.fill();
      });
      // Horns
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(10, -14); ctx.lineTo(6, -22);
      ctx.moveTo(22, -14); ctx.lineTo(26, -22);
      ctx.stroke();
      // Head + pink muzzle
      ctx.beginPath();
      ctx.arc(16, -2, 13, 0, Math.PI * 2);
      strokeAndFill(ctx, '#F8FAFC');
      ctx.beginPath();
      ctx.ellipse(22, 4, 8, 6, 0, 0, Math.PI * 2);
      strokeAndFill(ctx, '#FDA4AF', '#111827', 2);
      drawEye(ctx, 17, -6);
      break;
    }

    // ──────── CARNIVORES ────────
    case 'lion': {
      // Mane
      ctx.beginPath();
      ctx.arc(10, -2, 20, 0, Math.PI * 2);
      strokeAndFill(ctx, '#B45309');
      // Body
      ctx.beginPath();
      ctx.ellipse(-12, 10, 20, 13, 0, 0, Math.PI * 2);
      strokeAndFill(ctx, '#F59E0B');
      // Face
      ctx.beginPath();
      ctx.arc(12, -2, 13, 0, Math.PI * 2);
      strokeAndFill(ctx, '#FBBF24');
      drawEye(ctx, 16, -5);
      break;
    }
    case 'tiger': {
      ctx.beginPath();
      ctx.ellipse(-6, 8, 22, 13, 0, 0, Math.PI * 2);
      strokeAndFill(ctx, '#F97316');
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 3;
      [-16, -6, 4].forEach((sx) => {
        ctx.beginPath(); ctx.moveTo(sx, -3); ctx.lineTo(sx - 2, 18); ctx.stroke();
      });
      ctx.beginPath();
      ctx.arc(16, -4, 13, 0, Math.PI * 2);
      strokeAndFill(ctx, '#FB923C');
      drawEye(ctx, 20, -6);
      break;
    }
    case 'wolf': {
      // Ears
      ctx.beginPath(); ctx.moveTo(6, -14); ctx.lineTo(10, -28); ctx.lineTo(18, -14); ctx.closePath();
      strokeAndFill(ctx, '#64748B');
      // Body
      ctx.beginPath(); ctx.ellipse(-8, 10, 21, 12, 0, 0, Math.PI * 2);
      strokeAndFill(ctx, '#64748B');
      // Head + snout
      ctx.beginPath(); ctx.ellipse(14, -4, 14, 10, 0, 0, Math.PI * 2);
      strokeAndFill(ctx, '#94A3B8');
      ctx.beginPath(); ctx.moveTo(24, -4); ctx.lineTo(35, 0); ctx.lineTo(24, 5); ctx.closePath();
      strokeAndFill(ctx, '#CBD5E1');
      drawEye(ctx, 18, -7);
      break;
    }
    case 'fox': {
      // Bushy tail
      ctx.beginPath(); ctx.ellipse(-24, 8, 13, 7, -0.4, 0, Math.PI * 2);
      strokeAndFill(ctx, '#EA580C');
      // Ears
      ctx.beginPath(); ctx.moveTo(4, -12); ctx.lineTo(8, -28); ctx.lineTo(16, -12); ctx.closePath();
      strokeAndFill(ctx, '#EA580C');
      // Body & head
      ctx.beginPath(); ctx.ellipse(-4, 10, 17, 11, 0, 0, Math.PI * 2);
      strokeAndFill(ctx, '#F97316');
      ctx.beginPath(); ctx.ellipse(14, -2, 13, 9, 0.1, 0, Math.PI * 2);
      strokeAndFill(ctx, '#FB923C');
      drawEye(ctx, 18, -4);
      break;
    }
    case 'crocodile': {
      ctx.beginPath();
      ctx.ellipse(-6, 6, 28, 11, 0, 0, Math.PI * 2);
      strokeAndFill(ctx, '#15803D');
      // Snout
      ctx.beginPath();
      ctx.roundRect(10, -2, 24, 12, 5);
      strokeAndFill(ctx, '#22C55E');
      // Ridge bumps
      ctx.fillStyle = '#166534';
      [-22, -12, -2].forEach((bx) => {
        ctx.beginPath(); ctx.arc(bx, -5, 4, Math.PI, 0); ctx.fill();
      });
      drawEye(ctx, 14, -4);
      break;
    }
    case 'eagle': {
      // Swept wings
      ctx.beginPath();
      ctx.moveTo(-34, -12); ctx.quadraticCurveTo(-8, -28, 8, -4);
      ctx.quadraticCurveTo(-8, 14, -34, -12);
      strokeAndFill(ctx, '#78350F');
      ctx.beginPath();
      ctx.ellipse(-2, 6, 18, 11, 0.1, 0, Math.PI * 2);
      strokeAndFill(ctx, '#92400E');
      // White head + golden beak
      ctx.beginPath(); ctx.arc(16, -4, 11, 0, Math.PI * 2);
      strokeAndFill(ctx, '#F8FAFC');
      ctx.beginPath(); ctx.moveTo(25, -5); ctx.lineTo(36, 0); ctx.lineTo(25, 4); ctx.closePath();
      strokeAndFill(ctx, '#FACC15');
      drawEye(ctx, 19, -6, 2.8);
      break;
    }
    case 'shark': {
      // Dorsal & tail fins
      ctx.beginPath();
      ctx.moveTo(-4, -8); ctx.lineTo(-10, -28); ctx.lineTo(8, -10); ctx.closePath();
      strokeAndFill(ctx, '#475569');
      ctx.beginPath();
      ctx.moveTo(-26, 2); ctx.lineTo(-36, -12); ctx.lineTo(-34, 14); ctx.closePath();
      strokeAndFill(ctx, '#475569');
      // Torpedo body
      ctx.beginPath();
      ctx.ellipse(2, 2, 28, 13, 0, 0, Math.PI * 2);
      strokeAndFill(ctx, '#64748B');
      // Pale belly
      ctx.beginPath();
      ctx.ellipse(4, 8, 22, 6, 0, 0, Math.PI);
      ctx.fillStyle = '#E2E8F0';
      ctx.fill();
      drawEye(ctx, 20, -2, 2.8);
      break;
    }

    // ──────── OMNIVORES ────────
    case 'bear': {
      ctx.beginPath(); ctx.arc(6, -18, 7, 0, Math.PI * 2); strokeAndFill(ctx, '#5C3A21');
      ctx.beginPath(); ctx.arc(20, -16, 7, 0, Math.PI * 2); strokeAndFill(ctx, '#5C3A21');
      ctx.beginPath(); ctx.ellipse(-8, 8, 24, 18, 0, 0, Math.PI * 2); strokeAndFill(ctx, '#6F4E37');
      ctx.beginPath(); ctx.arc(14, -2, 15, 0, Math.PI * 2); strokeAndFill(ctx, '#7C5438');
      ctx.beginPath(); ctx.ellipse(22, 3, 7, 5, 0, 0, Math.PI * 2); strokeAndFill(ctx, '#C69C6D', '#111827', 2);
      drawEye(ctx, 16, -6);
      break;
    }
    case 'monkey': {
      // Curled tail
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(-24, 2, 10, 0, Math.PI * 1.6); ctx.stroke();
      // Body & head
      ctx.beginPath(); ctx.ellipse(-4, 10, 16, 13, 0, 0, Math.PI * 2); strokeAndFill(ctx, '#92400E');
      ctx.beginPath(); ctx.arc(12, -6, 13, 0, Math.PI * 2); strokeAndFill(ctx, '#B45309');
      ctx.beginPath(); ctx.ellipse(15, -3, 9, 8, 0, 0, Math.PI * 2); strokeAndFill(ctx, '#FDE68A', '#111827', 2);
      drawEye(ctx, 16, -6, 2.6);
      break;
    }
    case 'raccoon': {
      // Ringed tail
      ctx.beginPath(); ctx.ellipse(-24, 10, 14, 7, -0.25, 0, Math.PI * 2); strokeAndFill(ctx, '#94A3B8');
      ctx.beginPath(); ctx.ellipse(-4, 8, 18, 13, 0, 0, Math.PI * 2); strokeAndFill(ctx, '#64748B');
      ctx.beginPath(); ctx.arc(14, -4, 13, 0, Math.PI * 2); strokeAndFill(ctx, '#CBD5E1');
      // Dark eye mask
      ctx.beginPath(); ctx.ellipse(16, -5, 9, 5, 0, 0, Math.PI * 2); ctx.fillStyle = '#0F172A'; ctx.fill();
      ctx.beginPath(); ctx.arc(18, -5, 2.2, 0, Math.PI * 2); ctx.fillStyle = '#FFFFFF'; ctx.fill();
      break;
    }
    case 'wild-boar': {
      ctx.beginPath(); ctx.ellipse(-4, 6, 23, 16, 0, 0, Math.PI * 2); strokeAndFill(ctx, '#57534E');
      ctx.beginPath(); ctx.ellipse(18, 4, 13, 11, 0, 0, Math.PI * 2); strokeAndFill(ctx, '#44403C');
      // Curved tusk
      ctx.beginPath(); ctx.moveTo(26, 8); ctx.quadraticCurveTo(36, 4, 32, -4);
      ctx.lineWidth = 4; ctx.strokeStyle = '#FEF3C7'; ctx.stroke();
      drawEye(ctx, 20, -1);
      break;
    }
    case 'crow': {
      ctx.beginPath();
      ctx.moveTo(-30, -10); ctx.quadraticCurveTo(-4, -24, 10, -2); ctx.quadraticCurveTo(-8, 12, -30, -10);
      strokeAndFill(ctx, '#1E293B');
      ctx.beginPath(); ctx.ellipse(-2, 6, 16, 10, 0, 0, Math.PI * 2); strokeAndFill(ctx, '#0F172A');
      ctx.beginPath(); ctx.arc(14, -4, 10, 0, Math.PI * 2); strokeAndFill(ctx, '#1E293B');
      ctx.beginPath(); ctx.moveTo(23, -5); ctx.lineTo(35, -1); ctx.lineTo(23, 3); ctx.closePath();
      strokeAndFill(ctx, '#64748B');
      ctx.beginPath(); ctx.arc(17, -6, 2.5, 0, Math.PI * 2); ctx.fillStyle = '#FACC15'; ctx.fill();
      break;
    }

    // ──────── FRUITS ────────
    case 'apple': {
      ctx.beginPath(); ctx.arc(0, 4, 22, 0, Math.PI * 2); strokeAndFill(ctx, '#EF4444');
      // Leaf
      ctx.beginPath(); ctx.ellipse(8, -20, 9, 4.5, -0.45, 0, Math.PI * 2); strokeAndFill(ctx, '#22C55E', '#111827', 2);
      // Gloss
      ctx.beginPath(); ctx.ellipse(-8, -4, 4, 9, 0.3, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fill();
      break;
    }
    case 'banana': {
      ctx.beginPath();
      ctx.moveTo(-24, -10);
      ctx.quadraticCurveTo(0, 28, 28, -6);
      ctx.quadraticCurveTo(4, 10, -24, -10);
      ctx.closePath();
      strokeAndFill(ctx, '#FACC15');
      break;
    }
    case 'orange': {
      ctx.beginPath(); ctx.arc(0, 2, 23, 0, Math.PI * 2); strokeAndFill(ctx, '#F97316');
      ctx.beginPath(); ctx.ellipse(6, -22, 8, 4, -0.35, 0, Math.PI * 2); strokeAndFill(ctx, '#16A34A', '#111827', 2);
      ctx.beginPath(); ctx.arc(-8, -6, 5, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.fill();
      break;
    }
    case 'watermelon': {
      ctx.beginPath(); ctx.ellipse(0, 2, 30, 22, 0, 0, Math.PI * 2); strokeAndFill(ctx, '#16A34A');
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 4;
      [-14, 0, 14].forEach((sx) => {
        ctx.beginPath(); ctx.moveTo(sx, -18); ctx.quadraticCurveTo(sx + 5, 2, sx, 22); ctx.stroke();
      });
      break;
    }
    case 'pineapple': {
      // Spiky crown
      ctx.beginPath();
      ctx.moveTo(-10, -14); ctx.lineTo(-14, -34); ctx.lineTo(-3, -22);
      ctx.lineTo(0, -38); ctx.lineTo(4, -22); ctx.lineTo(15, -34); ctx.lineTo(10, -14);
      ctx.closePath();
      strokeAndFill(ctx, '#16A34A');
      // Body
      ctx.beginPath(); ctx.ellipse(0, 8, 19, 23, 0, 0, Math.PI * 2); strokeAndFill(ctx, '#EAB308');
      break;
    }
    case 'strawberry': {
      ctx.beginPath();
      ctx.moveTo(0, 24);
      ctx.bezierCurveTo(22, 10, 22, -14, 0, -16);
      ctx.bezierCurveTo(-22, -14, -22, 10, 0, 24);
      strokeAndFill(ctx, '#F43F5E');
      ctx.beginPath(); ctx.ellipse(0, -16, 12, 5, 0, 0, Math.PI * 2); strokeAndFill(ctx, '#22C55E', '#111827', 2);
      ctx.fillStyle = '#FEF08A';
      [[-6, -4], [6, -4], [0, 4], [-5, 10], [5, 10]].forEach(([sx, sy]) => {
        ctx.beginPath(); ctx.arc(sx, sy, 1.8, 0, Math.PI * 2); ctx.fill();
      });
      break;
    }
    case 'grapes': {
      const pts = [[-10, -8], [0, -8], [10, -8], [-6, 2], [6, 2], [0, 12], [-10, 12], [10, 12], [0, 21]];
      pts.forEach(([gx, gy]) => {
        ctx.beginPath(); ctx.arc(gx, gy, 8, 0, Math.PI * 2); strokeAndFill(ctx, '#9333EA', '#111827', 2.2);
      });
      ctx.beginPath(); ctx.ellipse(6, -20, 8, 4, -0.3, 0, Math.PI * 2); strokeAndFill(ctx, '#22C55E', '#111827', 2);
      break;
    }
    case 'mango': {
      ctx.beginPath(); ctx.ellipse(0, 2, 24, 17, -0.35, 0, Math.PI * 2); strokeAndFill(ctx, '#FB923C');
      ctx.beginPath(); ctx.ellipse(5, -4, 14, 9, -0.35, 0, Math.PI * 2); ctx.fillStyle = '#FACC15'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(-14, -14, 8, 4, 0.5, 0, Math.PI * 2); strokeAndFill(ctx, '#16A34A', '#111827', 2);
      break;
    }

    // ──────── VEGETABLES ────────
    case 'carrot': {
      ctx.beginPath();
      ctx.moveTo(-24, -10); ctx.lineTo(28, 12); ctx.lineTo(-14, 12); ctx.closePath();
      strokeAndFill(ctx, '#F97316');
      ctx.beginPath(); ctx.ellipse(-26, -8, 10, 5, -0.6, 0, Math.PI * 2); strokeAndFill(ctx, '#22C55E', '#111827', 2);
      ctx.beginPath(); ctx.ellipse(-28, 2, 10, 4.5, 0.2, 0, Math.PI * 2); strokeAndFill(ctx, '#16A34A', '#111827', 2);
      break;
    }
    case 'broccoli': {
      ctx.beginPath(); ctx.roundRect(-8, 4, 16, 20, 4); strokeAndFill(ctx, '#86EFAC');
      [[-14, -4], [0, -14], [14, -4], [-7, -10], [7, -10]].forEach(([bx, by]) => {
        ctx.beginPath(); ctx.arc(bx, by, 11, 0, Math.PI * 2); strokeAndFill(ctx, '#15803D', '#111827', 2.4);
      });
      break;
    }
    case 'tomato': {
      ctx.beginPath(); ctx.ellipse(0, 4, 23, 20, 0, 0, Math.PI * 2); strokeAndFill(ctx, '#DC2626');
      ctx.beginPath();
      ctx.moveTo(0, -18); ctx.lineTo(5, -12); ctx.lineTo(12, -14); ctx.lineTo(4, -8);
      ctx.lineTo(-4, -8); ctx.lineTo(-12, -14); ctx.lineTo(-5, -12); ctx.closePath();
      strokeAndFill(ctx, '#22C55E', '#111827', 2);
      break;
    }
    case 'cucumber': {
      ctx.beginPath(); ctx.roundRect(-28, -10, 56, 20, 10); strokeAndFill(ctx, '#16A34A');
      ctx.strokeStyle = '#14532D'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-20, -3); ctx.lineTo(20, -3); ctx.moveTo(-18, 4); ctx.lineTo(18, 4); ctx.stroke();
      break;
    }
    case 'capsicum': {
      ctx.beginPath(); ctx.roundRect(-20, -14, 40, 34, 12); strokeAndFill(ctx, '#EAB308');
      ctx.beginPath(); ctx.roundRect(-4, -24, 8, 12, 3); strokeAndFill(ctx, '#16A34A', '#111827', 2);
      break;
    }
    case 'corn': {
      ctx.beginPath(); ctx.ellipse(0, -2, 14, 24, 0, 0, Math.PI * 2); strokeAndFill(ctx, '#FACC15');
      // Husks
      ctx.beginPath(); ctx.moveTo(-16, 4); ctx.quadraticCurveTo(-22, 22, 0, 26); ctx.quadraticCurveTo(-8, 14, -16, 4);
      strokeAndFill(ctx, '#22C55E', '#111827', 2);
      ctx.beginPath(); ctx.moveTo(16, 4); ctx.quadraticCurveTo(22, 22, 0, 26); ctx.quadraticCurveTo(8, 14, 16, 4);
      strokeAndFill(ctx, '#22C55E', '#111827', 2);
      break;
    }
    case 'eggplant': {
      ctx.beginPath();
      ctx.ellipse(2, 6, 18, 24, 0.25, 0, Math.PI * 2);
      strokeAndFill(ctx, '#6B21A8');
      ctx.beginPath(); ctx.ellipse(-6, -16, 12, 6, 0.25, 0, Math.PI * 2); strokeAndFill(ctx, '#16A34A', '#111827', 2);
      break;
    }
    case 'potato': {
      ctx.beginPath(); ctx.ellipse(0, 2, 24, 17, 0.12, 0, Math.PI * 2); strokeAndFill(ctx, '#C28E5C');
      ctx.fillStyle = '#78350F';
      [[-10, -2], [8, 5], [-2, 8], [10, -6]].forEach(([px, py]) => {
        ctx.beginPath(); ctx.arc(px, py, 2, 0, Math.PI * 2); ctx.fill();
      });
      break;
    }
    case 'pumpkin': {
      // Ribbed orange body + stem
      ctx.beginPath();
      ctx.roundRect(-4, -27, 8, 12, 3);
      strokeAndFill(ctx, '#15803D', '#111827', 2.2);
      ctx.beginPath();
      ctx.ellipse(-12, 4, 14, 21, 0, 0, Math.PI * 2);
      strokeAndFill(ctx, '#EA580C');
      ctx.beginPath();
      ctx.ellipse(12, 4, 14, 21, 0, 0, Math.PI * 2);
      strokeAndFill(ctx, '#EA580C');
      ctx.beginPath();
      ctx.ellipse(0, 4, 14, 22, 0, 0, Math.PI * 2);
      strokeAndFill(ctx, '#F97316');
      break;
    }
    case 'bell-pepper': {
      ctx.beginPath();
      ctx.roundRect(-4, -26, 8, 11, 3);
      strokeAndFill(ctx, '#15803D', '#111827', 2.2);
      ctx.beginPath();
      ctx.ellipse(-9, 3, 12, 18, 0, 0, Math.PI * 2);
      strokeAndFill(ctx, '#EF4444');
      ctx.beginPath();
      ctx.ellipse(9, 3, 12, 18, 0, 0, Math.PI * 2);
      strokeAndFill(ctx, '#EF4444');
      ctx.beginPath();
      ctx.ellipse(0, 4, 10, 19, 0, 0, Math.PI * 2);
      strokeAndFill(ctx, '#F87171');
      break;
    }
    default: {
      // Safe fallback emblem for future data-configured targets
      ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); strokeAndFill(ctx, '#38BDF8');
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); strokeAndFill(ctx, '#F8FAFC');
      break;
    }
  }
}
