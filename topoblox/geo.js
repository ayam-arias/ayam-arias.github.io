/* TOPOBLOX by GeoIAN · cálculos geodésicos (sin librerías externas).
   Elipsoide GRS80 (SIRGAS-Chile). UTM: serie de Krüger de orden 3 (error menor a 1 mm dentro del huso).
   Distancias geodésicas: Vincenty (1975). Autor: Ian Arias-Carrasco (GeoIAN) · Licencia MIT */
(function (g) {
  'use strict';
  const R = Math.PI / 180, a = 6378137, f = 1 / 298.257222101, b = a * (1 - f), e2 = f * (2 - f), K0 = 0.9996;
  const n = f / (2 - f), A = a / (1 + n) * (1 + n * n / 4 + n ** 4 / 64), e = Math.sqrt(e2);
  const al = [n / 2 - 2 * n * n / 3 + 5 * n ** 3 / 16, 13 * n * n / 48 - 3 * n ** 3 / 5, 61 * n ** 3 / 240];
  const be = [n / 2 - 2 * n * n / 3 + 37 * n ** 3 / 96, n * n / 48 + n ** 3 / 15, 17 * n ** 3 / 480];
  const de = [2 * n - 2 * n * n / 3 - 2 * n ** 3, 7 * n * n / 3 - 8 * n ** 3 / 5, 56 * n ** 3 / 15];
  const mc = h => h * 6 - 183;
  function aUTM(lat, lon, h) {
    const s = Math.sin(lat * R), dl = (lon - mc(h)) * R, t = Math.sinh(Math.atanh(s) - e * Math.atanh(e * s));
    const x = Math.atan2(t, Math.cos(dl)), y = Math.atanh(Math.sin(dl) / Math.hypot(1, t)); let X = x, Y = y;
    al.forEach((c, i) => { const j = 2 * (i + 1); X += c * Math.sin(j * x) * Math.cosh(j * y); Y += c * Math.cos(j * x) * Math.sinh(j * y); });
    return { E: 5e5 + K0 * A * Y, N: (lat < 0 ? 1e7 : 0) + K0 * A * X };
  }
  function aGeo(E, N, h, sur = true) {
    const X = (N - (sur ? 1e7 : 0)) / (K0 * A), Y = (E - 5e5) / (K0 * A); let x = X, y = Y;
    be.forEach((c, i) => { const j = 2 * (i + 1); x -= c * Math.sin(j * X) * Math.cosh(j * Y); y -= c * Math.cos(j * X) * Math.sinh(j * Y); });
    const c = Math.asin(Math.sin(x) / Math.cosh(y)); let la = c; de.forEach((d, i) => { la += d * Math.sin(2 * (i + 1) * c); });
    return { lat: la / R, lon: mc(h) + Math.atan2(Math.sinh(y), Math.cos(x)) / R };
  }
  const radios = lat => { const w = 1 - e2 * Math.sin(lat * R) ** 2; return { M: a * (1 - e2) / w ** 1.5, N: a / Math.sqrt(w) }; };
  // factor de escala de la cuadrícula y convergencia de meridianos (grados)
  function escala(lat, lon, h) {
    const p = lat * R, l = (lon - mc(h)) * R, t = Math.tan(p) ** 2, C = e2 / (1 - e2) * Math.cos(p) ** 2, q = l * Math.cos(p);
    return { k: K0 * (1 + (1 + C) * q * q / 2 + (5 - 4 * t + 42 * C + 13 * C * C) * q ** 4 / 24), conv: Math.atan(Math.tan(l) * Math.sin(p)) / R };
  }
  const fAltura = (lat, H) => { const r = radios(lat), m = Math.sqrt(r.M * r.N); return m / (m + H); };
  function inverso(p, q) {
    const L = (q.lon - p.lon) * R, U1 = Math.atan((1 - f) * Math.tan(p.lat * R)), U2 = Math.atan((1 - f) * Math.tan(q.lat * R));
    const s1 = Math.sin(U1), c1 = Math.cos(U1), s2 = Math.sin(U2), c2 = Math.cos(U2); let l = L, l0, i = 0, ss, cs, sg, sa, c2a, cm;
    do {
      const sl = Math.sin(l), cl = Math.cos(l); ss = Math.hypot(c2 * sl, c1 * s2 - s1 * c2 * cl); if (!ss) return { s: 0, az12: 0, az21: 0 };
      cs = s1 * s2 + c1 * c2 * cl; sg = Math.atan2(ss, cs); sa = c1 * c2 * sl / ss; c2a = 1 - sa * sa; cm = c2a ? cs - 2 * s1 * s2 / c2a : 0;
      const C = f / 16 * c2a * (4 + f * (4 - 3 * c2a)); l0 = l; l = L + (1 - C) * f * sa * (sg + C * ss * (cm + C * cs * (2 * cm * cm - 1)));
    } while (Math.abs(l - l0) > 1e-12 && ++i < 200);
    if (i >= 200) return null;
    const u = c2a * (a * a - b * b) / (b * b), AA = 1 + u / 16384 * (4096 + u * (-768 + u * (320 - 175 * u))), B = u / 1024 * (256 + u * (-128 + u * (74 - 47 * u)));
    const ds = B * ss * (cm + B / 4 * (cs * (2 * cm * cm - 1) - B / 6 * cm * (4 * ss * ss - 3) * (4 * cm * cm - 3))), N3 = x => ((x / R) % 360 + 360) % 360;
    return { s: b * AA * (sg - ds), az12: N3(Math.atan2(c2 * Math.sin(l), c1 * s2 - s1 * c2 * Math.cos(l))), az21: N3(Math.atan2(c1 * Math.sin(l), -s1 * c2 + c1 * s2 * Math.cos(l)) + Math.PI) };
  }
  const plano = (p, q) => { const dE = q.E - p.E, dN = q.N - p.N; return { d: Math.hypot(dE, dN), az: ((Math.atan2(dE, dN) / R) % 360 + 360) % 360, dE, dN }; };
  const radiar = (p, az, d) => ({ E: p.E + d * Math.sin(az * R), N: p.N + d * Math.cos(az * R) });
  const area = P => { let s = 0, per = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; s += p.E * q.N - q.E * p.N; per += Math.hypot(q.E - p.E, q.N - p.N); }); return { A: Math.abs(s) / 2, per }; };
  // corrección conjunta de curvatura y refracción (k = 0,13), en metros, para una visual de D metros
  const curvRef = (D, k = 0.13) => (1 - k) * D * D / (2 * 6371000);
  const CAM = { sw: 13.2, sh: 8.8, fo: 8.8, px: 5472 };
  function vuelo(H, tf, tl, c = CAM) { const w = c.sw * H / c.fo, h = c.sh * H / c.fo; return { gsd: H * c.sw * 100 / (c.fo * c.px), w, h, base: h * (1 - tf / 100), sep: w * (1 - tl / 100) }; }
  const gms = (v, pos, neg) => { const s = Math.round(Math.abs(v) * 36e4) / 100, d = Math.floor(s / 3600), m = Math.floor((s - d * 3600) / 60), x = s - d * 3600 - m * 60; return `${d}° ${String(m).padStart(2, '0')}' ${x.toFixed(2).padStart(5, '0').replace('.', ',')}"` + (pos ? ' ' + (v < 0 ? neg : pos) : ''); };
  const api = { aUTM, aGeo, escala, fAltura, inverso, plano, radiar, area, curvRef, vuelo, gms, CAM, mc };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else g.TopoGeo = api;
})(typeof window !== 'undefined' ? window : globalThis);
