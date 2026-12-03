export function renderFishSvg(species) {
  const shape = species.body_shape || 'веретеноподібне';
  const barbels = Boolean(species.has_barbels);

  let bodyPath = 'M 30,45 Q 95,12 165,45 Q 95,78 30,45 Z';
  let dorsalFin = 'M 75,27 L 105,12 L 118,29 Z';

  if (shape === 'високе-плоске') {
    bodyPath = 'M 26,45 Q 95,5 162,45 Q 95,85 26,45 Z';
    dorsalFin = 'M 80,22 L 105,6 L 122,25 Z';
  } else if (shape === 'витягнуте') {
    bodyPath = 'M 20,45 Q 95,25 170,45 Q 95,65 20,45 Z';
    dorsalFin = 'M 122,34 L 146,20 L 152,37 Z';
  } else if (shape === 'придонне-довге') {
    bodyPath = 'M 22,44 Q 90,26 172,46 Q 90,64 22,44 Z';
    dorsalFin = 'M 55,34 L 72,22 L 80,33 Z';
  }

  const barbelsSvg = barbels
    ? `<path d="M 32,50 Q 20,62 14,66" stroke="#1f4d3a" stroke-width="2" fill="none" />
       <path d="M 36,52 Q 28,64 24,69" stroke="#1f4d3a" stroke-width="1.6" fill="none" />`
    : '';

  return `
    <svg viewBox="0 0 210 90" width="190" height="82" aria-hidden="true">
      <path d="M 162,45 L 194,24 L 186,45 L 194,66 Z" fill="#d3e5db" stroke="#1f4d3a" stroke-width="2" />
      <path d="${dorsalFin}" fill="#c2dacd" stroke="#1f4d3a" stroke-width="2" />
      <path d="${bodyPath}" fill="#e9f2ed" stroke="#1f4d3a" stroke-width="2.2" />
      <path d="M 52,32 Q 60,45 52,58" stroke="#1f4d3a" stroke-width="1.8" fill="none" />
      <circle cx="40" cy="40" r="3" fill="#1f4d3a" />
      ${barbelsSvg}
    </svg>
  `;
}
