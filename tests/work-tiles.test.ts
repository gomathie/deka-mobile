import { placeTiles } from '../src/lib/work-tiles';

const height = (tiles: { tall: boolean }[]) => tiles.reduce((sum, tile) => sum + (tile.tall ? 2 : 1), 0);

// Why: the server's flags decide how many areas a person has. The approved
// mockup shows nine; an operator has three and an accountant five, and none
// of them may get a hole in the grid or lose an area.
it.each([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10])('shows all %i areas without a hole', count => {
  const items = Array.from({ length: count }, (_, i) => i);
  const { left, right, wide } = placeTiles(items);
  expect([...left, ...right, ...(wide ? [wide] : [])].map(tile => tile.item).sort((a, b) => a - b)).toEqual(items);
  expect(height(left)).toBe(height(right));
});
