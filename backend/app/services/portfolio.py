"""Every figure the interface shows is computed here, once.

Three rules keep the numbers consistent with the source reports:

1. A property can have several ledgers (134r, 134c and 134land are all 55 Riverwalk Place).
   Percentages are never averaged across ledgers. They are rebuilt from unit counts, so a
   3-unit ledger cannot drag down a 348-unit one.
2. In lease_charges, a resident's own details (deposits, move-in, lease expiration, balance)
   sit on one row per resident: the row where Resident_Deposit is not null. Resident-level
   figures read that row, whatever its charge code is.
3. The reports are a snapshot. "The next 90 days" is counted from the report date, not today.

A "scope" is either the whole portfolio (ids=None) or the ledger ids of one property. The same
functions serve both, so a property's panel can never disagree with the portfolio's.
"""
import re
from datetime import datetime

import pandas as pd

from app.database import query_df

EXPIRY_WINDOW_DAYS = 90
RESIDENT_TYPES = {"current": "Current/Notice/Vacant Residents", "future": "Future Residents/Applicants"}


def half_up(value: float) -> int:
    """Round the way SQL's ROUND does. Python's own round() sends 1956.5 to 1956."""
    return int(value + 0.5)


def slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def report_date() -> datetime:
    """The date the source reports were run. Everything is measured from here, not from today."""
    raw = query_df("SELECT MAX(Report_Date) AS d FROM lease_charges").iloc[0, 0]
    for fmt in ("%m/%d/%Y", "%Y-%m-%d"):
        try:
            return datetime.strptime(str(raw), fmt)
        except ValueError:
            continue
    return datetime.today()


def _in(ids: list[str] | None, column: str = "Property_ID") -> str:
    """A SQL condition that limits a query to a scope. Ledger ids come from the database, never from a request."""
    if ids is None:
        return "1 = 1"
    return f"{column} IN ({', '.join(repr(str(i)) for i in ids)})"


def ledgers() -> pd.DataFrame:
    df = query_df("SELECT * FROM property_summary")
    df["Occupied"] = df["Occ_No_Notice"] + df["Notice_Rented"] + df["Notice_Unrented"]
    df["On_Notice"] = df["Notice_Rented"] + df["Notice_Unrented"]
    return df


def residents(ids: list[str] | None = None) -> pd.DataFrame:
    """One row per resident: the row that carries the resident's own details."""
    df = query_df(f"""
        SELECT Name, Unit, Property_ID, Source_Property_Name, Market_Rent, Move_In, Lease_Expiration, Move_Out, Balance
        FROM lease_charges WHERE Resident_Deposit IS NOT NULL AND {_in(ids)}
    """)
    df["Lease_Expiration"] = pd.to_datetime(df["Lease_Expiration"], errors="coerce")
    return df


