"""Builds app/data/pipeline_sample.json: a real slice of one source report beside the rows it becomes.

The "How it works" page uses it to show what the cleaning step does. Run from the repository root
after `python script.py`:

    python backend/scripts/build_pipeline_sample.py

It reads the first units of one rent roll exactly as they sit in the Excel file, and the matching
rows from the database, and records which raw row became which clean row.
"""
import json
import sqlite3
from datetime import datetime
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parents[2]
LEDGER = "126r"
REPORT = ROOT / "Rent_Roll_with_Lease_Charges" / f"ResAnalytics_Rent_Roll_with_Lease_Charges_{LEDGER}.xlsx"
DATABASE = next(p for p in (ROOT / "backend" / "PropertyManagement.db", ROOT / "PropertyManagement.db") if p.exists())
OUT = ROOT / "backend" / "app" / "data" / "pipeline_sample.json"
UNITS_SHOWN = 3


def text(value) -> str:
    if value is None:
        return ""
    if isinstance(value, datetime):
        return value.strftime("%m/%d/%Y")
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value)


def main() -> None:
    sheet = openpyxl.load_workbook(REPORT, read_only=True, data_only=True).worksheets[0]
    grid = [[text(v) for v in row] for row in sheet.iter_rows(values_only=True)]

    # ---- resident rows: the title block, the header, then the first few units
    raw, clean_index, units_seen = [], 0, 0
    for i, cells in enumerate(grid):
        first, code = cells[0], cells[6]
        if i < 4:
            kind = "title"
        elif i < 6:
            kind = "header"
        elif not any(cells):
            kind = "blank"
        elif code == "Total":
            kind = "total"
        elif first and not cells[1]:
            kind = "section"
        elif first:
            kind = "resident"
            units_seen += 1
            if units_seen > UNITS_SHOWN:
                break
        else:
            kind = "charge"
        becomes = None
        if kind in ("resident", "charge"):
            becomes, clean_index = clean_index, clean_index + 1
        raw.append({"row": i + 1, "kind": kind, "cells": cells, "becomes": becomes})
    while raw and raw[-1]["kind"] == "blank":
        raw.pop()

    db = sqlite3.connect(DATABASE)
    db.row_factory = sqlite3.Row
    clean = [dict(r) for r in db.execute("SELECT * FROM lease_charges WHERE Property_ID = ? ORDER BY rowid LIMIT ?", (LEDGER, clean_index))]
    assert len(clean) == clean_index
    for line, row in zip((r for r in raw if r["becomes"] is not None), clean):  # the slice must line up with the database
        assert line["cells"][6] == row["Charge_Code"] and float(line["cells"][7]) == row["Amount"], (line, row)

    # ---- the charge summary block at the foot of the same report
    start = next(i for i, cells in enumerate(grid) if cells[0].startswith("Summary of Charges"))
    summary, n = [], 0
    for i in range(start, len(grid)):
        cells = grid[i]
        if not any(cells):
            continue
        if i < start + 2:
            kind = "title"
        elif cells[0] == "Charge Code":
            kind = "header"
        elif cells[0] == "Total":
            kind = "total"
        else:
            kind = "charge"
        becomes = None
        if kind == "charge":
            becomes, n = n, n + 1
        summary.append({"row": i + 1, "kind": kind, "cells": [cells[0], cells[3]], "becomes": becomes})
    summary_clean = [dict(r) for r in db.execute("SELECT * FROM charge_code_summary WHERE Property_ID = ? ORDER BY rowid", (LEDGER,))]
    assert [s["cells"][0] for s in summary if s["becomes"] is not None] == [r["Charge_Code"] for r in summary_clean]

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({
        "report": REPORT.name,
        "sheet_rows": len(grid),
        "samples": [
            {"key": "residents", "label": "Resident rows", "table": "lease_charges", "raw": raw, "clean": clean},
            {"key": "charges", "label": "Charge summary", "table": "charge_code_summary", "raw": summary, "clean": summary_clean},
        ],
    }, indent=1))
    print(f"wrote {OUT.relative_to(ROOT)}: {len(raw)} + {len(summary)} raw rows, {len(clean)} + {len(summary_clean)} clean rows")


if __name__ == "__main__":
    main()
