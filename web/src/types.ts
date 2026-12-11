export interface IndicatorMeta {
  source: string;
  indicator_code: string;
  indicator_name: string;
  indicator_name_ko: string;
  unit: string;
  last_updated: string;
  collected_at: string;
}

export interface HeroData {
  country: string;
  name_ko: string;
  latest_year: number;
  gni_per_capita_usd: number;
  prev_year: number;
  prev_gni_per_capita_usd: number | null;
  target_usd: number;
  remaining_usd: number;
  achievement_rate_pct: number;
  yoy_growth_pct: number | null;
  yoy_diff_usd: number | null;
  peak_year: number;
  peak_gni_per_capita_usd: number;
  first_30k_year: number;
  years_since_30k: number;
  world_rank: {
    latest_2025: {
      year: number;
      rank_all: number;
      total_all: number;
      rank_sovereign_1m: number;
      total_sovereign_1m: number;
    };
    full_2024: {
      year: number;
      rank_all: number;
      total_all: number;
      rank_sovereign_1m: number;
      total_sovereign_1m: number;
    };
  };
  bok_ecos_comparison: {
    source: string;
    reference_note: string;
    collected_at: string;
    series: Record<
      string,
      {
        gni_per_capita_usd_bok: number;
        gni_krw_billion: number;
        fx_krw_usd: number;
      }
    >;
  };
}

export interface Post50kDrop {
  first_50k_year: number;
  first_50k_val: number;
  drop_years: number[];
  first_drop_year: number;
  min_year: number;
  min_val: number;
  latest_year: number;
  latest_val: number;
  currently_above_50k: boolean;
  recovered_year: number | null;
}

export interface Stay30kTo50k {
  status: "passed_50k" | "passed_then_dropped" | "stagnant_or_in_transit" | "dropped_below_30k";
  first_30k_year: number;
  first_50k_year: number | null;
  years_to_50k?: number;
  years_elapsed_since_30k?: number;
  years_in_30k_50k_band: number;
  latest_year: number;
  latest_gni_pc: number;
}

export interface RaceCountry {
  iso3: string;
  name_ko: string;
  name_en: string;
  region: string;
  is_default_peer: boolean;
  is_territory_or_micro: boolean;
  latest_year: number;
  latest_gni_pc: number;
  latest_pop: number;
  peak_year: number;
  peak_gni_pc: number;
  first_reached: {
    k10: number | null;
    k20: number | null;
    k30: number | null;
    k40: number | null;
    k50: number | null;
  };
  pre_1980_reached: Record<string, number>;
  durations: {
    "10k_to_20k": number | null;
    "20k_to_30k": number | null;
    "30k_to_40k": number | null;
    "40k_to_50k": number | null;
    "30k_to_50k": number | null;
  };
  post_50k_drop: Post50kDrop | null;
  stay_30k_to_50k: Stay30kTo50k | null;
  aligned_30k: { t: number; year: number; gni_pc: number }[];
  series_1980_2025: { year: number; gni_pc: number }[];
}

export interface DnaIndicatorMeta {
  key: string;
  wb_code: string;
  name_ko: string;
  unit: string;
  decimals: number;
}

export interface DnaExhibitionIndustry {
  name: string;
  metric_label: string;
  companies: string;
}

export interface DnaExhibitionSectorBar {
  label: string;
  value: number;
  highlight?: boolean;
}

export interface DnaExhibitionShiftItem {
  label: string;
  past: number;
  curr: number;
}

export interface DnaExhibitionCountry {
  iso3: string;
  name_ko: string;
  epithet_ko: string;
  headline_ko: string;
  photo: string;
  gni_vs_gdp_note: string;
  core_industries: DnaExhibitionIndustry[];
  sector_chart: {
    title: string;
    unit: string;
    bars: DnaExhibitionSectorBar[];
  };
  structure_shift: {
    title: string;
    unit: string;
    past_year: number;
    curr_year: number;
    items: DnaExhibitionShiftItem[];
  };
  korea_lesson: string;
}

export interface DnaExhibition {
  source: string;
  methodology_note: string;
  countries: Record<string, DnaExhibitionCountry>;
}

export interface DnaIndicatorSummary {
  latest_year: number | null;
  latest_val: number | null;
  recent_5y_avg: number | null;
  pre50k_10y_avg: number | null;
  at_30k_val: number | null;
  at_50k_val: number | null;
  pre50k_start_val: number | null;
  pre50k_change: number | null;
  pre50k_trajectory: { t: number; year: number; value: number }[];
  recent_10y_trajectory: { t: number; year: number; value: number }[];
}

export interface DnaCountryProfile {
  iso3: string;
  name_ko: string;
  name_en: string;
  is_default_peer: boolean;
  is_territory_or_micro: boolean;
  group: "KOR" | "PASSED_50K" | "FELL_FROM_50K" | "STAGNANT_30K_40K" | "OTHER";
  first_30k_year: number | null;
  first_50k_year: number | null;
  latest_year: number;
  latest_gni_pc: number;
  indicators: Record<string, DnaIndicatorSummary>;
}

export interface FormulaYearRow {
  year: number;
  gni_pc_usd: number;
  gni_usd: number;
  gni_lcu: number;
  gdp_lcu: number;
  gdp_real_lcu: number;
  deflator_idx: number;
  nfi_to_gdp_ratio: number;
  nfi_pct_of_gdp: number;
  pop: number;
  fx_lcu_per_usd: number;
  fx_official: number | null;
}

