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
    first_drop_year: country.post_50k_drop?.first_drop_year ?? null,
    early_path: country.aligned_30k.filter((point) => point.t >= 0 && point.year < 1980),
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
    living_standards: data.living_standards,
    household_income: data.household_income,
    metadata: { processed_at: metadata.processed_at, methodology_note: metadata.methodology_note },
    hero: { target_usd: hero.target_usd },
    race: {
      countries: race,
      source_dates: ["NY.GNP.MKTP.CD", "SP.POP.TOTL"].map((code) => ({ code, updated: metadata.sources[code].last_updated })),
    },
    formula: { countries: formula },
    dna: {
      exhibition: dna.exhibition ? {
        countries: selectPeers(Object.keys(dna.exhibition.countries), dna.exhibition.countries, (profile) => ({
          iso3: profile.iso3,
          name_ko: profile.name_ko,
          epithet_ko: profile.epithet_ko,
          photo: profile.photo,
          core_industries: profile.core_industries.map(({ name, companies }) => ({ name, companies })),
        })),
      } : undefined,
      indicators_meta: dna.indicators_meta,
      updated: Object.fromEntries(Object.entries(metadata.sources).map(([code, meta]) => [code, meta.last_updated])),
      structures: selectPeers(Object.keys(dna.exhibition?.countries ?? {}), dna.countries, (country) => ({
        first_30k_year: country.first_30k_year,
        first_50k_year: country.first_50k_year,
        indicators: Object.fromEntries(Object.entries(country.indicators).map(([key, row]) => [
          key, { first: row.at_30k_val, next: row.at_50k_val, latest: row.latest_val, year: row.latest_year },
        ])),
      })),
    },
    simulator: {
      base_year: simulator.base_year,
      max_horizon_year: simulator.max_horizon_year,
      target_gni_pc_usd: simulator.target_gni_pc_usd,
      base_values: {
        gni_pc_usd: simulator.base_values.gni_pc_usd,
        nfi_gdp_share_pct: simulator.base_values.nfi_gdp_share_pct,
      },
      presets: simulator.presets,
      imf_weo_forecast: simulator.imf_weo_forecast && {
        source: simulator.imf_weo_forecast.source,
        horizon: simulator.imf_weo_forecast.horizon,
        avg_real_gdp_growth_pct: simulator.imf_weo_forecast.avg_real_gdp_growth_pct,
        avg_pop_growth_pct: simulator.imf_weo_forecast.avg_pop_growth_pct,
      },
    },
  };
}

export type ArticleDataset = ReturnType<typeof articleData>;
