const weatherCache = new Map();
const CACHE_TTL_MS = 15 * 60 * 1000;

function hpaToMmhg(hpa) {
  return Math.round(hpa * 0.750062);
}

function getWindDirectionUk(deg) {
  const dirs = [
    'Північний',
    'Північно-східний',
    'Східний',
    'Південно-східний',
    'Південний',
    'Південно-західний',
    'Західний',
    'Північно-західний',
  ];
  return dirs[Math.round(deg / 45) % 8];
}

function offsetDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function scoreWeatherDay(pressureMmhg, windMs, rainMm) {
  let score = 75;
  if (pressureMmhg >= 746 && pressureMmhg <= 754) score += 15;
  else if (pressureMmhg < 738 || pressureMmhg > 760) score -= 20;

  if (windMs <= 3.5) score += 10;
  else if (windMs > 6.5) score -= 18;

  if (rainMm > 4) score -= 15;
  else if (rainMm > 0 && rainMm <= 1.5) score += 3;

  return Math.max(25, Math.min(98, score));
}

function buildFallbackWeather(lat, lng) {
  return {
    source: 'розрахункова оцінка (автономний режим)',
    isLive: false,
    lat,
    lng,
    updatedAt: new Date().toISOString(),
    current: {
      airTempC: 11.4,
      pressureHpa: 1001,
      pressureMmhg: 751,
      windSpeedMs: 2.8,
      windDirUk: 'Західний',
      precipitationMm: 0,
      cloudCoverPct: 45,
      pressureTrend: 'стабільний',
    },
    forecastDays: [
      { date: offsetDate(0), tempMin: 7, tempMax: 13, pressureMmhg: 751, windMs: 2.8, rainMm: 0, score: 86 },
      { date: offsetDate(1), tempMin: 8, tempMax: 14, pressureMmhg: 749, windMs: 2.2, rainMm: 0.2, score: 90 },
      { date: offsetDate(2), tempMin: 6, tempMax: 11, pressureMmhg: 743, windMs: 5.4, rainMm: 3.1, score: 62 },
    ],
  };
}

