const fs = require('fs');
const path = require('path');
const { createCanvas, loadImage } = require('@napi-rs/canvas');

// Tier definitions with their colors, glows, and base ELO
const TIERS = {
  S:   { label: 'S',   color: '#ff4d4d', glow: 'rgba(255, 77, 77, 0.55)', baseElo: 250 },
  A:   { label: 'A',   color: '#a855f7', glow: 'rgba(168, 85, 247, 0.55)', baseElo: 200 },
  B:   { label: 'B',   color: '#00f2fe', glow: 'rgba(0, 242, 254, 0.55)', baseElo: 150 },
  C:   { label: 'C',   color: '#28db8b', glow: 'rgba(40, 219, 139, 0.55)', baseElo: 100 },
  D:   { label: 'D',   color: '#f59e0b', glow: 'rgba(245, 158, 11, 0.55)', baseElo: 50 },
  E:   { label: 'E',   color: '#94a3b8', glow: 'rgba(148, 163, 184, 0.40)', baseElo: 20 },
};

/**
 * Determine tier based on star ratio or explicit tier name
 */
function getTier(ratio, explicit = null) {
  if (explicit) {
    const up = explicit.toUpperCase();
    if (TIERS[up]) return TIERS[up];

    let color = '#28db8b';
    let glow = 'rgba(40, 219, 139, 0.55)';
    let baseElo = 100;

    if (/S|1/.test(up)) {
      color = '#ff4d4d';
      glow = 'rgba(255, 77, 77, 0.55)';
      baseElo = 250;
    } else if (/A|2/.test(up)) {
      color = '#a855f7';
      glow = 'rgba(168, 85, 247, 0.55)';
      baseElo = 200;
    } else if (/B|3/.test(up)) {
      color = '#00f2fe';
      glow = 'rgba(0, 242, 254, 0.55)';
      baseElo = 150;
    } else if (/C|4/.test(up)) {
      color = '#28db8b';
      glow = 'rgba(40, 219, 139, 0.55)';
      baseElo = 100;
    } else if (/D|5/.test(up)) {
      color = '#f59e0b';
      glow = 'rgba(245, 158, 11, 0.55)';
      baseElo = 50;
    }

    return { label: up, color, glow, baseElo };
  }

  if (ratio >= 0.88) return TIERS.S;
  if (ratio >= 0.70) return TIERS.A;
  if (ratio >= 0.52) return TIERS.B;
  if (ratio >= 0.35) return TIERS.C;
  if (ratio >= 0.18) return TIERS.D;
  return TIERS.E;
}

function roundRect(ctx, x, y, width, height, radius) {
  if (typeof radius === 'number') {
    radius = { tl: radius, tr: radius, br: radius, bl: radius };
  }
  ctx.beginPath();
  ctx.moveTo(x + radius.tl, y);
  ctx.lineTo(x + width - radius.tr, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius.tr);
  ctx.lineTo(x + width, y + height - radius.br);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius.br, y + height);
  ctx.lineTo(x + radius.bl, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius.bl);
  ctx.lineTo(x, y + radius.tl);
  ctx.quadraticCurveTo(x, y, x + radius.tl, y);
  ctx.closePath();
}

/**
 * Draws sharp, professional rank claw emblem
 */
