# Cyber//Attack - Protocol: Overdrive

Cyber//Attack is a cyberpunk browser arcade shooter built with HTML, CSS, and vanilla JavaScript. You pilot a ship inside a neon grid, dodge and destroy waves of enemies, stack weapon powerups, and fight bosses every 5 waves.

![Cyber//Attack gameplay screenshot](./screenshot.png)

## Why I Made This

I wanted to practice building a full website styled with custom CSS effects (like a 3D perspective grid, CRT scanlines, glitch text, and live color themes) and pair it with a playable HTML5 Canvas game instead of just making a static page.

## Setup & Running Locally

No frameworks, dependencies, or build tools are needed.

1. Clone the repository:
   `git clone [https://github.com/Zohair-M/CSS-based-Game.git](https://github.com/Zohair-M/CSS-based-Game)`
2. Open the project folder and double-click `index.html` to run it in your browser, or start a quick local server:
   `python3 -m http.server 8080`
3. Open `http://localhost:8080` in Chrome, Firefox, Edge, or Safari.

## Usage & Controls

- **Move:** `W A S D` or `Arrow Keys`
- **Aim & Shoot:** `Mouse` (or click **AUTO-FIRE** in the HUD)
- **Phase Dash:** `Shift` or `Right-Click` (gives brief invulnerability to dodge shots)
- **EMP Blast:** `Space` when EMP charge reaches 100%
- **Pause / Fullscreen:** `P` or `Esc` to pause, `F` for fullscreen
- **Customization:** Use the navbar swatches to switch between 5 live neon color themes (Cyber, Matrix, Solar, Violet, Ice) and toggle CRT scanlines in the HUD.

## Features

- Wave system with 3-second repair breaks (`+15` hull) between waves
- Boss fights every 5 waves (chases the player, fires aimed spreads/rings, and telegraphs lunge attacks)
- Boss-only weapon drops (`3X` spread and `LZR` beam) that stack durations, upgrade to Twin Lasers, and combine into a 3X Laser Spread
- Combo multiplier that scales both score and weapon damage (`+20%` per combo level)
- Custom canvas reticle with hit-marker flashes
- Procedural sound effects built with the Web Audio API
- Persistent high score, max wave, max combo, and Top-5 run history saved in `localStorage`

## Credits & AI Disclosure

- CSS theme system and layout were inspired by [cybercore-css](https://sebyx07.github.io/cybercore-css/).
- **AI Disclosure:** I used an AI assistant to help brainstorm game mechanics, explain CSS/Canvas concepts, and debug JavaScript errors (such as scope/brace bugs and collision logic) while I customized and built the project.