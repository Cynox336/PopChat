const { screen } = require('electron');

// True if enough of the window is on a monitor to see it and grab it.
const isOnScreen = ({ x, y, width, height }) => x !== null && y !== null
  && screen.getAllDisplays().some(({ workArea: a }) =>
    x + width > a.x + 40 && x < a.x + a.width - 40 && y + height > a.y + 40 && y >= a.y - 20 && y < a.y + a.height - 40);

// Position and size in pixels, counted from the top left corner of its monitor.
function boxOf(bounds) {
  const d = screen.getDisplayMatching(bounds).bounds;
  return { ...bounds, x: bounds.x - d.x, y: bounds.y - d.y };
}

// New bounds after typing some of the values in pixels, always inside the same monitor.
function placeBox(bounds, typed, [minWidth, maxWidth], [minHeight, maxHeight]) {
  const { bounds: d, workArea } = screen.getDisplayMatching(bounds);
  const next = boxOf(bounds);
  for (const side of ['x', 'y', 'width', 'height']) {
    const value = Number.parseFloat(typed[side]);
    if (Number.isFinite(value)) next[side] = Math.round(value);
  }
  const fit = (value, min, max) => Math.min(max, Math.max(min, value));
  const width = Math.min(d.width, fit(next.width, minWidth, maxWidth));
  const height = Math.min(d.height, fit(next.height, minHeight, maxHeight));
  return {
    x: d.x + fit(next.x, 0, d.width - width),
    y: Math.max(workArea.y, d.y + fit(next.y, 0, d.height - height)),
    width,
    height,
  };
}

module.exports = { isOnScreen, boxOf, placeBox };
