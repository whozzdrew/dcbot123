/**
 * Emoji dictionary for skill names
 */
const EMOJI_MAP = {
  speed: '⚡',
  velocity: '⚡',
  fast: '⚡',
  pace: '⚡',
  iq: '💡',
  intellect: '💡',
  brain: '💡',
  smart: '💡',
  tools: '🔧',
  tools_usage: '🔧',
  utility: '🔧',
  items: '🔧',
  time: '⏱️',
  time_usage: '⏱️',
  decisions: '⏱️',
  timing: '⏱️',
  patience: '⏱️',
  confidence: '🛡️',
  mental: '🛡️',
  defense: '🛡️',
  shield: '🛡️',
  game: '🎮',
  gameplay: '🎮',
  mechanics: '🎮',
  game_sense: '🧠',
  gamesense: '🧠',
  awareness: '🧠',
  aim: '🎯',
  accuracy: '🎯',
  precision: '🎯',
  movement: '🏃',
  parkour: '🏃',
  strafe: '🏃',
  agility: '🏃',
  pvp: '⚔️',
  combat: '⚔️',
  sword: '⚔️',
  attack: '⚔️',
  damage: '💥',
  clutch: '🔥',
  clutching: '🔥',
  clutch_factor: '🔥',
  positioning: '🗺️',
  map: '🗺️',
  teamwork: '🎙️',
  communication: '🎙️',
  comms: '🎙️',
  strategy: '📋',
  reaction: '⚡',
  reflexes: '⚡',
  esel: '✨',
};

/**
 * Get emoji for a skill name
 */
function getSkillEmoji(skillName) {
  const normalized = skillName.toLowerCase().replace(/[^a-z0-9_]/g, '');
  if (EMOJI_MAP[normalized]) return EMOJI_MAP[normalized];

  for (const [key, emoji] of Object.entries(EMOJI_MAP)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return emoji;
    }
  }

  return '✨';
}

/**
 * Format skill name for display
 */
function formatSkillName(rawName) {
  if (rawName.toLowerCase() === 'iq') return 'IQ';
  if (rawName.toLowerCase() === 'pvp') return 'PvP';
  
  return rawName
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase())
    .replace(/\bAnd\b/g, '&');
}

/**
 * Format stars string: e.g. 2 -> ⭐⭐☆☆☆ 2/5
 */
function formatStars(stars, max = 5) {
  const filled = Math.max(0, Math.min(stars, max));
  const empty = max - filled;
  return '⭐'.repeat(filled) + '☆'.repeat(empty) + ` ${filled}/${max}`;
}

/**
 * Parses a user string allowing spaces, mentions, parenthesized IGNs, and role colons
 * Examples:
 * - "$ Cory"
 * - "$ Cory:player"
 * - "$ Cory:player:diquuuu"
 * - "@Drew:tester"
 * - "Captain Sparklez (cap)"
 * - "<@123456789>"
 */
function parseUserString(str) {
  if (!str) return null;
  let text = str.trim();
  let id = null;
  let mention = null;
  let role = null;
  let ign = null;

  // Extract Discord mention <@123456789>
  const mentionMatch = text.match(/<@!?(\d+)>/);
  if (mentionMatch) {
    id = mentionMatch[1];
    mention = mentionMatch[0];
  }

  // Extract paren IGN: (ign)
  const parenMatch = text.match(/\(([^)]+)\)/);
  if (parenMatch) {
    ign = parenMatch[1].trim();
    text = text.replace(/\([^)]+\)/, '').trim();
  }

  // Check for colon role tag (e.g. "$ Cory:player" or "Drew:tester")
  const colonParts = text.split(':');
  if (colonParts.length > 1) {
    const baseName = colonParts[0].trim();
    for (let i = 1; i < colonParts.length; i++) {
      const part = colonParts[i].trim().toLowerCase();
      if (part === 'tester' || part === 'test' || part === 't') {
        role = 'TESTER';
      } else if (part === 'player' || part === 'p') {
        role = 'PLAYER';
      } else {
        ign = colonParts[i].trim();
      }
    }
    text = baseName;
  }

  return {
    raw: str,
    id,
    mention,
    name: text,
    role,
    ign,
  };
}

/**
 * Parse the full command input string, with support for names with spaces
 */
