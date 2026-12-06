/** Tiny dependency-free SVG charts. All labels are escaped. */
import { raw, esc, formatPrice } from '../ui.js';

/** Bar chart of { label, value } items. */
export function barChart(data, { height = 220 } = {}) {
  const width = 640, pad = { l: 56, r: 10, t: 12, b: 28 };
  const max = Math.max(1, ...data.map((d) => d.value));
  const niceMax = Math.ceil(max / 1000) * 1000 || max;
  const innerW = width - pad.l - pad.r, innerH = height - pad.t - pad.b;
  const barW = innerW / data.length;
  const ticks = [0, 0.5, 1].map((t) => Math.round(niceMax * t));
  const labelEvery = Math.ceil(data.length / 8);
  const bars = data.map((d, i) => {
    const h = (d.value / niceMax) * innerH;
    const x = pad.l + i * barW + barW * 0.15;
    return `<rect x="${x.toFixed(1)}" y="${(pad.t + innerH - h).toFixed(1)}" width="${(barW * 0.7).toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="#0e6f78"><title>${esc(d.label)}: ${esc(formatPrice(d.value))}</title></rect>`
      + (i % labelEvery === 0 ? `<text x="${(x + barW * 0.35).toFixed(1)}" y="${height - 8}" text-anchor="middle">${esc(d.label)}</text>` : '');
  }).join('');
  const grid = ticks.map((t) => {
    const y = pad.t + innerH - (t / niceMax) * innerH;
    return `<line x1="${pad.l}" x2="${width - pad.r}" y1="${y}" y2="${y}" stroke="#e0e6ea"/><text x="${pad.l - 6}" y="${y + 4}" text-anchor="end">${t >= 1000 ? `${t / 1000}k` : t}</text>`;
  }).join('');
  return raw(`<svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Revenue per day bar chart">${grid}${bars}</svg>`);
}
