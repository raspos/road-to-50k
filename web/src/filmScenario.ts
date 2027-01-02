// Keep the film's two-stage calculation separate from the constant-rate WDI model.
// tests/film-scenario.test.mjs verifies these constants against the archived edition.
export const filmBasis = {
  gdpKrw2025: 2_676_674_800_000_000,
  growth2026: 23.8, growth2027: 8.7, population2027: 51_875_174,
  premiumPct: 1.31473992564782,
} as const;

export const filmDefault = { rate: 1400, real: 2, prices: 2, pop: -0.1, nfi: Number(filmBasis.premiumPct), shock: 6 };
export type FilmControls = typeof filmDefault;
export const filmRanges: Record<keyof FilmControls,[number,number,number]> = {
  rate: [1300, 1550, 1], real: [-3, 7, .1], prices: [-2, 6, .1],
  pop: [-2, 2, .1], nfi: [-3, 5, .00001], shock: [0, 15, .1]
};

export function filmOutlook(p: FilmControls) {
  for (const key of Object.keys(filmRanges) as (keyof FilmControls)[]) {
    const [min,max] = filmRanges[key];
    if (!Number.isFinite(p[key]) || p[key] < min || p[key] > max) throw new RangeError("Invalid input " + key);
  }
  const o = filmBasis;
  const gdp = o.gdpKrw2025 * (1 + o.growth2026/100) * (1 + o.growth2027/100) / o.population2027;
  const won = gdp * (1 + o.premiumPct/100);
  const shockRate = p.rate * (1 + p.shock/100);
  const factor = (1 + p.real/100) * (1 + p.prices/100) / (1 + p.pop/100);
  const krw = [won, ...[1, 2].map(k => gdp * factor**k * (1 + p.nfi/100))];
  const early = krw.map((v, i) => v / (i ? shockRate : p.rate));
  const late = krw.map((v, i) => v / (i === 2 ? shockRate : p.rate));
  const gap = early[0] - 50_000;
  return { gdp, won, boundary: won / 50_000, shockRate, krw, early, late, gap, fall: gap * 100 / early[0] };
}

export function readFilm(search: string): FilmControls {
  const result = { ...filmDefault };
  const q = new URLSearchParams(search);
  if (q.get("mode") !== "film") return result;
  for (const key of Object.keys(result) as (keyof FilmControls)[]) {
    const [lo, hi, step] = filmRanges[key];
    const raw = q.get(key);
    if (!raw || !/^-?\d+(?:\.\d+)?$/.test(raw)) continue;
    const value = Number(raw);
    if (value >= lo && value <= hi && value !== filmDefault[key]) {
      result[key] = Number((Math.round(value / step) * step).toFixed(5));
    }
  }
  return result;
}

export function filmUrl(url: string, state: FilmControls, clean = true) {
  const link = new URL(url);
  if (clean) link.search = "";
  for (const key of ["g","d","p","fx","n","solve","year"]) link.searchParams.delete(key);
  link.searchParams.set("mode","film");
  for (const key of Object.keys(state) as (keyof FilmControls)[]) {
    if (key === "rate" || state[key] !== filmDefault[key]) link.searchParams.set(key, String(state[key]));
    else link.searchParams.delete(key);
  }
  link.hash = "simulator";
  return link.toString();
}
