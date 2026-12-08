# Property Intelligence

Fifty Excel rent roll reports in one database. Ask it a question in plain English and see the SQL behind the answer.

**Live site:** https://intelligentproperty.vercel.app

![The overview page: a box to ask a question, four portfolio figures, and every unit of the 14 properties drawn as a square](docs/overview.png)

In a previous software engineering role, I was regularly handed raw Excel rent roll files and asked to extract the data, build structured databases, generate reports, and create AI-powered SQL chatbots. This project recreates that whole workflow from scratch.

- It cleans 50 Excel reports into 4 SQLite tables: 14 properties across 25 ledgers, 4,006 units, and 9,177 charge lines for 2,814 residents.
- It turns a question into one SQL query with Claude Haiku 5.5, checks the query in code, runs it read-only, and shows it with the rows it returned.
- Its dashboards, schema explorer and SQL console read the same database, and each headline figure shows the query behind it.

The reports are sample data. Residents appear as numbers (Resident 1, Resident 2), never as names.

Built with Next.js and TypeScript, FastAPI, SQLite and LangChain.

## A look at it

Every figure in these pictures comes from the sample data.

**The query is always shown.** The overview runs three worked questions against the database, live. An answer in the chat has the same parts: the rows, and the query that produced them.

![One worked question, "Which properties have the lowest occupancy?", with its SQL and the five rows it returns](docs/answer.png)

**One report, before and after cleaning.** The top of one export and the rows it becomes. Title, total and blank lines are dropped, two header rows become the column names, and each resident's details are filled down to every one of their charge lines. The filled cells are the ones lit here.

![The first 23 rows of an exported rent roll, each marked as dropped, column names or a kept row, above the 11 rows they become in the lease_charges table](docs/how-it-works.png)

**The guards can be run.** Seven statements are sent to the running service. Reads go through. A write is refused before it reaches the database, a runaway query is stopped after 3 seconds, and a huge result is cut at 5,000 rows.

![Seven statements and what happened to each: two reads ran, two writes were refused, a second statement was rejected, a runaway query was stopped and a huge result was cut](docs/guards.png)

**Dashboards that agree with the chat.** Occupancy, charges, lease expirations and balances are counted the same way everywhere, and each headline figure has a button that shows its query. This is the charges view in the dark theme.

![The dashboard in the dark theme: four headline figures, and the month's charges broken down by charge code](docs/dashboard.png)

| The schema explorer | A property, opened |
|---|---|
| ![The four tables and how they join, above the columns of lease_charges](docs/schema.png) | ![The Ellsworth: 341 units drawn as squares, coloured by whether each is occupied, on notice or vacant, above its two ledgers](docs/property.png) |

## How a question is answered

Three model calls and one query. The model writes the SQL and the summary. Code decides what may run.

1. **Sort the message** (model). Is it a question about the data, or conversation? Conversation gets a short reply and stops here.
2. **Write the query** (model). One `SELECT`, written from the table definitions, a set of rules and 65 worked examples.
3. **Check the query** (code). A single `SELECT` or nothing. Anything that could write is refused before it reaches the database.
4. **Run it** (SQLite). On a read-only connection, stopped after 3 seconds, cut at 5,000 rows.
5. **Summarise** (model). A sentence or two, written from the first 50 rows. The table on screen is the full result.

## Also in it

- **SQL console.** Write a `SELECT` yourself and run it against the same database, through the same guards.
- **Property drill-down.** Select any property, anywhere, for its units, ledgers, charges, lease dates and balances. The dashboard can be focused on one property.
- **Column profiles.** The schema explorer profiles any column live: how full it is, how varied, its range and its most common values.
- **Charts, tables and CSV.** A result can be viewed as a chart or a table and saved as CSV.
- **Follow-up questions.** The chat passes the last three exchanges back as context.
- **Search.** `Ctrl K` (`⌘K` on a Mac) or `/` finds a page, a property, a question, a table or a column.
- **Issue reports.** A wrong answer can be reported from the chat, with a severity. The reports are read behind an admin password.
- **Light and dark.** Follows the system setting until you choose.
- **Checks.** 16 automated checks keep the chat, the dashboard and the guards in agreement. They run without an API key.
- **Safe to put online.** The API key stays on the server and is never in the code. The assistant answers a set number of questions per visitor and per day, so a public link cannot run up a bill. [DEPLOY.md](DEPLOY.md) has the steps.

## Tech stack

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
├── Rent_Roll_with_Lease_Charges/   # 25 rent roll reports, as exported
├── Unit_Availability/              # 25 unit availability reports, as exported
├── script.py              # ETL pipeline: Excel to CSV to SQLite
├── master_*.csv           # The cleaned data, written by script.py
├── render.yaml            # Sets up the API on Render
├── .github/workflows/     # A request every ten minutes that keeps the hosted API awake
├── DEPLOY.md              # How to put it online
├── docs/                  # The pictures in this README
├── 1_home.py              # Streamlit app (legacy prototype)
└── pages/                 # Streamlit multi-page app (legacy)
```

Other files at the top level, such as `sidebar.py`, `sql_execution.py`, `prompts/` and `photos/`, belong to the Streamlit prototype, the first version of this project.

## Data pipeline

The ETL pipeline (`script.py`) takes the raw Excel files through three stages:

1. **Extract** - Reads 50 raw Excel files from the `Rent_Roll_with_Lease_Charges/` and `Unit_Availability/` directories.
2. **Transform** - Cleans, normalizes, and structures the data. Extracts property metadata, forward-fills identity columns, removes junk rows, and standardizes property names.
3. **Load** - Writes cleaned data to intermediate CSVs, then loads into 4 SQLite tables:
   - `lease_charges` - Resident, unit, rent, and lease information
   - `property_summary` - Occupancy, vacancy, and leasing statistics per property
   - `summary_groups` - Aggregated resident type breakdowns per property
   - `charge_code_summary` - Revenue breakdown by charge code

## API endpoints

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
| `POST` | `/api/issues/{issue_id}/resolve` | Mark a report as resolved (needs the admin password) |
| `GET` | `/api/health` | Health check, with how long the API has been running |

## Getting started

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

## Example questions

- "How many vacant units do we have?"
- "Which properties have the lowest occupancy?"
- "Show me residents with a balance"
- "What is our average rent?"
- "Which leases expire in 90 days?"
- "How many total residents do we have?"

## License

This project is for demonstration and portfolio purposes.

## Author

**Rahul Jindal**, Computer Science and Business Administration at Wilfrid Laurier University. More of my work is at [rahul-jindal.vercel.app](https://rahul-jindal.vercel.app).
