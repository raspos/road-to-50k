import type { ArticleDataset } from "./articleData";

export type RacePeer = ArticleDataset["race"]["countries"][string];

type Observation = { year: number; gni_pc: number };

export function pathSince30k(country: RacePeer) {
  const first = country.first_reached.k30;
  if (first === null) return [];
  return [...country.early_path, ...country.series_1980_2025]
    .filter((row) => row.year >= first)
    .map((row) => ({ ...row, t: row.year - first }));
}

// A missing calendar year breaks the sequence just as a below-threshold year does.
export function firstSustainedYear(points: Observation[], threshold: number) {
  let run = 0;
  let previousYear: number | undefined;
  for (const { year, gni_pc } of points) {
    if (year - 1 !== previousYear) run = 0;
    run = gni_pc >= threshold ? run + 1 : 0;
    if (run === 3) return year;
    previousYear = year;
  }
  return null;
}

export function rankedObservations(peers: RacePeer[], year: number | "latest") {
  return peers.map((c) => ({
    id: c.iso3, name: c.name_ko,
    value: year === "latest" ? c.latest_gni_pc : c.series_1980_2025.find((p) => p.year === year)?.gni_pc ?? null,
    year: year === "latest" ? c.latest_year : year,
    detail: year === "latest" ? String(c.latest_year) + "년" : undefined,
  })).sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity));
}
