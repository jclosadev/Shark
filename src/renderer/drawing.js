// Positions and weights are relative to the display, so the desktop overlay and
// recorded canvas share exactly the same geometry at different Windows DPI scales.
export function paintShape(ctx, shape, width, height) {
  const x = p => p.x * width, y = p => p.y * height;
  const a = shape.a, b = shape.b;
  const stroke = Math.max(1, shape.weight * width);
  ctx.save(); ctx.strokeStyle = shape.color; ctx.fillStyle = shape.color;
  ctx.lineWidth = stroke; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  if (shape.type === 'pen') {
    const points = shape.points;
    ctx.moveTo(x(points[0]), y(points[0]));
    if (points.length === 1) ctx.lineTo(x(points[0]) + .1, y(points[0]));
    else points.slice(1).forEach(p => ctx.lineTo(x(p), y(p)));
  } else if (shape.type === 'line' || shape.type === 'arrow') {
    ctx.moveTo(x(a), y(a)); ctx.lineTo(x(b), y(b));
    if (shape.type === 'arrow') {
      const angle = Math.atan2(y(b) - y(a), x(b) - x(a));
      const length = Math.max(stroke * 4, width * .012);
      ctx.moveTo(x(b) - length * Math.cos(angle - .48), y(b) - length * Math.sin(angle - .48));
      ctx.lineTo(x(b), y(b));
      ctx.lineTo(x(b) - length * Math.cos(angle + .48), y(b) - length * Math.sin(angle + .48));
    }
  } else if (shape.type === 'rect') ctx.rect(Math.min(x(a), x(b)), Math.min(y(a), y(b)), Math.abs(x(a) - x(b)), Math.abs(y(a) - y(b)));
  else if (shape.type === 'ellipse') ctx.ellipse((x(a) + x(b)) / 2, (y(a) + y(b)) / 2, Math.max(.1, Math.abs(x(b) - x(a)) / 2), Math.max(.1, Math.abs(y(b) - y(a)) / 2), 0, 0, Math.PI * 2);
  else if (shape.type === 'triangle') { ctx.moveTo((x(a) + x(b)) / 2, y(a)); ctx.lineTo(x(b), y(b)); ctx.lineTo(x(a), y(b)); ctx.closePath(); }
  else if (shape.type === 'text') {
    const fontSize = (shape.textSize || 24) * width / (shape.viewportWidth || 1920);
    ctx.font = `${shape.bold ? 700 : 400} ${fontSize}px "${shape.textFont || 'Manrope'}", sans-serif`; ctx.textBaseline = 'top';
    shape.text.split('\n').forEach((line, i) => ctx.fillText(line, x(a), y(a) + i * fontSize * 1.35));
  }
  ctx.stroke(); ctx.restore();
}
export function paintAnnotations(ctx, state, width, height) {
  state.shapes.forEach(shape => paintShape(ctx, shape, width, height));
  if (state.draft) paintShape(ctx, state.draft, width, height);
}
export function hitShape(shape, point, width, height) {
  const px = point.x * width, py = point.y * height, tolerance = 14;
  const segment = (a, b) => {
    const ax = a.x * width, ay = a.y * height, bx = b.x * width, by = b.y * height;
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(px - ax - t * dx, py - ay - t * dy) < tolerance;
  };
  if (shape.type === 'pen') return shape.points.some((p, i) => segment(p, shape.points[Math.max(0, i - 1)]));
  if (shape.type === 'line' || shape.type === 'arrow') return segment(shape.a, shape.b);
  if (shape.type === 'text') { const size=(shape.textSize||24)*width/(shape.viewportWidth||1920); return px >= shape.a.x*width-tolerance && px <= shape.a.x*width+Math.max(...shape.text.split('\n').map(line=>line.length))*size*.65 && py >= shape.a.y*height-tolerance && py <= shape.a.y*height+shape.text.split('\n').length*size*1.35; }
  return px >= Math.min(shape.a.x, shape.b.x) * width - tolerance && px <= Math.max(shape.a.x, shape.b.x) * width + tolerance && py >= Math.min(shape.a.y, shape.b.y) * height - tolerance && py <= Math.max(shape.a.y, shape.b.y) * height + tolerance;
}
