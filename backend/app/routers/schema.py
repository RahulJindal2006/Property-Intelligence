from fastapi import APIRouter

from app.database import query_df
from app.services.sql_execution import run_query

router = APIRouter(prefix="/api", tags=["schema"])

SCHEMA_DATA = {
    "stats": {
        "tables": 4,
        "total_columns": 53,
        "properties": 16,
        "engine": "SQLite"
    },
    "tables": [
        {
            "name": "lease_charges",
            "grain": "One row per charge line",
            "description": "The resident-level table, one row per charge line: rent, amenity fees, parking and so on. Unit, resident ID and name repeat on every row for a resident. Their own details (market rent, deposits, lease dates and balance) are filled in on one row only, the row where Resident_Deposit is not null, so questions about residents filter on that.",
            "example_query": "SELECT Name, Unit, Market_Rent,\n       Lease_Expiration, Balance\nFROM lease_charges\nWHERE Resident_Deposit IS NOT NULL\nORDER BY Balance DESC\nLIMIT 5;",
            "fields": [
                {"name": "Unit", "type": "TEXT", "note": "Unit number within the property"},
                {"name": "Unit_Type", "type": "TEXT", "note": "Floor-plan code from the source report"},
                {"name": "Sq_Ft", "type": "INTEGER", "note": "Square footage of the unit"},
                {"name": "Resident_ID", "type": "TEXT", "note": "Unique resident identifier"},
                {"name": "Name", "type": "TEXT", "note": "Resident name (e.g. Resident 42)"},
                {"name": "Market_Rent", "type": "REAL", "note": "Market rent for the unit, on one row per resident"},
                {"name": "Charge_Code", "type": "TEXT", "note": "RENT, AMENITY, PARKING, PETFEEM, etc."},
                {"name": "Amount", "type": "REAL", "note": "Charge amount for this line"},
                {"name": "Resident_Deposit", "type": "REAL", "note": "Security deposit held. Filled on one row per resident"},
                {"name": "Other_Deposit", "type": "REAL", "note": "Additional deposits (e.g. pet)"},
                {"name": "Move_In", "type": "TEXT", "note": "Lease start date (YYYY-MM-DD)"},
                {"name": "Lease_Expiration", "type": "TEXT", "note": "Lease end date (YYYY-MM-DD)"},
                {"name": "Move_Out", "type": "TEXT", "note": "Move-out date if applicable"},
                {"name": "Balance", "type": "REAL", "note": "Balance owed. A negative balance is a credit"},
                {"name": "Property_ID", "type": "TEXT", "note": "Short code e.g. 126r, 144r"},
                {"name": "Source_Property_Name", "type": "TEXT", "note": "Full property name"},
                {"name": "Report_Date", "type": "TEXT", "note": "Date the report was generated"}
            ]
        },
        {
            "name": "property_summary",
            "grain": "One row per ledger",
            "description": "Occupancy and leasing counts from the unit availability report, one row per ledger. A property can have several ledgers, so property and portfolio figures add up unit counts instead of averaging the percentages. Filter Total_Units > 0 to leave out ledgers that hold no units.",
            "example_query": "SELECT Property_Name,\n       SUM(Total_Units) AS Units,\n       ROUND(SUM(Pct_Occ * Total_Units)\n         / SUM(Total_Units), 2) AS Occupancy_Pct\nFROM property_summary\nWHERE Total_Units > 0\nGROUP BY Property_Name\nORDER BY Occupancy_Pct;",
            "fields": [
                {"name": "Property_ID", "type": "TEXT", "note": "Short code e.g. 126r, 153a"},
                {"name": "Property_Name", "type": "TEXT", "note": "Full display name of property"},
                {"name": "Avg_Sq_Ft", "type": "INTEGER", "note": "Average unit square footage"},
                {"name": "Avg_Rent", "type": "INTEGER", "note": "Average rent across units"},
                {"name": "Total_Units", "type": "INTEGER", "note": "Total unit count (filter > 0)"},
                {"name": "Occ_No_Notice", "type": "INTEGER", "note": "Occupied, no notice to vacate"},
                {"name": "Vacant_Rented", "type": "INTEGER", "note": "Vacant but already rented"},
                {"name": "Vacant_Unrented", "type": "INTEGER", "note": "Vacant and not yet rented"},
                {"name": "Notice_Rented", "type": "INTEGER", "note": "Notice given, replacement rented"},
                {"name": "Notice_Unrented", "type": "INTEGER", "note": "Notice given, not yet rented"},
                {"name": "Available", "type": "INTEGER", "note": "Total available units"},
                {"name": "Model", "type": "INTEGER", "note": "Model/show units"},
                {"name": "Down", "type": "INTEGER", "note": "Units taken offline"},
                {"name": "Admin", "type": "INTEGER", "note": "Admin/employee units"},
                {"name": "Pct_Occ", "type": "REAL", "note": "Occupancy % for this ledger"},
                {"name": "Pct_Occ_NonRev", "type": "REAL", "note": "Occupancy % excl. non-revenue"},
                {"name": "Pct_Leased", "type": "REAL", "note": "Leased % including notices"},
                {"name": "Pct_Trend", "type": "REAL", "note": "Trending occupancy indicator"}
            ]
        },
        {
            "name": "summary_groups",
            "grain": "One row per resident group, per ledger",
            "description": "Aggregated statistics broken down by resident type per property. Each row represents one resident category (Current/Notice/Vacant, Future Applicants, Occupied Units, etc.) for a given property. Useful for pipeline analysis, deposit totals, and occupancy breakdowns.",
            "example_query": "SELECT Property_Name, SUM(Num_Units) AS Applicants\nFROM summary_groups\nWHERE Resident_Type = 'Future Residents/Applicants'\nGROUP BY Property_Name\nORDER BY Applicants DESC;",
            "fields": [
                {"name": "Resident_Type", "type": "TEXT", "note": "Current/Notice/Vacant, Future Residents, Occupied Units, etc."},
                {"name": "Sq_Ft", "type": "REAL", "note": "Total square footage for this group"},
                {"name": "Market_Rent", "type": "REAL", "note": "Total market rent for this group"},
                {"name": "Lease_Charges", "type": "REAL", "note": "Total lease charges billed"},
                {"name": "Security_Deposit", "type": "REAL", "note": "Total security deposits held"},
                {"name": "Other_Deposits", "type": "REAL", "note": "Total other deposits held"},
                {"name": "Num_Units", "type": "REAL", "note": "Number of units in this group"},
                {"name": "Pct_Unit_Occupancy", "type": "REAL", "note": "% of units occupied in this group"},
                {"name": "Pct_Sqft_Occupied", "type": "REAL", "note": "% of sq ft occupied in this group"},
                {"name": "Balance", "type": "REAL", "note": "Total outstanding balance for group"},
                {"name": "Property_ID", "type": "TEXT", "note": "Short code e.g. 126r, 144r"},
                {"name": "Property_Name", "type": "TEXT", "note": "Full display name of property"},
                {"name": "Report_Date", "type": "TEXT", "note": "Date the report was generated"}
            ]
        },
        {
            "name": "charge_code_summary",
            "grain": "One row per charge code, per ledger",
            "description": "The amount billed for each charge code on each ledger: RENT, PARKING, AMENITY, PETFEEM, TRASH, STORAGE and more. Credits and concessions are stored as negative amounts.",
            "example_query": "SELECT Charge_Code, ROUND(SUM(Amount), 2) AS Total_Amount\nFROM charge_code_summary\nGROUP BY Charge_Code\nORDER BY Total_Amount DESC;",
            "fields": [
                {"name": "Charge_Code", "type": "TEXT", "note": "e.g. RENT, PARKING, PETFEEM, TRASH, STORAGE"},
                {"name": "Amount", "type": "REAL", "note": "Total billed for this charge code on this ledger"},
                {"name": "Property_ID", "type": "TEXT", "note": "Short code e.g. 126r, 144r"},
                {"name": "Property_Name", "type": "TEXT", "note": "Full display name of property"},
                {"name": "Report_Date", "type": "TEXT", "note": "Date the report was generated"}
            ]
        }
    ]
}


