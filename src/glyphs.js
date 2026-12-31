const paths = {
  music:
    '<path d="M9 17V5l11-2v12M9 9l11-2"/><ellipse cx="5.8" cy="17.8" rx="3.2" ry="2.65"/><ellipse cx="16.8" cy="15.8" rx="3.2" ry="2.65"/>',
  play: '<path d="M7 4.3 20 12 7 19.7z" fill="currentColor"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="3.4"/>',
  prev: '<path d="M5 5v14m14-14L8 12l11 7z" fill="currentColor"/>',
  next: '<path d="M19 5v14M5 5l11 7-11 7z" fill="currentColor"/>',
  cube: '<path d="M12 1.8 21 6.7v10.6l-9 4.9-9-4.9V6.7ZM3 6.7l9 5 9-5M12 11.7v10.5"/><path fill="currentColor" fill-opacity=".3" stroke="none" d="m12 2 9 4.8-9 5-9-5Z"/>',
  brush: '<path d="M8 14C11 8 18 2 21 3c1 3-6 11-11 13M7.5 13.5c-5 0-3 5-5 7 5 1 9 0 8-5Z"/>',
  map: '<path d="M2.5 5.2 9 2.8l6 2.4 6.5-2.4v16L15 21.2l-6-2.4-6.5 2.4zM9 3v15.7m6-13.5v15.6"/>',
  sound: '<path d="M11 4 5.7 8.6H2.8v6.8h2.9L11 20ZM15 8a5.6 5.6 0 0 1 0 8m3.1-11.4a10 10 0 0 1 0 14.8"/>',
  muted: '<path d="M11 4 5.7 8.6H2.8v6.8h2.9L11 20Zm5 5 5.3 6M21.3 9 16 15"/>',
  expand: '<path d="M3.5 9V3.5H9m6 0h5.5V9m0 6v5.5H15m-6 0H3.5V15"/>',
  shrink: '<path d="M3 8h5V3m8 0v5h5M3 16h5v5m8 0v-5h5"/>',
  help: '<circle cx="12" cy="12" r="9.3"/><path d="M9.1 9a3 3 0 1 1 5.3 1.85C13.6 11.8 12 12.1 12 14m0 3v.2"/>',
  close: '<path d="m5 5 14 14M5 19 19 5"/>',
  pointer:
    '<rect x="5.5" y="2" width="13" height="20" rx="6.5"/><path d="M12 2v8m-6.5 0h13"/><path d="M11 2.8Q6 3 6.3 9H11Z" fill="currentColor" stroke="none"/>',
  drag: '<path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3"/>',
  pin: '<path d="M12 22S4 14.7 4 9.7a8 8 0 0 1 16 0C20 14.7 12 22 12 22Z"/><circle cx="12" cy="10" r="2.8"/>',
  star: '<path fill="currentColor" stroke="none" d="M12 .6 14.5 9 23.4 12l-8.8 2.4L12 23.4l-2.4-9L.6 12l9-2.8Z"/>',
  crystal:
    '<path stroke="#b8fff5" stroke-width="1.25" fill="#2da6bd" d="M11 1 19.5 7 16 19 8.4 23 3.5 14 6.2 4Z"/><path stroke="none" fill="#77f8f0" d="M11 1 13.7 9.3 8.4 23 6.5 12Z"/><path stroke="none" fill="#eafffb" d="M11 1 6.2 4 3.5 14 6.5 12Z"/><path stroke="none" fill="#1a647f" d="m13.7 9.3 5.8-2.3L16 19 8.4 23Z"/>',
  shrine:
    '<path d="M3 19h18v3H3zM6 19v-5h12v5M5 4h14v8H5zM2 6h3m14 0h3M9 2v2m6-2v2M8 7h2m4 0h2M9 10h6M12 15v3"/>',
  up: '<path d="M5 14 12 7l7 7M5 20l7-7 7 7"/>',
  down: '<path d="m5 4 7 7 7-7M5 10l7 7 7-7"/>',
  hand: '<path d="M5 13.5 3.5 12a1.6 1.6 0 0 0-2.1 2.3l5.9 6.6q1 1.1 3.2 1.1h5a5.6 5.6 0 0 0 5.5-5.7V9a1.8 1.8 0 0 0-3.6 0v2-5a1.8 1.8 0 0 0-3.6 0v4-6a1.85 1.85 0 0 0-3.7 0v6-4a1.8 1.8 0 0 0-3.6 0v8Z"/>',
  home: '<path d="M2 12 12 3l10 9M5 10v11h5v-6h4v6h5V10"/>',
  camera:
    '<path d="M3 6.5h4l1.7-3h6.6l1.7 3h4q1 0 1 1V19q0 1-1 1H3q-1 0-1-1V7.5q0-1 1-1Z"/><circle cx="12" cy="13" r="4"/>',
  restore: '<path d="M4 9a8.8 8.8 0 1 1 .2 7M3 3v7h7"/>',
  arrow: '<path d="M4 12h16M14 6l6 6-6 6"/>',
  wings:
    '<g stroke-width="1.15" fill="currentColor"><path d="M10.3 18.2C8.8 14 7.6 14.4 5 14l-1.7-2.3 4.8.7-5.7-2.8L1 6q5.7 2.4 7.7 3.8 2.5 1.9 1.6 8.4ZM13.7 18.2c1.5-4.2 2.7-3.8 5.3-4.2l1.7-2.3-4.8.7 5.7-2.8L23 6q-5.7 2.4-7.7 3.8-2.5 1.9-1.6 8.4Z"/></g><path stroke-width="1.2" d="m12 3 .9 2.5 2.3.6-2.3.7L12 9l-.9-2.2-2.3-.7 2.3-.6Z"/>',
  land: '<path d="M12 3v13M6 10l6 6 6-6M4 18v3h16v-3"/>'
}
export function icon(key, size = 22) {
  return `<svg class="icon i-${key}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${paths[key]}</svg>`
}
export function seal() {
  const rays = Array.from(
    { length: 16 },
    (_, i) =>
      `<g transform="rotate(${i * 22.5})"><path d="${i % 2 ? 'M-1.9 -20 0 -25.6 1.9 -20Z' : 'M-3 -20 0 -30 3 -20Z'}" fill="${i % 2 ? '#f5bf5c' : '#ffdb83'}"/><circle cy="-16.8" r=".85" fill="#ffdb83"/></g>`
  ).join('')
  return `<svg viewBox="-31 -31 62 62" class="seal" aria-hidden="true">
    <circle r="21" fill="#092b40"/><circle r="19.3" fill="none" stroke="#fad27d" stroke-width="1.8"/>
    ${rays}<circle r="14.6" fill="#0c4057" stroke="#f5be58" stroke-width="1.3"/>
    <g stroke="#ffdd94" fill="none" stroke-linejoin="round" stroke-width="1.8">
    <path d="M0-12.2 3.5-8.3 0-5l-3.5-3.3ZM-10-5h5.4L0-2l4.6-3H10v6H4v3H-4V1h-6ZM-7 5v3h14V5M-3.5 7v3h7V7"/>
    <path d="M-7-2h2.5M4.5-2H7M0-1.5V2"/><path stroke="#74f4dd" d="M-13-1v5M13-1v5"/></g></svg>`
}
export function keycap(s) {
  return `<kbd>${s}</kbd>`
}
export function tool(name, label, asset = name) {
  return `<button class="round tool" id="${name}" aria-label="${label}" data-tip="${label}">${icon(asset, 21)}</button>`
}