function parseRankInput(inputStr, defaultTesterUser = null) {
  if (!inputStr) {
    throw new Error('No input provided. Example: `/rank query: @Drew vs @zxcv speed:2 iq:1 gamesense:3`');
  }

  const cleanInput = inputStr.trim().replace(/^(\/|!)?rank\s+/i, '');

  let tester = null;
  let player = null;
  const skills = [];
  let explicitIgn = null;
  let oldRank = 'Unranked';
  let baseElo = 100;
  let customTier = null;

  // 1. Tokenize input respecting quotes
  const tokenRegex = /"([^"]+)"|'([^']+)'|(\S+)/g;
  const rawTokens = [];
  let m;
  while ((m = tokenRegex.exec(cleanInput)) !== null) {
    const text = m[1] || m[2] || m[3];
    rawTokens.push({ text, index: m.index });
  }

  // 2. Identify where stats start
  let firstStatIndex = -1;
  for (let i = 0; i < rawTokens.length; i++) {
    const t = rawTokens[i].text;
    if (t.includes(':')) {
      const parts = t.split(':');
      const key = parts[0].toLowerCase();
      const val = parts[1].toLowerCase();
      const isRole = /^(tester|player|t|p)$/.test(val) || /^(tester|player|t|p)$/.test(key);
      const isStatOrOption = !isRole && (/^\d+(\/\d+)?$/.test(val) || /^(ign|old|old_rank|base|base_elo|tier|rank)$/.test(key));
      if (isStatOrOption) {
        firstStatIndex = i;
        break;
      }
    }
  }

  let usersPart = '';
  const statsTokens = [];

  if (firstStatIndex !== -1) {
    const statStartIndex = rawTokens[firstStatIndex].index;
    usersPart = cleanInput.slice(0, statStartIndex).trim();
    const statsPart = cleanInput.slice(statStartIndex).trim();

    const statRegex = /"([^"]+)"|'([^']+)'|(\S+)/g;
    let sm;
    while ((sm = statRegex.exec(statsPart)) !== null) {
      statsTokens.push(sm[1] || sm[2] || sm[3]);
    }
  } else {
    usersPart = cleanInput;
  }

  // 3. Parse users part (check for 'vs' or 'v')
  const vsMatch = usersPart.match(/\s+(?:vs|v)\s+/i);

  if (vsMatch) {
    const vsIdx = vsMatch.index;
    const leftStr = usersPart.slice(0, vsIdx).trim();
    const rightStr = usersPart.slice(vsIdx + vsMatch[0].length).trim();

    const u1 = parseUserString(leftStr);
    const u2 = parseUserString(rightStr);

    if (u1.role === 'PLAYER' && u2.role === 'TESTER') {
      player = u1;
      tester = u2;
    } else if (u1.role === 'TESTER' && u2.role === 'PLAYER') {
      tester = u1;
      player = u2;
    } else if (u1.role === 'PLAYER') {
      player = u1;
      tester = u2;
      tester.role = 'TESTER';
    } else if (u2.role === 'PLAYER') {
      player = u2;
      tester = u1;
      tester.role = 'TESTER';
    } else if (u1.role === 'TESTER') {
      tester = u1;
      player = u2;
      player.role = 'PLAYER';
    } else {
      // Default: Left is TESTER, Right is PLAYER
      tester = u1;
      tester.role = 'TESTER';
      player = u2;
      player.role = 'PLAYER';
    }
  } else if (usersPart) {
    // Single user specified
    const u = parseUserString(usersPart);

    if (defaultTesterUser && u.id && u.id === defaultTesterUser.id && u.role !== 'PLAYER') {
      throw new Error(
        '⚠️ You tagged yourself! Please specify the player you are evaluating.\nExample: `/rank query: @Player speed:2 iq:1` or `/rank query: @Drew vs @Player speed:2 iq:1`'
      );
    }

    if (u.role === 'TESTER') {
      tester = u;
    } else {
      player = u;
      player.role = 'PLAYER';
    }
  }

  // Default tester is command author
  if (!tester && defaultTesterUser) {
    tester = {
      id: defaultTesterUser.id,
      mention: `<@${defaultTesterUser.id}>`,
      name: defaultTesterUser.displayName || defaultTesterUser.username,
      role: 'TESTER',
      ign: defaultTesterUser.displayName || defaultTesterUser.username,
      avatarUrl: defaultTesterUser.displayAvatarURL ? defaultTesterUser.displayAvatarURL({ extension: 'png', size: 256 }) : null,
    };
  }

  if (!player) {
    throw new Error(
      '⚠️ Missing player! Please specify the player to evaluate.\nExample: `/rank query: Drew vs $ Cory speed:2 iq:1` or `/rank query: $ Cory speed:2 iq:1`'
    );
  }

  // 4. Parse stats tokens
  for (let i = 0; i < statsTokens.length; i++) {
    const t = statsTokens[i];
    if (t.includes(':')) {
      const colonIdx = t.indexOf(':');
      const key = t.slice(0, colonIdx).trim();
      const val = t.slice(colonIdx + 1).trim();
      const lKey = key.toLowerCase();

      if (lKey === 'ign' || lKey === 'player_ign') {
        explicitIgn = val;
      } else if (lKey === 'old_rank' || lKey === 'old' || lKey === 'previous') {
        oldRank = val;
      } else if (lKey === 'base' || lKey === 'base_elo') {
        baseElo = parseInt(val, 10) || baseElo;
      } else if (lKey === 'tier' || lKey === 'rank') {
        customTier = val.toUpperCase();
      } else {
        const starsVal = val.includes('/') ? val.split('/')[0] : val;
        const starsNum = parseInt(starsVal, 10);
        if (!isNaN(starsNum)) {
          const clamped = Math.max(0, Math.min(starsNum, 5));
          skills.push({
            rawKey: key,
            name: formatSkillName(key),
            emoji: getSkillEmoji(key),
            stars: clamped,
            max: 5,
            formattedStars: formatStars(clamped, 5),
          });
        }
      }
    }
  }

  if (skills.length === 0) {
    const defaults = [
      { key: 'speed', stars: 2 },
      { key: 'iq', stars: 2 },
      { key: 'tools_usage', stars: 2 },
      { key: 'time_usage_and_decisions', stars: 2 },
      { key: 'confidence', stars: 2 },
    ];
    for (const d of defaults) {
      skills.push({
        rawKey: d.key,
        name: formatSkillName(d.key),
        emoji: getSkillEmoji(d.key),
        stars: d.stars,
        max: 5,
        formattedStars: formatStars(d.stars, 5),
      });
    }
  }

  if (explicitIgn) {
    player.ign = explicitIgn;
  }

  const totalStars = skills.reduce((sum, s) => sum + s.stars, 0);
  const maxPossibleStars = skills.length * 5;
  const ratio = maxPossibleStars > 0 ? (totalStars / maxPossibleStars) : 0;

  let computedTier = 'C';
  let computedBaseElo = 100;

  if (customTier) {
    computedTier = customTier;
    if (/S|1/.test(customTier)) computedBaseElo = 250;
    else if (/A|2/.test(customTier)) computedBaseElo = 200;
    else if (/B|3/.test(customTier)) computedBaseElo = 150;
    else if (/C|4/.test(customTier)) computedBaseElo = 100;
    else if (/D|5/.test(customTier)) computedBaseElo = 50;
    else computedBaseElo = 20;
  } else {
    if (ratio >= 0.88) { computedTier = 'S'; computedBaseElo = 250; }
    else if (ratio >= 0.70) { computedTier = 'A'; computedBaseElo = 200; }
    else if (ratio >= 0.52) { computedTier = 'B'; computedBaseElo = 150; }
    else if (ratio >= 0.35) { computedTier = 'C'; computedBaseElo = 100; }
    else if (ratio >= 0.18) { computedTier = 'D'; computedBaseElo = 50; }
    else { computedTier = 'E'; computedBaseElo = 20; }
  }

  const effectiveBase = (baseElo !== 100) ? baseElo : computedBaseElo;
  const finalElo = effectiveBase + totalStars;
  const eloDiff = `+${finalElo}`;

  return {
    tester,
    player,
    skills,
    totalStars,
    maxPossibleStars,
    finalElo,
    eloDiff,
    oldRank,
    customTier: computedTier,
  };
}

module.exports = {
  parseRankInput,
  parseUserString,
  formatStars,
  formatSkillName,
  getSkillEmoji,
};
