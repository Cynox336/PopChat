const { RANGES } = require('./config');

const limit = (value, [min, max]) => Math.round(Math.min(max, Math.max(min, value)));

// New position when dragging ("move") or new size when pulling an edge ("e", "nw"…).
// When resizing, the opposite side stays in place.
function resizeBounds(start, edge, dx, dy, widths = RANGES.gameWidth, heights = RANGES.gameHeight) {
  if (edge === 'move') return { ...start, x: Math.round(start.x + dx), y: Math.round(start.y + dy) };
  const { x, y } = start;
  let { width, height } = start;
  if (edge.includes('e')) width += dx;
  if (edge.includes('w')) width -= dx;
  if (edge.includes('s')) height += dy;
  if (edge.includes('n')) height -= dy;
  width = limit(width, widths);
  height = limit(height, heights);
  return {
    x: edge.includes('w') ? x + start.width - width : x,
    y: edge.includes('n') ? y + start.height - height : y,
    width,
    height,
  };
}

// Alert pages draw at a fixed size, made for a source of 800 x 600. This zoom always gives them
// at least that room, so a smaller window shrinks the alert instead of cutting it.
const alertsZoom = (width, height) => Math.min(5, Math.max(0.25, Math.min(width / 800, height / 600)));

module.exports = { alertsZoom, resizeBounds };