def properties() -> list[dict]:
    """One row per property, built from its ledgers' unit counts, lowest occupancy first."""
    as_of = pd.Timestamp(report_date())
    every_ledger = ledgers()
    led = every_ledger[every_ledger["Total_Units"] > 0]
    groups = query_df("SELECT * FROM summary_groups")
    applicants = groups[groups["Resident_Type"] == RESIDENT_TYPES["future"]].groupby("Property_Name")["Num_Units"].sum()
    current = groups[groups["Resident_Type"] == RESIDENT_TYPES["current"]].groupby("Property_Name")[["Security_Deposit", "Other_Deposits"]].sum()
    charges = query_df("SELECT Property_ID, SUM(Amount) AS amount FROM charge_code_summary GROUP BY Property_ID").set_index("Property_ID")["amount"]
    res = residents()

    rows = []
    for name, g in led.groupby("Property_Name"):
        # every ledger filed under this name, including ones that hold no units (land, an empty retail ledger)
        ids = sorted(every_ledger[every_ledger["Property_Name"] == name]["Property_ID"].tolist())
        units = int(g["Total_Units"].sum())
        occupied = int(g["Occupied"].sum())
        vacant_rented = int(g["Vacant_Rented"].sum())
        vacant_unrented = int(g["Vacant_Unrented"].sum())
        on_notice = int(g["On_Notice"].sum())
        with_rent = g[g["Avg_Rent"] > 0]
        mine = res[res["Property_ID"].isin(ids)]
        # Some rent rolls list totals only. Without resident rows there are no lease dates, balances or charge lines.
        detail = len(mine) >= 0.5 * occupied if occupied else len(mine) > 0
        expiring = mine[(mine["Lease_Expiration"] >= as_of) & (mine["Lease_Expiration"] <= as_of + pd.Timedelta(days=EXPIRY_WINDOW_DAYS))]
        rows.append({
            "slug": slugify(name),
            "name": name,
            "ledgers": ids,
            "units": units,
            "occupied": occupied,
            "on_notice": on_notice,
            "vacant_rented": vacant_rented,
            "vacant_unrented": vacant_unrented,
            "vacant": vacant_rented + vacant_unrented,
            "other": max(units - occupied - vacant_rented - vacant_unrented, 0),
            "available": int(g["Available"].sum()),
            "occupancy": round(100 * occupied / units, 1),
            "leased": round(float((g["Pct_Leased"] * g["Total_Units"]).sum() / units), 1),
            "trend": round(float((g["Pct_Trend"] * g["Total_Units"]).sum() / units), 1),
            "avg_rent": half_up(float((with_rent["Avg_Rent"] * with_rent["Total_Units"]).sum() / with_rent["Total_Units"].sum())) if len(with_rent) else None,
            "applicants": int(applicants.get(name, 0)),
            "security_deposit": round(float(current["Security_Deposit"].get(name, 0)), 2),
            "other_deposits": round(float(current["Other_Deposits"].get(name, 0)), 2),
            "detail": bool(detail),
            "residents": int(len(mine)) if detail else None,
            "net_charges": round(float(sum(charges.get(i, 0) for i in ids)), 2) if detail else None,
            "balance_owed": round(float(mine[mine["Balance"] > 0]["Balance"].sum()), 2) if detail else None,
            "expiring": int(len(expiring)) if detail else None,
        })
    return sorted(rows, key=lambda r: r["occupancy"])


def find_property(slug: str) -> dict | None:
    return next((p for p in properties() if p["slug"] == slug), None)


def kpis(props: list[dict]) -> dict:
    units = sum(p["units"] for p in props)
    occupied = sum(p["occupied"] for p in props)
    led = ledgers()
    with_rent = led[(led["Avg_Rent"] > 0) & (led["Total_Units"] > 0) & led["Property_ID"].isin([i for p in props for i in p["ledgers"]])]
    return {
        "properties": len(props),
        "ledgers": int(len(led)) if len(props) != 1 else len(props[0]["ledgers"]),
        "units": units,
        "occupied": occupied,
        "occupancy": round(100 * occupied / units, 1) if units else 0,
        "vacant": sum(p["vacant"] for p in props),
        "on_notice": sum(p["on_notice"] for p in props),
        "applicants": sum(p["applicants"] for p in props),
        "security_deposits": round(sum(p["security_deposit"] for p in props), 2),
        "avg_rent": half_up(float((with_rent["Avg_Rent"] * with_rent["Total_Units"]).sum() / with_rent["Total_Units"].sum())) if len(with_rent) else None,
    }


def unit_status(props: list[dict]) -> list[dict]:
    notice = sum(p["on_notice"] for p in props)
    return [
        {"key": "occupied", "label": "Occupied", "units": sum(p["occupied"] for p in props) - notice},
        {"key": "notice", "label": "Occupied, on notice", "units": notice},
        {"key": "vacant_rented", "label": "Vacant, leased", "units": sum(p["vacant_rented"] for p in props)},
        {"key": "vacant_unrented", "label": "Vacant, not leased", "units": sum(p["vacant_unrented"] for p in props)},
        {"key": "other", "label": "Model, down or not reported", "units": sum(p["other"] for p in props)},
    ]