function drawRankEmblem(ctx, cx, cy, radius, tier) {
  ctx.save();

  // 1. Draw 3 glowing beast claws BEHIND the circle
  ctx.save();
  ctx.shadowColor = tier.glow;
  ctx.shadowBlur = 22;

  function drawClaw(x1, y1, x2, y2, width) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const nx = (-dy / len) * (width / 2);
    const ny = (dx / len) * (width / 2);

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2 + nx, (y1 + y2) / 2 + ny, x2, y2);
    ctx.quadraticCurveTo((x1 + x2) / 2 - nx, (y1 + y2) / 2 - ny, x1, y1);
    ctx.closePath();
    ctx.fillStyle = tier.color;
    ctx.fill();
  }

  // 3 dynamic claws angled diagonally behind the badge
  drawClaw(cx - 36, cy + 18, cx - 12, cy - 36, 12);
  drawClaw(cx - 20, cy + 32, cx + 10, cy - 28, 14);
  drawClaw(cx - 4,  cy + 34, cx + 28, cy - 16, 12);
  ctx.restore();

  // 2. Draw front dark circular plate with neon border
  ctx.save();
  ctx.shadowColor = tier.glow;
  ctx.shadowBlur = 16;

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#0a1014';
  ctx.fill();

  ctx.lineWidth = 2.6;
  ctx.strokeStyle = tier.color;
  ctx.stroke();

  // Inner subtle plate
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 3, 0, Math.PI * 2);
  ctx.fillStyle = '#060a0d';
  ctx.fill();

  // Letter / Tier text
  ctx.shadowBlur = 10;
  ctx.shadowColor = tier.color;
  const fontSize = tier.label.length > 2 ? 18 : (tier.label.length === 2 ? 22 : 26);
  ctx.font = `900 ${fontSize}px "Inter", "Liberation Sans", sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tier.label, cx + 1, cy);
  ctx.restore();

  ctx.restore();
}

/**
 * Draws previous rank icon
 */
function drawOldRank(ctx, cx, cy, radius, oldRankLabel) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#141822';
  ctx.fill();

  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#5a6275';
  ctx.stroke();

  if (oldRankLabel === 'Unranked' || !oldRankLabel) {
    ctx.strokeStyle = '#8d95a8';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy);
    ctx.lineTo(cx + 10, cy);
    ctx.stroke();
  } else {
    const fontSize = oldRankLabel.length > 2 ? 18 : 22;
    ctx.font = `bold ${fontSize}px "Inter", "Liberation Sans", sans-serif`;
    ctx.fillStyle = '#8d95a8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(oldRankLabel, cx, cy);
  }
  ctx.restore();
}

/**
 * Generates the Test Result Card Image Buffer
 */
async function generateResultCard({
  tester = { name: 'Tester', role: 'TESTER', ign: 'Tester', avatarUrl: null },
  player = { name: 'Player', role: 'PLAYER', ign: 'Player', avatarUrl: null },
  elo = 110,
  eloDiff = '+110',
  oldRank = 'Unranked',
  tier = null,
  totalStars = 10,
  maxPossibleStars = 25,
}) {
  const ratio = maxPossibleStars > 0 ? (totalStars / maxPossibleStars) : 0.4;
  const currentTier = tier ? getTier(ratio, tier.label || tier) : getTier(ratio);

  const width = 940;
  const height = 500;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  const pad = 12;
  const cardX = pad;
  const cardY = pad;
  const cardW = width - pad * 2;
  const cardH = height - pad * 2;
  const radius = 28;

  ctx.clearRect(0, 0, width, height);

  // 1. Card Background with Minecraft arena image & dark glass overlay
  ctx.save();
  roundRect(ctx, cardX, cardY, cardW, cardH, radius);
  ctx.clip();

  // Load and draw Minecraft background image if available
  const bgPath = path.join(__dirname, '../assets/bg.jpg');
  if (fs.existsSync(bgPath)) {
    try {
      const bgImg = await loadImage(bgPath);
      ctx.drawImage(bgImg, cardX, cardY, cardW, cardH);
    } catch (e) {
      console.warn('Could not load bg.jpg:', e.message);
    }
  }

  // Dark glassmorphism overlay on top of the Minecraft arena
  const darkOverlay = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
  darkOverlay.addColorStop(0, 'rgba(16, 20, 32, 0.80)');
  darkOverlay.addColorStop(0.5, 'rgba(12, 14, 22, 0.84)');
  darkOverlay.addColorStop(1, 'rgba(8, 10, 16, 0.88)');
  ctx.fillStyle = darkOverlay;
  ctx.fillRect(cardX, cardY, cardW, cardH);

  // Smooth ambient glows behind the avatars
  const glowTester = ctx.createRadialGradient(205, 220, 10, 205, 220, 260);
  glowTester.addColorStop(0, 'rgba(80, 100, 190, 0.28)');
  glowTester.addColorStop(0.6, 'rgba(60, 75, 150, 0.10)');
  glowTester.addColorStop(1, 'rgba(60, 75, 150, 0)');
  ctx.fillStyle = glowTester;
  ctx.fillRect(cardX, cardY, cardW, cardH);

  const glowPlayer = ctx.createRadialGradient(735, 220, 10, 735, 220, 260);
  glowPlayer.addColorStop(0, 'rgba(110, 80, 180, 0.25)');
  glowPlayer.addColorStop(0.6, 'rgba(85, 60, 140, 0.08)');
  glowPlayer.addColorStop(1, 'rgba(85, 60, 140, 0)');
  ctx.fillStyle = glowPlayer;
  ctx.fillRect(cardX, cardY, cardW, cardH);

  ctx.restore(); // end clip

  // 2. Card Iridescent Border
  ctx.save();
  const borderGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
  borderGrad.addColorStop(0, '#637bff');
  borderGrad.addColorStop(0.28, '#9d76ff');
  borderGrad.addColorStop(0.65, '#ff709b');
  borderGrad.addColorStop(1, '#ffa05c');

  roundRect(ctx, cardX, cardY, cardW, cardH, radius);
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = borderGrad;
  ctx.shadowColor = 'rgba(157, 118, 255, 0.45)';
  ctx.shadowBlur = 16;
  ctx.stroke();
  ctx.restore();

  // 3. Header Logo: "GVG TIERS"
  try {
    const logoPath = path.join(__dirname, '../assets/logo.png');
    if (fs.existsSync(logoPath)) {
      const logoImg = await loadImage(logoPath);
      const logoW = 290;
      const logoH = Math.round(logoW * (logoImg.height / logoImg.width));
      const logoX = (width - logoW) / 2;
      const logoY = 12;

      ctx.save();
      ctx.shadowColor = 'rgba(255, 170, 0, 0.45)';
      ctx.shadowBlur = 20;
      ctx.drawImage(logoImg, logoX, logoY, logoW, logoH);
      ctx.restore();
    } else {
      ctx.save();
      ctx.font = '800 40px "Inter", "Liberation Sans", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('GVG TIERS', width / 2, 34);
      ctx.restore();
    }
  } catch (err) {
    ctx.save();
    ctx.font = '800 40px "Inter", "Liberation Sans", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('GVG TIERS', width / 2, 34);
    ctx.restore();
  }

  // Helper to load and draw circular avatar
  async function drawAvatar(avatarUrl, cx, cy, r, fallbackText) {
    ctx.save();
    let loaded = false;
    if (avatarUrl) {
      try {
        const img = await loadImage(avatarUrl);
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
        ctx.restore();
        loaded = true;
      } catch (err) {
        loaded = false;
      }
    }

    if (!loaded) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#1e2432';
      ctx.fill();
      ctx.font = 'bold 36px "Inter", "Liberation Sans", sans-serif';
      ctx.fillStyle = '#8e96aa';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const raw = (fallbackText || '?').trim();
      const parts = raw.split(/\s+/).filter(Boolean);
      let initials = '';
      if (parts.length >= 2) {
        initials = (parts[0][0] + parts[1][0]).toUpperCase();
      } else if (raw.length > 0) {
        initials = raw.slice(0, 2).toUpperCase();
      }
      initials = initials || '?';
      ctx.fillText(initials, cx, cy);
    }

    // Glowing white outer ring
    ctx.beginPath();
    ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.shadowColor = 'rgba(255, 255, 255, 0.4)';
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.restore();
  }

  // 4. Left Column: TESTER
  const testerX = 205;
  await drawAvatar(tester.avatarUrl, testerX, 175, 68, tester.name);

  // Tester Name
  ctx.save();
  ctx.font = 'bold 24px "Inter", "Liberation Sans", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const cleanTesterName = tester.name.length > 16 ? tester.name.slice(0, 15) + '…' : tester.name;
  ctx.fillText(cleanTesterName, testerX, 260);

  // Role: TESTER
  ctx.font = '700 13px "Inter", "Liberation Sans", sans-serif';
  ctx.fillStyle = '#8e94a5';
  ctx.letterSpacing = '3px';
  ctx.fillText('TESTER', testerX, 294);

  // Bottom Pill (Tester username / IGN)
  const pillW = 200;
  const pillH = 38;
  const pillY = 375;
  ctx.save();
  roundRect(ctx, testerX - pillW / 2, pillY, pillW, pillH, 19);
  ctx.fillStyle = 'rgba(16, 18, 26, 0.92)';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#2b3040';
  ctx.stroke();

  ctx.font = 'bold 15px "Inter", "Liberation Sans", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const testerPillText = tester.ign || tester.name;
  ctx.fillText(testerPillText.length > 18 ? testerPillText.slice(0, 17) + '…' : testerPillText, testerX, pillY + pillH / 2);
  ctx.restore();

  // 5. Center Box: RANK & FINAL ELO
  const centerBoxW = 270;
  const centerBoxH = 345;
  const centerBoxX = (width - centerBoxW) / 2;
  const centerBoxY = 115;
  const centerRadius = 20;

  ctx.save();
  roundRect(ctx, centerBoxX, centerBoxY, centerBoxW, centerBoxH, centerRadius);
  ctx.fillStyle = 'rgba(14, 20, 26, 0.92)';
  ctx.fill();

  // Border glow matching tier
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = currentTier.color;
  ctx.shadowColor = currentTier.glow;
  ctx.shadowBlur = 18;
  ctx.stroke();
  ctx.restore();

  // "RANK" label
  ctx.save();
  ctx.font = 'bold 12px "Inter", "Liberation Sans", sans-serif';
  ctx.fillStyle = '#8b94a5';
  ctx.textAlign = 'center';
  ctx.letterSpacing = '3px';
  ctx.fillText('R A N K', width / 2, centerBoxY + 22);

  // Rank icons row
  const rankRowY = centerBoxY + 68;
  const oldRankX = width / 2 - 62;
  const newRankX = width / 2 + 62;

  // Previous Rank
  drawOldRank(ctx, oldRankX, rankRowY, 32, oldRank);
  ctx.font = '600 13px "Inter", "Liberation Sans", sans-serif';
  ctx.fillStyle = '#8d95a8';
  ctx.textAlign = 'center';
  ctx.fillText(oldRank, oldRankX, rankRowY + 44);

  // Arrow ">"
  ctx.font = 'bold 20px "Inter", "Liberation Sans", sans-serif';
  ctx.fillStyle = '#8d95a8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('>', width / 2, rankRowY);

  // New Rank Emblem
  drawRankEmblem(ctx, newRankX, rankRowY, 32, currentTier);
  ctx.font = 'bold 15px "Inter", "Liberation Sans", sans-serif';
  ctx.fillStyle = currentTier.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(currentTier.label, newRankX, rankRowY + 44);

  // Divider Line
  const divY = centerBoxY + 165;
  ctx.beginPath();
  ctx.moveTo(centerBoxX + 24, divY);
  ctx.lineTo(centerBoxX + centerBoxW - 24, divY);
  ctx.strokeStyle = '#1e2430';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // "FINAL ELO" label
  ctx.font = 'bold 12px "Inter", "Liberation Sans", sans-serif';
  ctx.fillStyle = '#8b94a5';
  ctx.textAlign = 'center';
  ctx.letterSpacing = '3px';
  ctx.fillText('F I N A L   E L O', width / 2, divY + 18);

  // Big ELO Value
  ctx.font = '900 52px "Inter", "Liberation Sans", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(String(elo), width / 2, divY + 38);

  // Diff Badge: e.g. "+110"
  const badgeW = 100;
  const badgeH = 34;
  const badgeY = divY + 108;
  const badgeX = width / 2 - badgeW / 2;

  ctx.save();
  roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 17);
  ctx.fillStyle = 'rgba(17, 43, 34, 0.95)';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = currentTier.color;
  ctx.stroke();

  ctx.font = 'bold 18px "Inter", "Liberation Sans", sans-serif';
  ctx.fillStyle = currentTier.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(eloDiff, width / 2, badgeY + badgeH / 2);
  ctx.restore();

  // 6. Right Column: PLAYER
  const playerX = 735;
  await drawAvatar(player.avatarUrl, playerX, 175, 68, player.name);

  // Player Name
  ctx.save();
  ctx.font = 'bold 24px "Inter", "Liberation Sans", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const cleanPlayerName = player.name.length > 16 ? player.name.slice(0, 15) + '…' : player.name;
  ctx.fillText(cleanPlayerName, playerX, 260);

  // Role: PLAYER
  ctx.font = '700 13px "Inter", "Liberation Sans", sans-serif';
  ctx.fillStyle = '#8e94a5';
  ctx.letterSpacing = '3px';
  ctx.fillText('PLAYER', playerX, 294);

  // Bottom Pill (Player IGN or handle)
  ctx.save();
  roundRect(ctx, playerX - pillW / 2, pillY, pillW, pillH, 19);
  ctx.fillStyle = 'rgba(16, 18, 26, 0.92)';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#2b3040';
  ctx.stroke();

  ctx.font = 'bold 15px "Inter", "Liberation Sans", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const playerPillText = player.ign || player.name;
  ctx.fillText(playerPillText.length > 18 ? playerPillText.slice(0, 17) + '…' : playerPillText, playerX, pillY + pillH / 2);
  ctx.restore();

  return canvas.toBuffer('image/png');
}

module.exports = {
  generateResultCard,
  getTier,
  TIERS,
};
