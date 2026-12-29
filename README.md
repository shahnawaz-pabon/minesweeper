<div align="center">
  <img alt="" height="96" width="96" src="./public/icon.svg" />
  <h1>Minesweeper</h1>
  <p><a href="https://shahnawaz-pabon.github.io/minesweeper/">Play it in your browser</a></p>
  <img alt="An expert board with a hint showing a safe cell and the reason" width="760" src="./docs/screenshot.png" />
</div>

## Features

- **No-guess boards.** Every board can be finished by logic alone. You can turn this off in settings.
- **Hints that explain themselves.** A hint shows a safe cell, the numbers that prove it, and why. If nothing is certain, it gives the best odds.
- **Verdict on every loss.** The game tells you how risky the fatal click was and which cells were safe. You can then rewind it.
- **Daily board.** Everyone gets the same board each day, with streaks and a result to share.
- **Beginner, intermediate, expert and custom boards**, with best times and win streaks.
- **Mouse, touch and keyboard controls**, screen reader labels, and reduced motion support.
- **Three themes**, set in Ubuntu. The game can be installed and works offline.

When you win, the mines bloom into shapla, the water lily that is the national flower of Bangladesh.

## Development

Needs Node 22.12 or later.

```sh
npm install
npm run dev        # start the dev server
npm test           # engine tests
npm run build
npm run test:e2e   # browser tests, against the build
npm run lint
npm run typecheck
```

Run `npx playwright install chromium` once before the browser tests.

| Path             | Contents                                                    |
| ---------------- | ----------------------------------------------------------- |
| `src/engine`     | Board, solver and generator. Plain functions with no React. |
| `src/game.ts`    | State and rules of the current game                         |
| `src/profile.ts` | Settings and records, saved in localStorage                 |
| `src/ui`         | React components                                            |

Built with React, TypeScript, Vite, Zustand, Vitest, Playwright and Biome.

## Deployment

Pushing to `development` runs `.github/workflows/ci.yml`. It lints, type-checks and tests the game, then deploys the tested build to GitHub Pages. Pull requests run the same checks without deploying.
