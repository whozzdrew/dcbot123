const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '../data/players.json');

function ensureDb() {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify({}, null, 2), 'utf-8');
  }
}

function normalizeKey(str) {
  if (!str) return '';
  return str.toLowerCase().replace(/<@!?(\d+)>/g, '$1').trim();
}

function getPlayer(key) {
  ensureDb();
  try {
    const data = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
    const norm = normalizeKey(key);
    return data[norm] || null;
  } catch (err) {
    console.error('Error reading db:', err);
    return null;
  }
}

function savePlayer(key, playerData) {
  ensureDb();
  try {
    const data = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
    const norm = normalizeKey(key);
    data[norm] = {
      ...playerData,
      updatedAt: new Date().toISOString(),
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
    return data[norm];
  } catch (err) {
    console.error('Error writing to db:', err);
  }
}

function resetPlayer(key) {
  ensureDb();
  try {
    const data = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
    const norm = normalizeKey(key);
    if (data[norm]) {
      delete data[norm];
      fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
      return true;
    }
    return false;
  } catch (err) {
    console.error('Error resetting player:', err);
    return false;
  }
}

module.exports = {
  getPlayer,
  savePlayer,
  resetPlayer,
};
