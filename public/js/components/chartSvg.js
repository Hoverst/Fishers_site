export function renderPressureChartSvg(buckets, currentPressureMmhg = null) {
  if (!buckets || !buckets.length) {
    return '<p class="text-muted">Недостатньо даних для побудови графіка.</p>';
  }

  const width = 700;
  const height = 270;
  const padLeft = 48;
  const padRight = 20;
  const padTop = 24;
  const padBottom = 52;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const maxWeight = Math.max(2.5, ...buckets.map((b) => b.totalWeightKg || 0));
  const barStep = chartW / buckets.length;
  const barWidth = Math.max(18, barStep * 0.62);

  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
    const y = padTop + chartH * (1 - ratio);
    const val = (maxWeight * ratio).toFixed(1);
    return `
      <line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" stroke="#dde2db" stroke-width="1" />
      <text x="${padLeft - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#505c53">${val}</text>
    `;
  });

  const bars = buckets.map((b, idx) => {
    const barH = maxWeight > 0 ? (b.totalWeightKg / maxWeight) * chartH : 0;
    const x = padLeft + idx * barStep + (barStep - barWidth) / 2;
    const y = padTop + chartH - barH;
    const isCurrent =
      currentPressureMmhg !== null &&
      currentPressureMmhg >= b.minP &&
      currentPressureMmhg <= b.maxP;

    const fill = isCurrent ? '#b45309' : '#1f4d3a';
    const labelText = `${b.label}`;

    return `
      <g>
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barWidth.toFixed(1)}" height="${Math.max(2, barH).toFixed(1)}" fill="${fill}" rx="3" />
        <text x="${(x + barWidth / 2).toFixed(1)}" y="${Math.max(padTop + 10, y - 5).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="600" fill="#1c241e">
          ${b.totalWeightKg > 0 ? `${b.totalWeightKg} кг` : ''}
        </text>
        <text x="${(x + barWidth / 2).toFixed(1)}" y="${height - 26}" text-anchor="middle" font-size="11" fill="#1c241e">${labelText}</text>
        <text x="${(x + barWidth / 2).toFixed(1)}" y="${height - 11}" text-anchor="middle" font-size="10" fill="#505c53">(${b.sessions})</text>
      </g>
    `;
  });

  return `
    <div class="chart-wrap" style="overflow-x:auto;">
      <svg viewBox="0 0 ${width} ${height}" width="100%" style="min-width:520px; display:block;" role="img" aria-label="Графік залежності уловів від атмосферного тиску">
        ${gridLines.join('')}
        <line x1="${padLeft}" y1="${padTop + chartH}" x2="${width - padRight}" y2="${padTop + chartH}" stroke="#9ca899" stroke-width="1.5" />
        <text x="${padLeft - 34}" y="${padTop - 8}" font-size="11" fill="#505c53">Вага (кг)</text>
        ${bars.join('')}
        <text x="${width / 2}" y="${height - 0}" text-anchor="middle" font-size="11" fill="#505c53">Атмосферний тиск, мм рт. ст. (у дужках - кількість виїздів)</text>
      </svg>
    </div>
  `;
}
