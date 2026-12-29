import { expect, type Page, test } from '@playwright/test';
import { OPEN, openFrom } from '../src/engine/board';
import { dailyBoard } from '../src/engine/daily';

// The daily board depends only on the date, so fixing the clock tells the tests where the mines are.
const DAY = '2026-12-29';
const { board, start } = dailyBoard(DAY);
const opening = new Uint8Array(board.mineMap.length);
openFrom(board, opening, start);
const mines = [...board.mineMap.keys()].filter((i) => board.mineMap[i]);
const safeHidden = [...opening.keys()].filter((i) => opening[i] !== OPEN && !board.mineMap[i]);

const cell = (page: Page, i: number) => page.locator(`[data-i="${i}"]`);

async function openDaily(page: Page) {
  await page.clock.install({ time: new Date(`${DAY}T10:00:00`) });
  await page.goto('./');
  await page.getByRole('button', { name: 'Daily' }).click();
}

/** Clicks each cell that is still closed. Positions are measured once, as the board never moves. */
async function openSafe(page: Page, cells: number[]) {
  await cell(page, 0).scrollIntoViewIfNeeded();
  const boxes = await page.locator('[data-i]').evaluateAll((els) =>
    els.map((el) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return { x: x + width / 2, y: y + height / 2 };
    }),
  );
  for (const i of cells) {
    if (await cell(page, i).evaluate((el) => el.classList.contains('closed'))) {
      await page.mouse.click(boxes[i]!.x, boxes[i]!.y);
    }
  }
}

test('the first click always opens an area', async ({ page }) => {
  await page.goto('./');
  await cell(page, 0).click();
  await expect(cell(page, 0)).toHaveAccessibleName('Row 1, column 1, empty');
  expect(await page.locator('.cell.open').count()).toBeGreaterThan(3);
});

test('winning the daily board records it and offers to share', async ({ page }) => {
  await openDaily(page);
  await openSafe(page, safeHidden);
  await expect(page.getByText(/Cleared in/)).toBeVisible();
  await expect(page.getByText('1 day in a row.')).toBeVisible();
  await expect(page.locator('.bloom')).toHaveCount(mines.length);
  await expect(page.getByRole('button', { name: 'Share result' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Your records' }).click();
  await expect(page.getByText('Daily board: 1 win, current streak 1 day.')).toBeVisible();
});

test('a loss can be rewound, and the game goes on', async ({ page }) => {
  await openDaily(page);
  await cell(page, mines[0]!).click();
  await expect(page.getByText('You hit a mine')).toBeVisible();
  await expect(page.locator('.mark-missed').first()).toBeVisible();
  await page.getByRole('button', { name: 'Rewind last move' }).click();
  await expect(page.getByText('You hit a mine')).toBeHidden();
  await openSafe(page, safeHidden);
  await expect(page.getByText(/Cleared in/)).toBeVisible();
});

test('a hint points at a safe cell and gives the reason', async ({ page }) => {
  await openDaily(page);
  await page.getByRole('button', { name: 'Hint' }).click();
  await expect(page.getByText(/ safe\.$/)).toBeVisible();
  const targets = await page
    .locator('.mark-safe')
    .evaluateAll((els) => els.map((el) => Number((el as HTMLElement).dataset.i)));
  expect(targets.length).toBeGreaterThan(0);
  for (const i of targets) expect(board.mineMap[i]).toBe(0);
});

test('flag mode places flags, and flagged cells do not open', async ({ page }) => {
  await openDaily(page);
  await page.getByRole('button', { name: 'Flag', exact: true }).click();
  await cell(page, mines[0]!).click();
  await expect(cell(page, mines[0]!)).toHaveAccessibleName(/flagged/);
  await expect(page.getByLabel(`${mines.length - 1} mines left to flag`)).toBeVisible();
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await cell(page, mines[0]!).click();
  await expect(cell(page, mines[0]!)).toHaveAccessibleName(/flagged/);
});

test('press and hold flags a cell once', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch only');
  await openDaily(page);
  const target = cell(page, mines[0]!);
  const box = (await target.boundingBox())!;
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await page.clock.runFor(600);
  await expect(target).toHaveAccessibleName(/flagged/);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.clock.runFor(600);
  await expect(target).toHaveAccessibleName(/flagged/);
});

test('right-click flags, and a satisfied number opens its neighbours', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'mouse only');
  await openDaily(page);
  for (const i of mines) await cell(page, i).click({ button: 'right' });
  const width = board.width;
  const near = (a: number, b: number) =>
    a !== b &&
    Math.abs((a % width) - (b % width)) <= 1 &&
    Math.abs(Math.floor(a / width) - Math.floor(b / width)) <= 1;
  const number = [...opening.keys()].find(
    (i) => opening[i] === OPEN && safeHidden.some((s) => near(i, s)),
  )!;
  await cell(page, number).click();
  for (const s of safeHidden.filter((i) => near(number, i))) {
    await expect(cell(page, s)).toHaveClass(/open/);
  }
});

test('the board can be played from the keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard only');
  await openDaily(page);
  await cell(page, 0).focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await expect(cell(page, board.width + 1)).toBeFocused();
  const target = mines[0]!;
  await cell(page, target).focus();
  await page.keyboard.press('f');
  await expect(cell(page, target)).toHaveAccessibleName(/flagged/);
});

test('settings and custom boards apply and persist', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByText('Monsoon').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'monsoon');
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Custom' }).click();
  await page.getByLabel('Columns').fill('8');
  await page.getByLabel('Rows').fill('7');
  await page.getByRole('button', { name: 'Play this board' }).click();
  await expect(page.locator('.cell')).toHaveCount(56);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'monsoon');
  await expect(page.locator('.cell')).toHaveCount(56);
});

test('the page never scrolls sideways', async ({ page }) => {
  await page.goto('./');
  for (const level of ['Daily', 'Beginner', 'Intermediate', 'Expert']) {
    await page.getByRole('button', { name: level }).click();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, level).toBeLessThanOrEqual(0);
  }
});
