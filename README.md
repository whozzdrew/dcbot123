# Discord Player Evaluation & Ranking Bot 🎮⚡

A Discord bot for testing and ranking players. It dynamically parses custom skills and star ratings, calculates ELO and rank tiers, and generates test result cards with glowing iridescent borders, avatars, rank badges, and Discord embeds.

---

## ✨ Features

- **Dynamic Skill Parsing:** Put whatever skills you want (`speed:2`, `iq:1`, `gamesense:3`, `gameplay:5`, `aim:4`, `"time usage & decisions":2`, etc.).
- **Flexible Role Syntax:**
  - `@Drew vs @zxcv speed:2 iq:1`
  - Explicit role tags: `@drew:tester vs @zxcv:player` or `@zxcv:player vs @drew:tester`
  - Custom in-game names (IGN): `@drew:tester vs @zxcv:player:diquuuu` or `@drew vs @zxcv ign:diquuuu`
- **Dynamic Star System (`:1` to `:5`):**
  - Converts numbers into filled and empty stars: `⭐⭐☆☆☆ 2/5`.
  - Calculates total stars (e.g. `10/25`).
- **Automatic ELO & Rank Calculation:**
  - Computes final ELO (`100` base + stars = `110 ELO`).
  - Tier determination: E, D, C, B, A, S, SS, SSS with glowing claw emblem and tier badges.
- **Image Generation:**
  - High resolution card with glowing iridescent border, dark cat/atmospheric silhouettes, circular user avatars, rank progression, and ELO diff badge.
- **Dual Support:**
  - Slash command: `/rank`
  - Chat text command: `!rank` or `/rank` in messages!

---

## 🚀 Commands & Usage

### 1. Basic Evaluation
```bash
/rank query: @Drew vs @zxcv speed:2 iq:1 gamesense:3
```
*Or as a chat message:*
```bash
!rank @Drew vs @zxcv speed:2 iq:1 gamesense:3
```

### 2. Explicit Role Tags (`:tester` & `:player`)
You can tag who is tester and who is player in any order:
```bash
!rank @drew:tester vs @zxcv:player speed:2 iq:1 gamesense:3
```
Or swapped:
```bash
!rank @zxcv:player vs @drew:tester gameplay:5 aim:4 movement:3
```

### 3. Adding In-Game Names (IGN)
```bash
!rank @drew:tester vs @zxcv:player:diquuuu speed:2 iq:2 tools_usage:2
```
or:
```bash
!rank @drew vs @zxcv ign:diquuuu speed:2 iq:2
```

### 4. Custom Skills & Multi-Word Stats
You are not restricted to specific stats—pass any stat name you want:
```bash
!rank @Drew vs @zxcv speed:3 iq:4 gameplay:5 aim:4 clutch:3 positioning:2
```
For stats with spaces, use quotes or underscores:
```bash
!rank @drew:tester vs @zxcv:player "time usage & decisions":3 tools_usage:4 confidence:2
```

---

## 🛠️ Setup Instructions

### 1. Requirements
- Node.js v18 or higher

### 2. Clone and Install
```bash
git clone https://github.com/whozzdrew/dcbot123.git
cd dcbot123
npm install
```

### 3. Configure `.env`
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Fill in your credentials:
```env
DISCORD_TOKEN=your_bot_token_here
CLIENT_ID=your_application_client_id_here
GUILD_ID=your_guild_id_here_optional
```

> [!NOTE]
> Make sure to enable **Privileged Gateway Intents** (specifically **Message Content Intent** and **Server Members Intent**) in the [Discord Developer Portal](https://discord.com/developers/applications) under your bot's **Bot** tab.

### 4. Deploy Slash Commands (Optional)
```bash
npm run deploy
```

### 5. Start the Bot
```bash
npm start
```
