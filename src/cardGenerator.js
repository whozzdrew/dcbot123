const fs = require('fs');
const path = require('path');
const { createCanvas, loadImage } = require('@napi-rs/canvas');

// Tier definitions with their colors and thresholds
const TIERS = {
  SSS: { label: 'SSS', color: '#ff46a2', glow: 'rgba(255, 70, 162, 0.45)', minElo: 350 },
  SS:  { label: 'SS',  color: '#ffaa00', glow: 'rgba(255, 170, 0, 0.45)', minElo: 300 },
  S:   { label: 'S',   color: '#ff4d4d', glow: 'rgba(255, 77, 77, 0.45)', minElo: 250 },
  A:   { label: 'A',   color: '#a855f7', glow: 'rgba(168, 85, 247, 0.45)', minElo: 200 },
  B:   { label: 'B',   color: '#06b6d4', glow: 'rgba(6, 182, 212, 0.45)', minElo: 150 },
  C:   { label: 'C',   color: '#28db8b', glow: 'rgba(40, 219, 139, 0.45)', minElo: 100 },
  D:   { label: 'D',   color: '#eab308', glow: 'rgba(234, 179, 8, 0.45)', minElo: 50 },
  E:   { label: 'E',   color: '#94a3b8', glow: 'rgba(148, 163, 184, 0.35)', minElo: 0 },
};

function getTierFromElo(elo) {
  if (elo >= 350) return TIERS.SSS;
  if (elo >= 300) return TIERS.SS;
  if (elo >= 250) return TIERS.S;
  if (elo >= 200) return TIERS.A;
  if (elo >= 150) return TIERS.B;
  if (elo >= 100) return TIERS.C;
  if (elo >= 50)  return TIERS.D;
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
 * Draw cat silhouettes in the background looking inwards
 */
function drawCatSilhouettes(ctx, width, height) {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 17, 24, 0.7)';

  // Left cat (sitting, facing slightly right)
  ctx.beginPath();
  // Body & back
  ctx.moveTo(80, height);
  ctx.quadraticCurveTo(110, 280, 160, 240);
  // Head & ears
  ctx.lineTo(150, 190); // left ear base
  ctx.lineTo(165, 140); // left ear tip
  ctx.lineTo(185, 175); // between ears
  ctx.lineTo(215, 145); // right ear tip
  ctx.lineTo(225, 195); // right ear base
  // Face & chest
  ctx.quadraticCurveTo(240, 240, 230, 290);
  ctx.quadraticCurveTo(220, 360, 250, height);
  ctx.closePath();
  ctx.fill();

  // Right cat (sitting, facing slightly left)
  ctx.beginPath();
  ctx.moveTo(width - 80, height);
  ctx.quadraticCurveTo(width - 110, 280, width - 160, 240);
  ctx.lineTo(width - 150, 190);
  ctx.lineTo(width - 165, 140);
  ctx.lineTo(width - 185, 175);
  ctx.lineTo(width - 215, 145);
  ctx.lineTo(width - 225, 195);
  ctx.quadraticCurveTo(width - 240, 240, width - 230, 290);
  ctx.quadraticCurveTo(width - 220, 360, width - 250, height);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * Draws the claw / slash badge for the rank
 */
function drawRankEmblem(ctx, cx, cy, radius, tier) {
  ctx.save();

  // Outer ambient glow
  ctx.shadowColor = tier.glow;
  ctx.shadowBlur = 24;

  // Background circle
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#0f1f18';
  ctx.fill();

  // Circle border
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = tier.color;
  ctx.stroke();

  // Claw marks on the left/top-left protruding outward
  ctx.shadowBlur = 10;
  ctx.shadowColor = tier.color;
  ctx.strokeStyle = tier.color;
  ctx.lineCap = 'round';

  // Claw 1 (outermost left claw, long curved slash)
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(cx - 36, cy - 8);
  ctx.quadraticCurveTo(cx - 26, cy, cx - 22, cy + 16);
  ctx.stroke();

  // Claw 2 (middle claw)
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy - 22);
  ctx.quadraticCurveTo(cx - 17, cy - 7, cx - 13, cy + 13);
  ctx.stroke();

  // Claw 3 (top inner claw)
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(cx - 14, cy - 28);
  ctx.quadraticCurveTo(cx - 8, cy - 16, cx - 5, cy - 3);
  ctx.stroke();

  // Right subtle slash accent
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx + 17, cy - 18);
  ctx.quadraticCurveTo(cx + 22, cy - 3, cx + 17, cy + 14);
  ctx.stroke();

  // Tier Letter
  ctx.shadowBlur = 16;
  ctx.shadowColor = tier.color;
  ctx.font = '900 28px "Inter", "Liberation Sans", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tier.label, cx + 2, cy);

  ctx.restore();
}

/**
 * Draws previous rank icon (unranked or previous tier)
 */
function drawOldRank(ctx, cx, cy, radius, oldRankLabel) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#161923';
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
    ctx.font = 'bold 22px "Inter", "Liberation Sans", sans-serif';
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
}) {
  const currentTier = tier || getTierFromElo(elo);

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

  // 1. Card Background with sleek dark gradient
  ctx.save();
  roundRect(ctx, cardX, cardY, cardW, cardH, radius);
  ctx.clip();

  const bgGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
  bgGrad.addColorStop(0, '#212534');
  bgGrad.addColorStop(0.35, '#181a26');
  bgGrad.addColorStop(0.75, '#141620');
  bgGrad.addColorStop(1, '#10121a');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(cardX, cardY, cardW, cardH);

  // Draw cat silhouettes in dark tone
  drawCatSilhouettes(ctx, width, height);

  // Smooth ambient glows behind the avatars
  const glowTester = ctx.createRadialGradient(205, 220, 10, 205, 220, 260);
  glowTester.addColorStop(0, 'rgba(80, 100, 190, 0.25)');
  glowTester.addColorStop(0.6, 'rgba(60, 75, 150, 0.10)');
  glowTester.addColorStop(1, 'rgba(60, 75, 150, 0)');
  ctx.fillStyle = glowTester;
  ctx.fillRect(cardX, cardY, cardW, cardH);

  const glowPlayer = ctx.createRadialGradient(735, 220, 10, 735, 220, 260);
  glowPlayer.addColorStop(0, 'rgba(110, 80, 180, 0.22)');
  glowPlayer.addColorStop(0.6, 'rgba(85, 60, 140, 0.08)');
  glowPlayer.addColorStop(1, 'rgba(85, 60, 140, 0)');
  ctx.fillStyle = glowPlayer;
  ctx.fillRect(cardX, cardY, cardW, cardH);

  ctx.restore(); // end clip

  // 2. Card Iridescent Border (gradient matching reference)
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
      ctx.fillStyle = '#222634';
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
  ctx.fillStyle = '#10121a';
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
  ctx.fillStyle = '#0e141a';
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
  ctx.fillStyle = '#112b22';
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
  ctx.fillStyle = '#10121a';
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
  getTierFromElo,
  TIERS,
};