def charge_codes(ids: list[str] | None = None) -> dict:
    df = query_df(f"""
        SELECT Charge_Code AS charge_code, ROUND(SUM(Amount), 2) AS amount, COUNT(DISTINCT Property_ID) AS ledgers
        FROM charge_code_summary WHERE {_in(ids)} GROUP BY Charge_Code ORDER BY amount DESC
    """)
    lines = df.to_dict(orient="records")
    gross = float(df[df["amount"] > 0]["amount"].sum())
    credits = float(df[df["amount"] < 0]["amount"].sum())
    return {"gross": round(gross, 2), "credits": round(credits, 2), "net": round(gross + credits, 2), "lines": lines}


def lease_expirations(res: pd.DataFrame, as_of: datetime) -> dict:
    """Lease end dates for the year after the report. `leases` is one compact row per lease: name, unit, ledger, date."""
    start = pd.Timestamp(as_of)
    year = res[(res["Lease_Expiration"] >= start) & (res["Lease_Expiration"] < start + pd.DateOffset(months=12))].sort_values("Lease_Expiration")
    upcoming = year[year["Lease_Expiration"] <= start + pd.Timedelta(days=EXPIRY_WINDOW_DAYS)]
    counts = year.groupby(year["Lease_Expiration"].dt.to_period("M")).size()
    months = pd.period_range(start=start, periods=12, freq="M")
    return {
        "window_days": EXPIRY_WINDOW_DAYS,
        "count": int(len(upcoming)),
        "by_month": [{"month": str(m), "label": m.strftime("%b %Y"), "leases": int(counts.get(m, 0))} for m in months],
        "leases": [[r["Name"], str(r["Unit"]), r["Property_ID"], r["Lease_Expiration"].strftime("%Y-%m-%d")] for _, r in year.iterrows()],
    }


def balances(res: pd.DataFrame) -> dict:
    owed = res[res["Balance"] > 0].sort_values("Balance", ascending=False)
    return {
        "count": int(len(owed)),
        "total": round(float(owed["Balance"].sum()), 2),
        "residents": [
            {"name": r["Name"], "unit": str(r["Unit"]), "ledger": r["Property_ID"], "balance": round(float(r["Balance"]), 2)}
            for _, r in owed.iterrows()
        ],
    }


def coverage(props: list[dict]) -> dict:
    """How much of the scope has resident-level rows behind it."""
    with_detail = [p for p in props if p["detail"]]
    return {
        "properties": len(props),
        "properties_with_detail": len(with_detail),
        "units": sum(p["units"] for p in props),
        "units_with_detail": sum(p["units"] for p in with_detail),
        "without_detail": sorted(p["name"] for p in props if not p["detail"]),
    }


def data_checks(res: pd.DataFrame, as_of: datetime, props: list[dict]) -> list[dict]:
    """Things in the source data a reader should know about before trusting a figure."""
    start = pd.Timestamp(as_of)
    thin = [p["name"] for p in props if not p["detail"]]
    far = res[res["Lease_Expiration"] > start + pd.DateOffset(years=10)]
    lapsed = res[(res["Lease_Expiration"] < start) & (res["Move_Out"].isna() | (res["Move_Out"] == ""))]
    return [
        {
            "label": "Properties whose rent roll lists totals only",
            "value": len(thin),
            "detail": ("No resident rows or charge lines, so charges, lease dates and balances leave them out: " + ", ".join(sorted(thin)) + "." if thin else "Every property has resident rows behind it."),
        },
        {
            "label": "Leases past expiration with no move-out",
            "value": int(len(lapsed)),
            "detail": "Residents still in place after the lease end date on the report. Usually month-to-month.",
        },
        {
            "label": "Lease end dates more than ten years out",
            "value": int(len(far)),
            "detail": ("Likely typing errors in the source, for example " + far["Lease_Expiration"].max().strftime("%Y-%m-%d") + "." if len(far) else "None found."),
        },
    ]


