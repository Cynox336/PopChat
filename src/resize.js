const { RANGES } = require('./config');

const limit = (value, [min, max]) => Math.round(Math.min(max, Math.max(min, value)));

// New position when dragging ("move") or new size when pulling an edge ("e", "nw"…).
// When resizing, the opposite side stays in place.
function resizeBounds(start, edge, dx, dy) {
  if (edge === 'move') return { ...start, x: Math.round(start.x + dx), y: Math.round(start.y + dy) };
  const { x, y } = start;
  let { width, height } = start;
  if (edge.includes('e')) width += dx;
  if (edge.includes('w')) width -= dx;
  if (edge.includes('s')) height += dy;
  if (edge.includes('n')) height -= dy;
  width = limit(width, RANGES.gameWidth);
  height = limit(height, RANGES.gameHeight);
  return {
    x: edge.includes('w') ? x + start.width - width : x,
    y: edge.includes('n') ? y + start.height - height : y,
    width,
    height,
  };
}

module.exports = { resizeBounds };
