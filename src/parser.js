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
};

/**
 * Get emoji for a skill name
 */
function getSkillEmoji(skillName) {
  const normalized = skillName.toLowerCase().replace(/[^a-z0-9_]/g, '');
  if (EMOJI_MAP[normalized]) return EMOJI_MAP[normalized];

  // Partial match
  for (const [key, emoji] of Object.entries(EMOJI_MAP)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return emoji;
    }
  }

  // Fallback emojis
  return '✨';
}

/**
 * Format skill name for display
 */
function formatSkillName(rawName) {
  // If user provided exact casing, respect it if sensible, or format cleanly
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
 * Parses a player/tester token such as:
 * - @user:tester
 * - @user:player
 * - @user:player:diquuuu
 * - @user:diquuuu
 * - @user(diquuuu)
 * - @user
 * - user:tester
 */
function parseUserToken(token) {
  if (!token) return null;

  let mention = null;
  let id = null;
  let name = token;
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
    ign = parenMatch[1];
    token = token.replace(/\([^)]+\)/, '');
  }

  // Split by colon
  // Examples: "@drew:tester", "@zxcv:player:diquuuu", "@zxcv:player", "@zxcv:diquuuu"
  const parts = token.split(':').map(p => p.trim()).filter(Boolean);

  if (parts.length > 0) {
    name = parts[0];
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

  return { raw: token, id, mention, name, role, ign };
}

/**
 * Parse the full command input string
 * 
 * Examples:
 * - @Drew vs @zxcv speed:2 iq:1 gamesense:3
 * - @drew:tester vs @zxcv:player speed:2 iq:1 gamesense:3
 * - @zxcv:player vs @drew:tester speed:2 iq:1
 * - @drew:tester vs @zxcv:player:diquuuu speed:2 iq:1 tools_usage:2
 */
function parseRankInput(inputStr, defaultTesterUser = null) {
  if (!inputStr) throw new Error('No input provided. Example: `/rank @Drew vs @zxcv speed:2 iq:1 gamesense:3`');

  let cleanInput = inputStr.trim();
  // Remove leading /rank or !rank if present
  cleanInput = cleanInput.replace(/^(\/|!)?rank\s+/i, '');

  let tester = null;
  let player = null;
  const skills = [];
  let ign = null;
  let oldRank = 'Unranked';
  let baseElo = 100;
  let customTier = null;

  // Handle key-value pairs and quoted strings
  // Regex to match:
  // 1. Quoted key:value or quoted strings
  // 2. vs
  // 3. key:value
  // 4. plain words
  const tokens = [];
  const regex = /"([^"]+)"|'([^']+)'|(\S+)/g;
  let match;
  while ((match = regex.exec(cleanInput)) !== null) {
    tokens.push(match[1] || match[2] || match[3]);
  }

  // Check if there is a 'vs' or 'v' separator for players
  const vsIndex = tokens.findIndex(t => /^(vs|v)$/i.test(t));

  let tokenIndex = 0;

  if (vsIndex !== -1 && vsIndex >= 1 && vsIndex < tokens.length - 1) {
    // Left of vs: user 1
    const user1Token = tokens[vsIndex - 1];
    // Right of vs: user 2
    const user2Token = tokens[vsIndex + 1];

    const u1 = parseUserToken(user1Token);
    const u2 = parseUserToken(user2Token);

    // Determine roles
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
    } else {
      // Default: User 1 is TESTER, User 2 is PLAYER
      tester = u1;
      tester.role = 'TESTER';
      player = u2;
      player.role = 'PLAYER';
    }

    // Advance tokens to skip parsed users
    // Remove the two user tokens and 'vs' from processing for stats
    tokenIndex = vsIndex + 2;
  } else {
    // No 'vs' found: check first token
    if (tokens.length > 0 && (tokens[0].includes('@') || tokens[0].includes(':player') || tokens[0].includes(':tester'))) {
      const u = parseUserToken(tokens[0]);
      if (u.role === 'TESTER') {
        tester = u;
      } else {
        player = u;
        player.role = 'PLAYER';
      }
      tokenIndex = 1;
    }
  }

  // If tester is not defined, use defaultTesterUser (e.g. author of command)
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

  // Parse remaining tokens for stats & attributes
  for (let i = 0; i < tokens.length; i++) {
    // If this token was part of the player vs tester segment before tokenIndex, skip
    if (vsIndex !== -1 && (i === vsIndex - 1 || i === vsIndex || i === vsIndex + 1)) {
      continue;
    }

    const t = tokens[i];
    if (t.includes(':')) {
      const colonIdx = t.indexOf(':');
      const key = t.slice(0, colonIdx).trim();
      const val = t.slice(colonIdx + 1).trim();

      const lKey = key.toLowerCase();

      if (lKey === 'ign' || lKey === 'player_ign') {
        ign = val;
      } else if (lKey === 'old_rank' || lKey === 'old' || lKey === 'previous') {
        oldRank = val;
      } else if (lKey === 'base' || lKey === 'base_elo') {
        baseElo = parseInt(val, 10) || baseElo;
      } else if (lKey === 'tier' || lKey === 'rank') {
        customTier = val.toUpperCase();
      } else {
        // Skill stat: e.g. speed:2 or gamesense:3 or time_usage:4/5
        let starsVal = val;
        if (starsVal.includes('/')) {
          starsVal = starsVal.split('/')[0];
        }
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

  // If default skills requested or no skills provided, fallback to standard set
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

  // Player IGN
  if (player) {
    if (ign) {
      player.ign = ign;
    } else if (!player.ign) {
      player.ign = player.name.replace(/<@!?\d+>/g, '').trim() || 'Player';
    }
  }

  // Calculate total stars & ELO
  const totalStars = skills.reduce((sum, s) => sum + s.stars, 0);
  const maxPossibleStars = skills.length * 5;
  const finalElo = baseElo + totalStars; // 1 star = 1 ELO (e.g. 100 + 10 = 110)
  const eloDiff = `+${finalElo}`;

  return {
    tester: tester || { name: 'Tester', role: 'TESTER', ign: 'Tester', id: null },
    player: player || { name: 'Player', role: 'PLAYER', ign: 'Player', id: null },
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
