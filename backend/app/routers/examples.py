"""Worked examples for the overview page.

These are fixed questions with hand-written SQL, run live through the same read-only
executor the chat uses. They show what a question, its query and its result look like
without spending an AI call on every page view.
"""
from fastapi import APIRouter

from app.services.sql_execution import run_query

router = APIRouter(prefix="/api", tags=["examples"])

EXAMPLES = [
    {
        "label": "Lowest occupancy",
        "question": "Which properties have the lowest occupancy?",
        "sql": """SELECT Property_Name,
       SUM(Total_Units) AS Units,
       ROUND(100.0 * SUM(Occ_No_Notice + Notice_Rented
                         + Notice_Unrented)
             / SUM(Total_Units), 1) AS Occupancy_Pct
FROM property_summary
WHERE Total_Units > 0
GROUP BY Property_Name
ORDER BY Occupancy_Pct ASC
LIMIT 5;""",
    },
    {
        "label": "Largest charges",
        "question": "What are our five largest charge codes?",
        "sql": """SELECT Charge_Code,
       ROUND(SUM(Amount)) AS Total_Amount
FROM charge_code_summary
GROUP BY Charge_Code
ORDER BY Total_Amount DESC
LIMIT 5;""",
    },
    {
        "label": "Vacant, not leased",
        "question": "Where are the most units vacant and not yet leased?",
        "sql": """SELECT Property_Name,
       SUM(Vacant_Unrented) AS Vacant_Not_Leased
FROM property_summary
GROUP BY Property_Name
HAVING SUM(Vacant_Unrented) > 0
ORDER BY Vacant_Not_Leased DESC
LIMIT 5;""",
    },
]


@router.get("/examples")
def get_examples():
    out = []
    for ex in EXAMPLES:
        result = run_query(ex["sql"])
        if "error" in result:
            continue
        out.append({"label": ex["label"], "question": ex["question"], "sql": ex["sql"], "rows": result["rows"], "ms": result["ms"]})
    return out
