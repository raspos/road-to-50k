import type { RoadTo50kDataset } from "./types";

function selectPeers<T, R>(codes: string[], countries: Record<string, T>, select: (country: T) => R) {
  const result: Record<string, R> = {};
  for (const code of codes) {
    if (countries[code]) result[code] = select(countries[code]);
  }
  return result;
}

// Project the fields used by the article from the same JSON readers can download.
// Keep every observed year and the full model inputs for all selectable peers.
export function articleData(data: RoadTo50kDataset) {
  const { default_peers, metadata, hero, dna, simulator } = data;
  const race = selectPeers(default_peers, data.race.countries, (country) => ({
    iso3: country.iso3,
    name_ko: country.name_ko,
    latest_year: country.latest_year,
    latest_gni_pc: country.latest_gni_pc,
    first_reached: country.first_reached,
    stay_30k_to_50k: country.stay_30k_to_50k,
    series_1980_2025: country.series_1980_2025,
  }));
  const formula = selectPeers(default_peers, data.formula.countries, (country) => ({
    iso3: country.iso3,
    name_ko: country.name_ko,
    max_year: country.max_year,
    available_years: country.available_years,
    series: country.series,
  }));
  return {
    default_peers,
    metadata: { processed_at: metadata.processed_at, methodology_note: metadata.methodology_note },
    hero: { target_usd: hero.target_usd },
    race: { countries: race },
    formula: { countries: formula },
    dna: { exhibition: dna.exhibition },
    simulator: {
      base_year: simulator.base_year,
      max_horizon_year: simulator.max_horizon_year,
      target_gni_pc_usd: simulator.target_gni_pc_usd,
      base_values: {
        gni_pc_usd: simulator.base_values.gni_pc_usd,
        nfi_gdp_share_pct: simulator.base_values.nfi_gdp_share_pct,
      },
      presets: simulator.presets,
    },
  };
}

export type ArticleDataset = ReturnType<typeof articleData>;
