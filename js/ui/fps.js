// Frame counter for phone testing: average, and the slowest single frame,
// over the last second.
export function startFps(node, onSample) {
  let frames = 0, slowest = 0, last = performance.now(), since = last;
  const tick = (now) => {
    requestAnimationFrame(tick);
    frames++;
    slowest = Math.max(slowest, now - last);
    last = now;
    if (now - since < 1000) return;
    const average = Math.round((frames * 1000) / (now - since));
    onSample(average);
    node.textContent = `${average} fps, slowest ${Math.round(slowest)} ms`;
    frames = slowest = 0;
    since = now;
  };
  requestAnimationFrame(tick);
  document.addEventListener('visibilitychange', () => {
    last = since = performance.now();
    frames = slowest = 0;
  });
}