def sources(as_of: datetime, ids: list[str] | None = None) -> dict[str, str]:
    """The query behind each headline figure. tests/test_queries.py runs every one and compares it with the figure served."""
    day = as_of.strftime("%Y-%m-%d")
    scope = "" if ids is None else f"\n  AND {_in(ids)}"
    only = "" if ids is None else f"\nWHERE {_in(ids)}"
    return {
        "units": f"SELECT SUM(Total_Units) AS Units\nFROM property_summary\nWHERE Total_Units > 0{scope};",
        "occupancy": (
            "SELECT ROUND(100.0 * SUM(Occ_No_Notice + Notice_Rented + Notice_Unrented)\n"
            f"             / SUM(Total_Units), 1) AS Occupancy_Pct\nFROM property_summary\nWHERE Total_Units > 0{scope};"
        ),
        "vacant": f"SELECT SUM(Vacant_Rented + Vacant_Unrented) AS Vacant_Units\nFROM property_summary\nWHERE Total_Units > 0{scope};",
        "on_notice": f"SELECT SUM(Notice_Rented + Notice_Unrented) AS On_Notice\nFROM property_summary\nWHERE Total_Units > 0{scope};",
        "avg_rent": (
            "SELECT ROUND(1.0 * SUM(Avg_Rent * Total_Units) / SUM(Total_Units)) AS Avg_Rent\n"
            f"FROM property_summary\nWHERE Avg_Rent > 0\n  AND Total_Units > 0{scope};"
        ),
        "applicants": f"SELECT SUM(Num_Units) AS Applicants\nFROM summary_groups\nWHERE Resident_Type = '{RESIDENT_TYPES['future']}'{scope};",
        "security_deposits": (
            f"SELECT ROUND(SUM(Security_Deposit), 2) AS Security_Deposits\nFROM summary_groups\nWHERE Resident_Type = '{RESIDENT_TYPES['current']}'{scope};"
        ),
        "net_charges": f"SELECT ROUND(SUM(Amount), 2) AS Net_Charges\nFROM charge_code_summary{only};",
        "expiring": (
            "SELECT COUNT(*) AS Leases_Ending\nFROM lease_charges\nWHERE Resident_Deposit IS NOT NULL\n"
            f"  AND Lease_Expiration BETWEEN date('{day}') AND date('{day}', '+{EXPIRY_WINDOW_DAYS} days'){scope};"
        ),
        "balances": (
            "SELECT COUNT(*) AS Residents, ROUND(SUM(Balance), 2) AS Total_Owed\nFROM lease_charges\n"
            f"WHERE Resident_Deposit IS NOT NULL\n  AND Balance > 0{scope};"
        ),
    }


def panels(ids: list[str] | None, as_of: datetime) -> dict:
    """The parts of a dashboard that depend on resident rows and charge lines, for one scope."""
    res = residents(ids)
    return {
        "revenue": charge_codes(ids),
        "expirations": lease_expirations(res, as_of),
        "balances": balances(res),
        "sources": sources(as_of, ids),
    }


def dashboard() -> dict:
    as_of = report_date()
    props = properties()
    return {
        "as_of": as_of.strftime("%Y-%m-%d"),
        "kpis": kpis(props),
        "status": unit_status(props),
        "properties": props,
        "coverage": coverage(props),
        **panels(None, as_of),
        "checks": data_checks(residents(), as_of, props),
    }


def property_detail(slug: str) -> dict | None:
    prop = find_property(slug)
    if prop is None:
        return None
    as_of = report_date()
    ids = prop["ledgers"]
    led = ledgers()
    led = led[led["Property_ID"].isin(ids)].sort_values("Property_ID")
    res = residents(ids)
    renting = res[res["Market_Rent"] > 0]
    return {
        "as_of": as_of.strftime("%Y-%m-%d"),
        "property": prop,
        "kpis": kpis([prop]),
        "status": unit_status([prop]),
        "ledgers": [
            {
                "id": r["Property_ID"], "units": int(r["Total_Units"]), "occupied": int(r["Occupied"]),
                "vacant": int(r["Vacant_Rented"] + r["Vacant_Unrented"]), "occupancy": round(float(r["Pct_Occ"]), 1),
                "avg_rent": int(r["Avg_Rent"]) or None,
            }
            for _, r in led.iterrows()
        ],
        "rent": {"low": float(renting["Market_Rent"].min()), "high": float(renting["Market_Rent"].max())} if prop["detail"] and len(renting) else None,
        **panels(ids, as_of),
    }
