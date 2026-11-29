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
 * Parses a user token such as:
 * - <@123456789>:tester
 * - <@123456789>:player:diquuuu
 * - @user:tester
 * - @user:player
 * - @user(diquuuu)
 * - @user
 */
function parseUserToken(token) {
  if (!token) return null;

  let mention = null;
  let id = null;
  let rawName = token;
  let role = null; // 'TESTER' | 'PLAYER' | null
  let ign = null;

  // Extract Discord mention <@123456789> or <@!123456789>
  const mentionMatch = token.match(/<@!?(\d+)>/);
  if (mentionMatch) {
    id = mentionMatch[1];
    mention = mentionMatch[0];
  }

  // Check for parenthesis IGN: @user(diquuuu)
  const parenMatch = token.match(/\(([^)]+)\)/);
  if (parenMatch) {
    ign = parenMatch[1].trim();
    token = token.replace(/\([^)]+\)/, '');
  }

  // Split by colon
  const parts = token.split(':').map(p => p.trim()).filter(Boolean);

  if (parts.length > 0) {
    rawName = parts[0];
  }

  for (let i = 1; i < parts.length; i++) {
    const p = parts[i].toLowerCase();
    if (p === 'tester' || p === 'test' || p === 't') {
      role = 'TESTER';
    } else if (p === 'player' || p === 'p') {
      role = 'PLAYER';
    } else {
      ign = parts[i];
    }
  }

  return {
    raw: token,
    id,
    mention,
    name: rawName,
    role,
    ign,
  };
}

/**
 * Parse the full command input string
 */
function parseRankInput(inputStr, defaultTesterUser = null) {
  if (!inputStr) {
    throw new Error('No input provided. Example: `/rank query: @Drew vs @zxcv speed:2 iq:1 gamesense:3`');
  }

  let cleanInput = inputStr.trim().replace(/^(\/|!)?rank\s+/i, '');

  let tester = null;
  let player = null;
  const skills = [];
  let explicitIgn = null;
  let oldRank = 'Unranked';
  let baseElo = 100;
  let customTier = null;

  // Extract tokens (supporting quoted strings)
  const tokens = [];
  const regex = /"([^"]+)"|'([^']+)'|(\S+)/g;
  let match;
  while ((match = regex.exec(cleanInput)) !== null) {
    tokens.push(match[1] || match[2] || match[3]);
  }

  // Find 'vs' or 'v' separator
  const vsIndex = tokens.findIndex(t => /^(vs|v)$/i.test(t));

  if (vsIndex !== -1 && vsIndex >= 1 && vsIndex < tokens.length - 1) {
    // Both users specified with 'vs'
    const u1 = parseUserToken(tokens[vsIndex - 1]);
    const u2 = parseUserToken(tokens[vsIndex + 1]);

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
      // Default: First is TESTER, Second is PLAYER
      tester = u1;
      tester.role = 'TESTER';
      player = u2;
      player.role = 'PLAYER';
    }
  } else {
    // Look for user tokens in input
    const userTokens = [];
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t.includes('@') || t.includes(':player') || t.includes(':tester')) {
        userTokens.push({ token: t, index: i });
      }
    }

    if (userTokens.length >= 2) {
      // Two users without explicit 'vs'
      const u1 = parseUserToken(userTokens[0].token);
      const u2 = parseUserToken(userTokens[1].token);

      if (u1.role === 'PLAYER' && u2.role === 'TESTER') {
        player = u1;
        tester = u2;
      } else if (u1.role === 'TESTER' && u2.role === 'PLAYER') {
        tester = u1;
        player = u2;
      } else {
        tester = u1;
        tester.role = 'TESTER';
        player = u2;
        player.role = 'PLAYER';
      }
    } else if (userTokens.length === 1) {
      const u = parseUserToken(userTokens[0].token);

      // Check if user tagged themselves without specifying a player
      if (defaultTesterUser && u.id && u.id === defaultTesterUser.id && u.role !== 'PLAYER') {
        throw new Error(
          '⚠️ You tagged yourself! Please specify the player you are evaluating.\nExample: `/rank query: @Player speed:2 iq:1` or `/rank query: @Drew vs @Player speed:2 iq:1`'
        );
      }

      if (u.role === 'TESTER') {
        tester = u;
      } else {
        // Single user is the PLAYER being tested
        player = u;
        player.role = 'PLAYER';
      }
    }
  }

  // If tester is not defined, author is the TESTER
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
      '⚠️ Missing player! Please specify the player to evaluate.\nExample: `/rank query: @Drew vs @zxcv speed:2 iq:1` or `/rank query: @zxcv speed:2 iq:1`'
    );
  }

  // Parse stats and attributes
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (vsIndex !== -1 && (i === vsIndex - 1 || i === vsIndex || i === vsIndex + 1)) {
      continue;
    }
    // Skip tokens that are user mentions
    if (t.startsWith('<@') || t.startsWith('@')) {
      continue;
    }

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
        let starsVal = val.includes('/') ? val.split('/')[0] : val;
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
  const finalElo = baseElo + totalStars;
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
    customTier,
  };
}

module.exports = {
  parseRankInput,
  parseUserToken,
  formatStars,
  formatSkillName,
  getSkillEmoji,
};
