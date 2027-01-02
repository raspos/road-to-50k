"""The film's 14-country sample is distinct from the global paths study."""
def build_review(peers, raw, metadata, start=1970, end=2025):
    rows = {}
    for code in peers:
        series = {y: raw[code].get(y) for y in range(start, end + 1)}
        first = next((y for y, value in series.items() if value is not None and value >= 50000), None)
        left = returned = None
        ten = None
        if first:
            left = next((y for y in range(first+1,end+1) if series[y] is not None and series[y] < 50000), None)
            if left:
                returned = next((y for y in range(left+1,end+1) if series[y] is not None and series[y] >= 50000), None)
            values = [series.get(first+i) for i in range(1,11)]
            if all(v is not None for v in values):
                ten = dict(start=first+1, end=first+10, usd=values[-1], below=sum(v < 50000 for v in values), values=values)
        rows[code] = dict(first=first, exit=left, reentry=returned, decade=ten)
    windows = [r["decade"] for r in rows.values() if r["decade"] is not None]
    return dict(start=start, end=end, unit="current USD per person",
                as_of=metadata["NY.GNP.MKTP.CD"]["last_updated"], countries=rows,
                totals=dict(countries=len(rows), entered=sum(bool(r["first"]) for r in rows.values()),
                            exited=sum(bool(r["exit"]) for r in rows.values()), observed=len(windows),
                            tenth_above=sum(w["usd"] >= 50000 for w in windows),
                            recovered=sum(w["usd"] >= 50000 and w["below"] > 0 for w in windows),
                            ever_below=sum(w["below"] > 0 for w in windows),
                            maintained=sum(w["below"] == 0 for w in windows)))
