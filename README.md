# THE FLOOR IS LAVA

A colorful, fast-paced 2D arcade platformer built with React and HTML5 Canvas. Guide a cartoon adventurer across floating platforms, collect coins, avoid dangerous spikes, and keep climbing before the rising lava catches up.

![THE FLOOR IS LAVA main menu](docs/screenshots/main-menu.png)

## Game Features

- Responsive side-to-side movement and variable-height jumping
- Canvas-based gravity, velocity, and platform collision physics
- Procedurally extending platform layout for continuous climbing
- Static and moving platforms with hazardous spike obstacles
- Rising animated lava that becomes faster as the run continues
- Collectible coins worth bonus points
- Score system based on survival time, climbing height, and coins
- Animated cartoon player, lava waves, smoke, sparks, and particles
- Pause, restart, main-menu, instructions, and game-over screens
- Persistent high score and sound preference using `localStorage`
- Keyboard controls for desktop and touch controls for mobile devices
- Responsive layouts for desktop, tablet, mobile, and landscape screens
- Reduced-motion support for players who prefer less interface animation

## Technologies Used

- [React](https://react.dev/) 19
- JavaScript (ES modules)
- [HTML5 Canvas](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API)
- CSS3 animations and responsive media queries
- [Vite](https://vite.dev/) 8
- [Lucide React](https://lucide.dev/) icons
- pnpm

## Installation

### Prerequisites

- Node.js 22 or newer
- pnpm 10 or newer

Clone the repository and install the locked dependencies:

```bash
git clone https://github.com/swastiks795-dev/THE-FLOOR-IS-LAVA.git
cd THE-FLOOR-IS-LAVA
pnpm install --frozen-lockfile
```

## Run Locally

Start the Vite development server:

```bash
pnpm dev
```

Open the URL printed by Vite, usually [http://localhost:5173](http://localhost:5173).

To create an optimized production build:

```bash
pnpm build
```

The production files will be generated in `dist/`.

## Controls

### Keyboard

| Action | Controls |
| --- | --- |
| Move left | `Left Arrow` or `A` |
| Move right | `Right Arrow` or `D` |
| Jump | `Space`, `Up Arrow`, or `W` |
| Pause or resume | `Escape` |

Release the jump key early to perform a shorter hop.

### Mobile

- Use the on-screen left and right buttons to move.
- Press and hold the **JUMP** button for a full jump.
- Tap the pause button in the top-right HUD to pause the game.
- Mobile controls appear automatically on touch devices and smaller screens.

## Screenshots

### Main Menu

![Main menu with animated volcanic background](docs/screenshots/main-menu.png)

The interface includes the animated lava backdrop, high-score display, sound control, gameplay guide, and a direct start button. During a run, the canvas displays the character, platforms, coins, hazards, rising lava, score, timer, and responsive controls.

## Project Structure

```text
THE-FLOOR-IS-LAVA/
├── .figma/make/           # Figma Make install and preview scripts
├── docs/screenshots/      # Project screenshots
├── src/
│   ├── App.jsx            # Game engine, canvas rendering, and UI components
│   ├── main.jsx           # React application entry point
│   └── styles.css         # Responsive styling and animations
├── index.html
├── package.json
└── pnpm-lock.yaml
```

## Future Improvements

- Additional character skins and unlockable cosmetics
- More obstacle types and platform themes
- Power-ups such as shields, double jumps, and coin magnets
- Online leaderboards and player profiles
- Gamepad support
- Challenge modes and daily runs
- Additional sound effects and an original soundtrack

## Author

Created by [swastiks795-dev](https://github.com/swastiks795-dev).

Repository: [github.com/swastiks795-dev/THE-FLOOR-IS-LAVA](https://github.com/swastiks795-dev/THE-FLOOR-IS-LAVA)

## License

No license has been specified. All rights are reserved by the project author.
