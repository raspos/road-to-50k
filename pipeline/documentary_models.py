"""Read-only arithmetic audit of the actual film and laboratory TypeScript models.

Run with Python 3.12 and Node 22.18+ from repository root.
"""
import json
import math
import subprocess
from itertools import product
from functools import lru_cache

from pipeline.documentary import ROOT, indicator, read


CASES = [("USA", 2011, 2025), ("FIN", 2011, 2025), ("JPN", 2011, 2025), ("CAN", 2011, 2025),
         ("KOR", 2014, 2021), ("KOR", 2021, 2022), ("KOR", 2024, 2025)]
PARAMS = {
    "base": (2.0, 2.0, -0.10, 0, 1.7),
    "growth": (2.8, 2.0, -0.10, 0, 1.7),
    "won": (2.0, 2.0, -0.10, -1.5, 1.7),
    "slow": (1.3, 1.8, -0.15, 1.0, 1.2),
    "shock": (2.0, 2.0, -0.10, 0, 1.7),
    "early": (2.0, 2.0, -0.10, 0, 1.7),
}
KEYS = ("real_growth_pct", "deflator_pct", "pop_growth_pct", "fx_change_pct", "nfi_share_pct")
LIMITS = ((-1, 5), (-1, 5), (-1, 0.5), (-4, 4), (-1, 5))
RUN = """
import {readFileSync} from 'node:fs'
import {decomposeGniChange} from './web/src/math.ts'
import {projectPaths, project, breakEvenFx} from './web/src/lab/model.ts'
import {variables} from './web/src/scenario.ts'
const {periods, bounds} = JSON.parse(readFileSync(0, 'utf8'))
const data=JSON.parse(readFileSync('./web/public/data/road_to_50k_data.json','utf8'))
const changes=periods.map(([iso,a,b])=>{
  let s=data.formula.countries[iso].series
  return decomposeGniChange(s[a],s[b]).factors.map(f=>f.usd_change)
})
const paths=projectPaths(data.simulator)
const edges=bounds.map(([params,shock])=>project(data.simulator,params,shock))
const limits=Object.fromEntries(variables.map(v=>[v.key,[v.min,v.max]]))
const first=paths[0].series.find(p=>p.year===paths[0].entry)
const ceiling=breakEvenFx(paths[0].params,first.value,50000)
console.log(JSON.stringify({changes,paths,edges,limits,ceiling}))
"""


def lmdi(factors, iso, a, b):
    def levels(year):
        usd, gni, gdp, real, pop = (table[iso, year] for table in factors)
        return usd / pop, (real, gdp / real, gni / gdp, 1 / pop, usd / gni)

    before, x = levels(a)
    after, y = levels(b)
    L = before if after == before else (after - before) / math.log(after / before)
    return [L * math.log(end / start) for start, end in zip(x, y)]


@lru_cache
def korea_base():
    return indicator("NY.GNP.MKTP.CD")[0]["KOR", 2025] / indicator("SP.POP.TOTL")[0]["KOR", 2025]


def verify_path(path, assumptions, shock):
    """Use direct year powers and replace exactly one FX term on the shock path."""
    g, d, n, f, s = (k / 100 for k in assumptions)
    base = korea_base()
    premium = 2_717_062.8 / 2_676_674.8
    levels = {2025: base}
    first = None
    for t in range(1, 36):
        rate = (1 + f) ** t
        if shock == "early" or (shock is True and first is not None):
            rate *= 1.10 / (1 + f)
        value = base * (1 + g)**t * (1 + d)**t * (1 + s) / (premium * (1 + n)**t * rate)
        if first is None and value >= 50_000:
            first = 2025 + t
        levels[2025 + t] = value
    exit_year = next((y for y in levels if first and y > first and levels[y] < 50_000), None)
    again = next((y for y in levels if exit_year and y > exit_year and levels[y] >= 50_000), None)
    assert (path["entry"], path["exit"], path["reentry"]) == (first, exit_year, again)
    assert [r["year"] for r in path["series"]] == list(levels)
    assert all(abs(row["value"] - levels[row["year"]]) <= 0.005001 for row in path["series"])
    return first, exit_year, again, levels


def main():
    edges = [(dict(zip(KEYS, point)), flag) for point in product(*LIMITS) for flag in (False, True, "early")]
    result = subprocess.run(
        ["node", "--experimental-strip-types", "--input-type=module", "-e", RUN],
        input=json.dumps({"periods": CASES, "bounds": edges}), cwd=ROOT, text=True,
        capture_output=True, check=True, encoding="utf-8",
    )
    actual = json.loads(result.stdout)
    factors = [indicator(code)[0] for code in (
        "NY.GNP.MKTP.CD", "NY.GNP.MKTP.CN", "NY.GDP.MKTP.CN", "NY.GDP.MKTP.KN", "SP.POP.TOTL")]
    for case, ts in zip(CASES, actual["changes"], strict=True):
        raw = lmdi(factors, *case)
        assert all(abs(a - b) < 1e-6 for a, b in zip(raw, ts, strict=True))
        print(*case, *(f"{v:+.2f}" for v in raw), "net", f"{sum(raw):+.2f}")
    for code in ("NV.IND.MANF.ZS", "NV.SRV.TOTL.ZS"):
        by_year, _ = indicator(code)
        for iso in ("USA", "FIN", "JPN", "CAN", "KOR"):
            print(code, iso, *(f"{by_year[iso, year]:.2f}%" for year in (2011, 2022)))
    sim = read(ROOT / "data/processed/road_to_50k_data.json")["simulator"]
    assert sim["base_year"] == 2025 and sim["max_horizon_year"] == 2060
    assert round(sim["base_values"]["nfi_gdp_share_pct"], 2) == 1.51
    assert abs(sim["base_values"]["nfi_gdp_share_pct"]-100*(2_717_062.8/2_676_674.8-1)) < 1e-12
    assert {item["id"] for item in actual["paths"]} == PARAMS.keys()
    for item in actual["paths"]:
        name = item["id"]
        assert item["params"] == dict(zip(KEYS, PARAMS[name]))
        timing = "early" if name == "early" else name == "shock"
        first, out, back, values = verify_path(item, PARAMS[name], timing)
        print(name, "2030", round(values[2030], 2), "threshold events",
              [(year, round(values[year], 2)) for year in (first, out, back) if year])
        if name == "base":
            ceiling = (values[first + 1] / 50_000 - 1) * 100
            assert abs(actual["ceiling"] - ceiling) < 0.00002
            print("Next annual FX change at break-even", f"{ceiling:.4f}%")
    assert actual["limits"] == {k: list(limits) for k, limits in zip(KEYS, LIMITS)}
    for (point, flag), path in zip(edges, actual["edges"], strict=True):
        verify_path(path, tuple(point.values()), flag)
    print("Boundary paths checked", len(edges))


if __name__ == "__main__":
    main()