# How the tables join. property_summary has one row per ledger; the other three have many rows for each ledger.
RELATIONS = [
    {"from": "lease_charges", "to": "property_summary", "on": "Property_ID", "kind": "many charge lines for each ledger"},
    {"from": "summary_groups", "to": "property_summary", "on": "Property_ID", "kind": "five resident groups for each ledger"},
    {"from": "charge_code_summary", "to": "property_summary", "on": "Property_ID", "kind": "one row per charge code for each ledger"},
]


@router.get("/schema")
def get_schema():
    """Table notes are written by hand above; column lists, counts and sample rows come from the database itself."""
    tables = []
    total_columns = 0
    total_rows = 0
    for t in SCHEMA_DATA["tables"]:
        cols = query_df(f"PRAGMA table_info({t['name']})")
        notes = {f["name"]: f["note"] for f in t["fields"]}
        fields = [{"name": r["name"], "type": r["type"] or "TEXT", "note": notes.get(r["name"], "")} for _, r in cols.iterrows()]
        rows = int(query_df(f"SELECT COUNT(*) AS c FROM {t['name']}").iloc[0, 0])
        preview = run_query(f"SELECT * FROM {t['name']} LIMIT 5")
        total_columns += len(fields)
        total_rows += rows
        tables.append({
            **t, "fields": fields, "rows": rows,
            "preview": preview.get("rows", []),
        })
    properties = int(query_df("SELECT COUNT(DISTINCT Property_Name) AS c FROM property_summary WHERE Total_Units > 0").iloc[0, 0])
    ledgers = int(query_df("SELECT COUNT(*) AS c FROM property_summary").iloc[0, 0])
    return {
        "stats": {
            "tables": len(tables), "total_columns": total_columns, "total_rows": total_rows,
            "properties": properties, "ledgers": ledgers, "engine": "SQLite",
        },
        "tables": tables,
        "relations": RELATIONS,
    }