async function getWeatherForCoords(lat = 50.7118, lng = 25.3835) {
  const key = `${Number(lat).toFixed(2)}_${Number(lng).toFixed(2)}`;
  const cached = weatherCache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}` +
      `&longitude=${encodeURIComponent(lng)}` +
      `&current=temperature_2m,surface_pressure,wind_speed_10m,wind_direction_10m,precipitation,cloud_cover` +
      `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max` +
      `&hourly=surface_pressure` +
      `&wind_speed_unit=ms&timezone=Europe%2FKyiv&forecast_days=3`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const raw = await res.json();

    const cur = raw.current || {};
    const pressureHpa = Math.round(cur.surface_pressure || 1000);
    const pressureMmhg = hpaToMmhg(pressureHpa);

    const hourlyPressures = raw.hourly?.surface_pressure || [];
    let pressureTrend = 'стабільний';
    if (hourlyPressures.length >= 12) {
      const diff = hourlyPressures[11] - hourlyPressures[0];
      if (diff >= 2.5) pressureTrend = 'зростає';
      else if (diff <= -2.5) pressureTrend = 'падає';
    }

    const forecastDays = (raw.daily?.time || []).map((date, idx) => {
      const pHpa = hourlyPressures[idx * 24 + 12] || pressureHpa;
      const pMmhg = hpaToMmhg(pHpa);
      const windMs = Number((raw.daily.wind_speed_10m_max?.[idx] ?? 2.5).toFixed(1));
      const rainMm = Number((raw.daily.precipitation_sum?.[idx] ?? 0).toFixed(1));
      return {
        date,
        tempMin: Math.round(raw.daily.temperature_2m_min?.[idx] ?? 6),
        tempMax: Math.round(raw.daily.temperature_2m_max?.[idx] ?? 14),
        pressureMmhg: pMmhg,
        windMs,
        rainMm,
        score: scoreWeatherDay(pMmhg, windMs, rainMm),
      };
    });

    const data = {
      source: 'Open-Meteo (дані в реальному часі)',
      isLive: true,
      lat: Number(lat),
      lng: Number(lng),
      updatedAt: new Date().toISOString(),
      current: {
        airTempC: Number((cur.temperature_2m ?? 12).toFixed(1)),
        pressureHpa,
        pressureMmhg,
        windSpeedMs: Number((cur.wind_speed_10m ?? 2.5).toFixed(1)),
        windDirUk: getWindDirectionUk(cur.wind_direction_10m ?? 270),
        precipitationMm: Number((cur.precipitation ?? 0).toFixed(1)),
        cloudCoverPct: Math.round(cur.cloud_cover ?? 40),
        pressureTrend,
      },
      forecastDays,
    };

    weatherCache.set(key, { ts: Date.now(), data });
    return data;
  } catch {
    const fallback = buildFallbackWeather(Number(lat), Number(lng));
    weatherCache.set(key, { ts: Date.now(), data: fallback });
    return fallback;
  }
}

function generateRecommendations(weather, locations) {
  const { pressureMmhg, windSpeedMs, pressureTrend, airTempC } = weather.current;
  const dayScore = scoreWeatherDay(pressureMmhg, windSpeedMs, weather.current.precipitationMm);

  let verdict = 'Сьогодні сприятливий день для виїзду';
  if (dayScore < 60) verdict = 'Умови складні, варто обрати захищену водойму без відкритого плеса';
  else if (dayScore >= 82) verdict = 'Дуже сприятливі умови для риболовлі по всій Волині';

  const ranked = locations.map((loc) => {
    let locScore = dayScore;
    if (windSpeedMs > 4.5 && loc.water_type === 'стариця') locScore += 8;
    if (windSpeedMs > 4.5 && loc.boat_recommended) locScore -= 12;
    if (loc.beginner_friendly && windSpeedMs <= 4) locScore += 5;
    if (pressureTrend === 'падає' && loc.water_type === 'річка') locScore -= 4;

    const finalScore = Math.max(20, Math.min(99, locScore));

    let depthAdvice = 'Тримайтесь середньої глибини 1.5–2.5 м.';
    if (loc.water_temp_c <= 10) {
      depthAdvice = `За температури води ${loc.water_temp_c} °C риба відходить глибше - шукайте ями та звали 2.5–4.5 м.`;
    } else if (loc.water_temp_c >= 14) {
      depthAdvice = `При теплій воді ${loc.water_temp_c} °C мирна риба активно виходить на мілину 0.9–2.0 м.`;
    } else {
      depthAdvice = `При температурі води ${loc.water_temp_c} °C оптимально ловити на межі мілини й бровки (1.5–3.0 м).`;
    }

    let tackleWeatherTip = loc.tackle_notes;
    if (windSpeedMs >= 4.5) {
      tackleWeatherTip += ` Увага: пориви вітру до ${windSpeedMs} м/с - обирайте підвітряний берег або важчу оснастку для точного закидання.`;
    }

    return {
      locationId: loc.id,
      slug: loc.slug,
      name: loc.name,
      waterType: loc.water_type,
      beginnerFriendly: Boolean(loc.beginner_friendly),
      score: finalScore,
      depthAdvice,
      tackleWeatherTip,
    };
  });

  ranked.sort((a, b) => b.score - a.score);
  const top = ranked[0] || null;

  return {
    dayScore,
    verdict,
    beginnerSummary: top
      ? `${verdict}. Оптимальна точка сьогодні: ${top.name}. ${top.depthAdvice}`
      : verdict,
    proSummary: `Атмосферний тиск ${pressureMmhg} мм рт. ст. (${weather.current.pressureHpa} гПа, тренд: ${pressureTrend}), вітер ${weather.current.windDirUk.toLowerCase()} ${windSpeedMs} м/с, повітря ${airTempC} °C.`,
    recommendations: ranked,
  };
}

module.exports = { getWeatherForCoords, generateRecommendations };
