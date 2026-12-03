# Property Intelligence

A full-stack AI platform that transforms raw Excel rent roll files into a structured database and lets you query property management data using plain English. Built as a replica of a real-world software engineering workflow.

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![FastAPI](https://img.shields.io/badge/FastAPI-0.100+-009688?logo=fastapi)
![Claude](https://img.shields.io/badge/Claude-Haiku_5.5-D97757?logo=claude&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-3-003B57?logo=sqlite)
![LangChain](https://img.shields.io/badge/LangChain-Enabled-1C3C3C)

![The overview: a question box, four figures, and every unit drawn as a square](docs/overview.png)

| The dashboard | One report, before and after cleaning |
|---|---|
| ![The dashboard in the dark theme](docs/dashboard.png) | ![A slice of a real report, with what happens to each of its rows](docs/how-it-works.png) |

## Overview

In a previous software engineering role, I was regularly handed raw Excel rent roll files and tasked with extracting data, building structured databases, generating reports, and creating AI-powered SQL chatbots. This project recreates that entire end-to-end workflow from scratch.

**Key stats:** 14 properties across 25 ledgers | 4,006 units | 9,177 charge lines for 2,814 residents | 4 database tables | 50 source Excel files

## Features

- **Natural Language SQL** - Ask questions in plain English. The AI translates your words into SQL queries and returns human-readable answers.
- **Every step shown** - An answer arrives one step at a time: how the question was read, the SQL that was written, the rows it returned, then the summary. The result can be viewed as a chart or a table and saved as CSV.
- **SQL console** - Write a `SELECT` yourself and run it against the same database, through the same guards.
- **Dashboards that reconcile** - Occupancy, scheduled charges, lease expirations and balances, one view at a time, all counted from unit totals and measured from the report date, so the dashboard and the chat give the same numbers. Every headline figure has a button that shows the query behind it and runs it.
- **Property drill-down** - Select any property, anywhere, for its units, ledgers, charges, lease dates and balances. The dashboard can be focused on one property.
- **SQL Safety Layer** - Generated queries run on a read-only database connection. Anything that is not a single `SELECT` is refused before it runs, a query is stopped after 3 seconds, and a result is cut at 5,000 rows.
- **Schema explorer** - The four tables and how they join, with a live profile of any column: how full it is, how varied, its range and its most common values.
- **How it works** - A real slice of one report and the rows it becomes, the steps behind an answer, and the guards run live against the service.
- **Search from anywhere** - `Ctrl K` or `/` finds a page, a property, a question, a table or a column.
- **Issue Reporting** - Built-in feedback system to report incorrect AI responses with severity levels.
- **Conversation Context** - The chat maintains a rolling 3-message history for contextual follow-up questions.
- **Light and dark** - Follows the system setting until you choose.
- **Safe to put online** - The API key stays on the server and is never in the code. The assistant answers a set number of questions per visitor and per day, so a public link cannot run up a bill. [DEPLOY.md](DEPLOY.md) has the steps.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4, Recharts |
| Backend | FastAPI, Python, Uvicorn |
| AI/LLM | Claude Haiku 5.5 or OpenAI GPT-3.5 Turbo, through LangChain |
| Database | SQLite |
| ETL | Pandas, openpyxl |
| Legacy UI | Streamlit (original prototype) |

## Architecture

```
Property Intelligence
├── frontend/              # Next.js 16 app
│   └── src/
│       ├── app/           # Pages: overview, chat, dashboard, properties, schema, how-it-works, about, issues
│       ├── components/    # shell, ask, dashboard, charts, schema, how, ui
│       ├── lib/           # API calls, types, formatting, shared state
│       └── styles/        # The design system: tokens, base, shell, ui, charts, pages
├── backend/               # FastAPI REST API
│   ├── app/
│   │   ├── routers/       # chat, dashboard, properties, schema, pipeline, examples, issues
│   │   ├── services/      # LLM processing, SQL execution, portfolio figures, usage limits, staying awake on a free host
│   │   ├── models/        # Pydantic request/response models
│   │   ├── prompts/       # YAML prompt templates
│   │   └── data/          # A saved slice of one report, for the "How it works" page
│   ├── scripts/           # Rebuilds that slice from the Excel file
│   └── tests/             # Checks that run without an API key
├── script.py              # ETL pipeline (Excel → CSV → SQLite)
├── render.yaml            # Sets up the API on Render
├── .github/workflows/     # A request every ten minutes that keeps the hosted API awake
├── DEPLOY.md              # How to put it online
├── 1_home.py              # Streamlit app (legacy prototype)
└── pages/                 # Streamlit multi-page app (legacy)
```

## Data Pipeline

The ETL pipeline (`script.py`) processes raw Excel files through four stages:

1. **Extract** - Reads 50 raw Excel rent roll files from `Rent_Roll_with_Lease_Charges/` and `Unit_Availability/` directories.
2. **Transform** - Cleans, normalizes, and structures the data. Extracts property metadata, forward-fills identity columns, removes junk rows, and standardizes property names.
3. **Load** - Writes cleaned data to intermediate CSVs, then loads into 4 SQLite tables:
   - `lease_charges` - Resident, unit, rent, and lease information
   - `property_summary` - Occupancy, vacancy, and leasing statistics per property
   - `summary_groups` - Aggregated resident type breakdowns per property
   - `charge_code_summary` - Revenue breakdown by charge code
4. **Query** - The AI chat converts plain English into SQL and returns insights.

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/chat` | Send a message, receive AI response with optional SQL/data |
| `POST` | `/api/chat/stream` | The same answer, one step at a time as newline-delimited JSON |
| `POST` | `/api/query` | Run one read-only query (the SQL console) |
| `GET` | `/api/dashboard` | Portfolio figures, each with the SQL that reproduces it |
| `GET` | `/api/properties/overview` | One row per property, plus the ledgers behind them |
| `GET` | `/api/properties/{slug}` | One property: units, ledgers, charges, lease dates, balances |
| `GET` | `/api/schema` | Tables, columns, row counts and sample rows, read from the database |
| `GET` | `/api/pipeline` | Report and row counts, limits, and a before-and-after slice of one report |
| `GET` | `/api/examples` | Three worked questions with their SQL and live results |
| `POST` | `/api/issues` | Report a wrong answer |
| `GET` | `/api/issues` | Reported issues (needs the admin password) |
| `GET` | `/api/health` | Health check, with how long the API has been running |

## Getting Started

### Prerequisites

- Python 3.10+
- Node.js 18+
- A Claude API key, or an OpenAI one (optional: without a key everything except the assistant works)

### 1. Clone the repository

```bash
git clone https://github.com/RahulJindal2006/Property-Intelligence.git
cd Property-Intelligence
```

### 2. Build the database

The database file is not stored in the repository. Build it once from the Excel reports:

```bash
pip install pandas openpyxl
python script.py
```

This writes `PropertyManagement.db` in the project root, where the backend looks for it.

### 3. Set up the backend

```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

Copy `backend/.env.example` to `backend/.env` and fill it in:

```env
ANTHROPIC_API_KEY=your-api-key-here
ADMIN_PASSWORD=your-admin-password
```

Git ignores `.env`, so the key stays on your machine. The assistant uses Claude when `ANTHROPIC_API_KEY` is set and OpenAI when only `OPENAI_API_KEY` is. Without either, the dashboards and the SQL console still work and the chat says it is switched off. Without `ADMIN_PASSWORD` the issue console stays locked.

Start the backend server:

```bash
uvicorn app.main:app --reload --port 8000
```

### 4. Set up the frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend will be available at `http://localhost:3000` and the API at `http://localhost:8000`.

### 5. Run the checks (optional)

```bash
cd backend && python tests/test_queries.py    # no API key needed
cd frontend && npm run lint && npm run build
```

`test_queries.py` runs every example query in the SQL prompt, compares the chat's answers and every dashboard figure with the query shown for it, checks the three guards (writes are refused, long queries are stopped, long results are cut), and checks the limits that protect a public copy.

## Settings

| Variable | Where | What it does |
|----------|-------|--------------|
| `ANTHROPIC_API_KEY` | backend | Turns the chat on, answered by Claude |
| `ANTHROPIC_WORKSPACE_ID` | backend | Only for a Claude key that is not tied to one workspace: the workspace to use |
| `OPENAI_API_KEY` | backend | Turns the chat on, answered by OpenAI, when no Claude key is set |
| `CHAT_MODEL` | backend | The model to call. Defaults to `claude-haiku-5-5` or `gpt-3.5-turbo` |
| `CHAT_LIMIT_PER_VISITOR` | backend | Questions one visitor may ask in an hour. Default 20, `0` for no limit |
| `CHAT_LIMIT_PER_DAY` | backend | Questions from everybody in a day. Default 300, `0` for no limit |
| `ADMIN_PASSWORD` | backend | Unlocks the issue reports |
| `DB_PATH` | backend | Where the database file is, if not in `backend/` or the project root |
| `KEEP_AWAKE` | backend | `0` stops the API asking for its own health page, which is how it stays awake on a free host |
| `KEEP_AWAKE_URL` | backend | The API's public address, on a host other than Render (which supplies it) |
| `KEEP_AWAKE_MINUTES` | backend | How often it asks. Default 10, at most 14 |
| `BACKEND_URL` | frontend, at build time | Where the API is. Defaults to `http://localhost:8000` |
| `NEXT_PUBLIC_SITE_URL` | frontend, at build time | The site's public address, used for link previews |

## Putting it online

[DEPLOY.md](DEPLOY.md) walks through it: the API on Render (set up by `render.yaml`), the site on Vercel, and the API key kept in the host's settings, never in this repository. It also explains how the API is kept awake on Render's free plan, so that visitors are not kept waiting while it starts.

## Example Questions

- "How many vacant units do we have?"
- "Which properties have the lowest occupancy?"
- "Show me residents with a balance"
- "What is our average rent?"
- "Which leases expire in 90 days?"
- "How many total residents do we have?"

## License

This project is for demonstration and portfolio purposes.

## Author

**Rahul Jindal** - CS/BBA @ Wilfrid Laurier University
