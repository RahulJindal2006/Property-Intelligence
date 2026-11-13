from fastapi import APIRouter, HTTPException

from app.services import portfolio

router = APIRouter(prefix="/api", tags=["properties"])


@router.get("/properties/overview")
def get_overview():
    props = portfolio.properties()
    led = portfolio.ledgers()
    ledger_rows = [
        {
            "id": r["Property_ID"], "property": r["Property_Name"], "units": int(r["Total_Units"]),
            "occupied": int(r["Occupied"]), "occupancy": round(float(r["Pct_Occ"]), 1), "avg_rent": int(r["Avg_Rent"]) or None,
        }
        for _, r in led.sort_values("Property_ID").iterrows()
    ]
    return {
        "as_of": portfolio.report_date().strftime("%Y-%m-%d"),
        "kpis": portfolio.kpis(props),
        "status": portfolio.unit_status(props),
        "properties": props,
        "ledgers": ledger_rows,
    }


@router.get("/properties/{slug}")
def get_property(slug: str):
    """Everything about one property: its ledgers, charges, lease end dates and balances."""
    detail = portfolio.property_detail(slug)
    if detail is None:
        raise HTTPException(status_code=404, detail="No property with that name")
    return detail
