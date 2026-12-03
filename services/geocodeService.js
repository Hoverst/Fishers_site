async function searchGeocode(query) {
  const q = String(query || '').trim();
  if (!q) return [];

  try {
    const url =
      `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&accept-language=uk` +
      `&countrycodes=ua&q=${encodeURIComponent(q)}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Fishers-Volyn-WebPlatform/1.0',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const items = await res.json();

    return items.map((item) => {
      const addr = item.address || {};
      const region = addr.state || 'Волинська область';
      const district = addr.county || addr.district || addr.city || addr.town || addr.village || 'Місцева громада';
      return {
        displayName: item.display_name,
        shortName: item.name || q,
        region,
        district,
        lat: Number(Number(item.lat).toFixed(5)),
        lng: Number(Number(item.lon).toFixed(5)),
        type: item.type || 'water',
      };
    });
  } catch {
    return [];
  }
}

module.exports = { searchGeocode };
