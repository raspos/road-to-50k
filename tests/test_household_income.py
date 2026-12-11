import csv
import io
import json
import unittest

from pipeline.household_income import RAW, build_household, household_series


class HouseholdIncomeTest(unittest.TestCase):
    def test_published_values_and_units_match_oecd(self):
        raw = json.loads(RAW.read_text(encoding="utf-8"))
        observed = build_household()
        self.assertEqual(observed["frequency"], "annual")
        self.assertEqual(observed["unit_ko"], "전년 대비 %")
        expected = {}
        for row in csv.DictReader(io.StringIO(raw["sdmx_csv"])):
            self.assertEqual(row["REF_AREA"], "KOR")
            self.assertEqual(row["TRANSACTION"], "B6N_R")
            self.assertEqual(row["UNIT_MEASURE"], "PC")
            if row["OBS_VALUE"]:
                expected[row["TIME_PERIOD"]] = float(row["OBS_VALUE"])
        self.assertEqual(observed["observations"], sorted(observed["observations"], key=lambda r: r["period"]))
        self.assertEqual({r["period"]: r["value"] for r in observed["observations"]}, expected)

    def test_mismatched_sector_and_duplicate_periods_rejected(self):
        raw = json.loads(RAW.read_text(encoding="utf-8"))
        reader = csv.DictReader(io.StringIO(raw["sdmx_csv"]))
        row = next(reader)
        for rows in [[{**row, "SECTOR": "S1"}], [row, row]]:
            text = io.StringIO()
            writer = csv.DictWriter(text, fieldnames=reader.fieldnames)
            writer.writeheader()
            writer.writerows(rows)
            with self.assertRaises(ValueError):
                household_series({**raw, "sdmx_csv": text.getvalue()})
