# ◈ Warzone Intelligence - Real-Time AI Global Conflict Monitor

**Warzone Intelligence** is a powerful, AI-driven 3D data visualization tool that provides real-time tracking and intelligence on active global conflicts and wars. Built with high-performance WebGL rendering via Globe.gl, this project transforms live web data into an immersive, interactive planetary dashboard.

It automatically searches the web for the latest armed conflicts using OpenAI's cutting-edge models, categorizes them by severity, and renders them onto a stunning, satellite-quality NASA Blue Marble 3D Earth.

![Warzone Intelligence Screenshot](assets/screenshot.png)

<video width="100%" controls>
  <source src="assets/demo.webm" type="video/webm">
  Your browser does not support the video tag.
</video>

## ✨ Key Features

- **Real-Time Data Extraction via AI Web Search:** Leverages OpenAI's `gpt-4o-search-preview` to dynamically fetch, parse, and standardize intelligence on the world's most critical armed conflicts.
- **Immersive 3D Globe Visualization:** Renders a gorgeous, interactive 3D Earth with a high-resolution topology and atmosphere.
- **Dynamic Conflict Overlays:**
  - Pulsing, severity-coded markers on conflict zones.
  - Animated, color-coded trajectory arcs representing different weapon types (e.g., Ballistic Missiles, Drones, Naval Strikes).
  - Highlighting of contested territory and country borders using GeoJSON.
- **Detailed Intelligence Panels:** Clicking on any conflict zone smoothly animates the camera to the location and opens an intelligence panel featuring:
  - Live situation overviews and the latest breaking news.
  - Key figures such as casualties, displacement numbers, and front line scope.
  - Detailed lists of active weapon systems utilized by both sides.
- **Robust Fallback Systems:** If live search is unavailable, the system intelligently falls back to OpenAI's knowledge base, and ultimately to high-quality, verified static data, ensuring the app is always functional.
- **Zero-Dependency Backend:** The entire server is a single file (`warzone-server.js`) that uses only built-in Node.js modules (`http`, `https`), meaning no `npm install` is required to run the server.

---

## 🚀 Quick Start

Get the intelligence globe running on your machine in seconds.

### Prerequisites
- **Node.js** (v18.0.0 or higher recommended)

### Run the Server

```bash
# Clone the repository (if you haven't already)
# git clone <repository-url>
# cd warzone-intelligence

# Start the server (No npm install needed!)
node warzone-server.js
```

Open your browser and navigate to **http://localhost:3000** to view the live dashboard.

---

## 🛠️ How It Works (Architecture & Data Flow)

The system operates through a seamless integration of modern web technologies and AI models:

1. **The Client Request:** When you visit the page, the browser requests the global state.
2. **AI Data Fetching:** The Node.js server constructs a highly specific prompt and queries the OpenAI API.
   - **Tier 1:** Attempts to use `gpt-4o-search-preview` for real-time web search.
   - **Tier 2:** If Tier 1 fails, uses the Responses API with the `web_search_preview` tool.
   - **Tier 3:** Falls back to standard `gpt-4o` relying on its training data.
   - **Tier 4:** Defaults to a comprehensive hardcoded dataset if offline or all APIs fail.
3. **Data Parsing:** The AI returns a strict JSON array containing structured intelligence (lat/lng, severity, casualties, weapons, etc.).
4. **3D Rendering:** The frontend uses **Globe.gl** (built on Three.js) to map the JSON data onto the 3D globe, calculating arc trajectories and animating markers.

---

## 🎯 Arc Color Key (Weapon Types)

The animated arcs on the globe represent various weapon deployments. Here is the color-coding system:

| Color | Weapon Type |
|-------|------------|
| 🔴 **Red** | Ballistic Missile |
| 🟠 **Orange** | Cruise Missile |
| 🟡 **Yellow** | Rocket / MLRS |
| 🟣 **Purple** | Drone / UCAV |
| 🔵 **Cyan** | Naval Strike |
| 🟢 **Green** | HIMARS |
| ⚪ **White** | Airstrike / Intercept |

---

## 🕹️ Controls & Interaction

Navigate the 3D environment with ease:

| Action | Result |
|--------|--------|
| **Left Click + Drag** | Rotate the globe |
| **Scroll Wheel** | Zoom in / Zoom out |
| **Click a Marker** | Fly to the location & open the Intelligence Panel |
| **Click the Ocean/Space**| Close the Intelligence Panel & zoom out |

---

## ☁️ Deployment

Deploying Warzone Intelligence is incredibly straightforward. It can be hosted on almost any platform that supports Node.js (e.g., Railway, Render, Heroku, Fly.io, or a basic VPS).

### Production Setup

For production, you should set your own OpenAI API key as an environment variable to ensure reliable live data fetching.

```bash
# Set your OpenAI API key
export OPENAI_API_KEY="your-api-key-here"

# Start the server
node warzone-server.js
```

A `railway.json` file is included for instant, zero-config deployment on Railway.

---

## 📜 Disclaimer

*This application sources data autonomously via AI web search and large language models. The information presented is for educational, informational, and visualization purposes only. It may not always reflect the absolute latest ground truth or nuanced geopolitical realities.*

## 🏷️ Keywords

`#DataVisualization` `#3DEarth` `#GlobeGL` `#ThreeJS` `#OpenAI` `#RealTimeData` `#ConflictMonitor` `#OSINT` `#NodeJS` `#WebScraping`