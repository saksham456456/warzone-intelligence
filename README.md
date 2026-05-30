# ◈ Warzone Intelligence

**AI-powered real-time global conflict intelligence globe**

A full-screen 3D Earth (Globe.gl) that fetches live armed conflict data via OpenAI web search and renders it with animated missile arcs, pulsing conflict markers, country border highlights, and a detailed intelligence panel for each conflict zone.

---

## Quick Start

```bash
node warzone-server.js
```

Open → **http://localhost:3000**

No npm install needed. Uses only Node.js built-in modules (`http`, `https`).

---

## How It Works

- **Globe.gl** renders a NASA Blue Marble satellite-quality 3D Earth
- On load, the server calls **OpenAI `gpt-4o-search-preview`** with live web search enabled
- Real-time conflict data is fetched, parsed, and rendered as:
  - Pulsing HTML markers on each conflict zone
  - Animated missile/drone/strike arc trajectories (color-coded by weapon type)
  - Country border polygon highlights
  - Floating conflict name labels
- Click any conflict zone → camera flies in + intelligence panel slides open with:
  - Live-fetched situation overview & latest news
  - Key figures (casualties, displacement, front line, territory)
  - Both sides' active weapons systems

## Fallback Chain

1. `gpt-4o-search-preview` — live web search
2. Responses API with `web_search_preview` tool
3. `gpt-4o` — training data (accurate through early 2025)
4. Static hardcoded data — always works offline

---

## Arc Color Key

| Color | Weapon Type |
|-------|------------|
| 🔴 Red | Ballistic Missile |
| 🟠 Orange | Cruise Missile |
| 🟡 Yellow | Rocket / MLRS |
| 🟣 Purple | Drone / UCAV |
| 🔵 Cyan | Naval Strike |
| 🟢 Green | HIMARS |
| ⚪ White | Airstrike |

---

## Controls

| Action | Result |
|--------|--------|
| Drag | Rotate globe |
| Scroll | Zoom in/out |
| Click marker | Open intelligence panel |
| Click globe | Close panel |

---

## Deploy

Push to any Node.js host (Railway, Render, Fly.io, VPS):

```bash
# Set API key as env var for production
export OPENAI_API_KEY=your_key_here
node warzone-server.js
```

---

*Data sourced via OpenAI web search. For informational purposes only.*