export interface FormulaCountry {
  iso3: string;
  name_ko: string;
  name_en: string;
  is_default_peer: boolean;
  min_year: number;
  max_year: number;
  available_years: number[];
  series: Record<string, FormulaYearRow>;
}

export interface SimulatorParams {
  real_growth_pct: number;
  deflator_pct: number;
  pop_growth_pct: number;
  fx_change_pct: number;
  nfi_share_pct: number;
}

export interface SimulatorPreset {
  id: "low" | "baseline" | "high";
  label_ko: string;
  description_ko: string;
  params: SimulatorParams;
}

export interface SimulatorConfig {
  base_year: number;
  target_gni_pc_usd: number;
  max_horizon_year: number;
  base_values: {
    gni_pc_usd: number;
    gdp_pc_usd: number | null;
    gni_usd: number;
    gni_krw: number;
    gdp_krw: number;
    gdp_real_krw: number;
    pop: number;
    fx_krw_per_usd: number | null;
    nfi_gdp_share_pct: number;
  };
  historical_benchmarks: Record<string, {
      period: string;
      real_gdp_growth_pct: number;
      deflator_growth_pct: number;
      pop_growth_pct: number;
      fx_change_pct: number;
      nfi_gdp_share_pct: number;
  }>;
  imf_weo_forecast: {
    source: string;
    horizon: string | null;
    avg_real_gdp_growth_pct: number | null;
    avg_cpi_inflation_pct: number | null;
    avg_pop_growth_pct: number | null;
    gdp_per_capita_usd_series: Record<string, number>;
    real_gdp_growth_series: Record<string, number>;
  };
  presets: SimulatorPreset[];
}

export interface SemiconAnnualRow {
  year: number;
  label: string;
  months: number;
  total_semicon_usd_b: number;
  dram_usd_b: number;
  flash_usd_b: number;
  mcp_usd_b: number;
  other_semicon_usd_b: number;
  kor_gni_pc_usd: number | null;
  exports_to_gdp_pct: number | null;
  semicon_to_gdp_pct: number | null;
}

export interface SemiconMonthlyRow {
  ym: string;
  total_usd_b: number;
  dram_usd_b: number;
  flash_usd_b: number;
  mcp_usd_b: number;
  dram_unit_price: number;
  mcp_unit_price: number;
  flash_unit_price: number;
  total_yoy_pct: number | null;
}

export interface SemiconExportEngine {
  source: string;
  period: string;
  latest_month: string;
  latest_month_summary: {
    total_semicon_usd_b: number;
    total_semicon_yoy_pct: number;
    dram_usd_b: number;
    dram_yoy_pct: number;
    mcp_usd_b: number;
    mcp_yoy_pct: number;
    flash_usd_b: number;
    flash_yoy_pct: number;
    y2025_annual_usd_b: number;
    y2026_ytd_9m_usd_b: number;
  };
  annual_series: SemiconAnnualRow[];
  monthly_supercycle: SemiconMonthlyRow[];
  bok_macro_trade: {
    quarterly_gdp_gdi: {
      quarter: string;
      real_gdp: number;
      real_gdi: number;
      gap_gdi_gdp: number;
      nominal_gdp: number;
    }[];
    it_spillover_metrics: {
      it_share_in_manufacturing_pct: { past_avg: number; q1_2026: number };
      it_share_in_all_industry_pct: { past_avg: number; q1_2026: number };
      employment_inducement_coeff_2023: {
        all_industry: number;
        manufacturing: number;
        it_manufacturing: number;
      };
      it_employment_share_apr2026_pct: number;
      semicon_equipment_import_dependency_pct: number;
      operating_profit_krw_trillion: {
        year: string;
        samsung_skh: number;
        others: number;
      }[];
      value_chain_market_share_2025: {
        segment: string;
        korea: number;
        us: number;
        taiwan: number;
        china: number;
      }[];
    };
  };
  bok_576_trillion_allocation: {
    source: string;
    total_krw_trillion: number;
    note: string;
    items: {
      category: string;
      krw_trillion: number;
      share_pct: number;
    }[];
  };
}

export interface RoadTo50kDataset {
  living_standards: Record<"ppp" | "real" | "productivity" | "gini", {
    code: string; definition: string; source: string; updated: string;
    series: { year: number; value: number }[];
  }>;
  household_income?: {
    source: string; source_url: string; series_id: string; indicator_ko: string;
    unit_ko: string; frequency: "annual" | "quarterly"; fetched_at: string;
    definition_ko: string; observations: { period: string; value: number; status: string }[];
  } | null;
  metadata: {
    project: string;
    processed_at: string;
    primary_metric: string;
    methodology_note: string;
    sources: Record<string, IndicatorMeta>;
  };
  hero: HeroData;
  default_peers: string[];
  race: {
    thresholds: number[];
    countries: Record<string, RaceCountry>;
    rankings_2025: {
      year: number;
      total_all: number;
      total_pop_1m_sovereign: number;
    };
    rankings_2024: {
      year: number;
      total_all: number;
      total_pop_1m_sovereign: number;
    };
  };
  dna: {
    indicators_meta: DnaIndicatorMeta[];
    countries: Record<string, DnaCountryProfile>;
    semicon_export_engine?: SemiconExportEngine | null;
    exhibition?: DnaExhibition;
  };
  formula: {
    countries: Record<string, FormulaCountry>;
  };
  simulator: SimulatorConfig;
}
