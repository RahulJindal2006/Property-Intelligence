# Putting Property Intelligence online

You end up with one public link. The site runs on Vercel, the API runs on Render, and both rebuild by themselves whenever you push to GitHub.

```
visitor's browser  ->  Vercel (the site)  ->  Render (the API, which holds the key)  ->  Claude
```

The API key is typed into Render's settings once. It is never in this repository, and it never reaches a visitor's browser.

## Before you start

1. **The code is on GitHub.** Both hosts read it from there.
2. **A workspace with a spending cap.** In the Claude Console open [Workspaces](https://platform.claude.com/settings/workspaces), choose **Create workspace** and name it after this app. Select it, open **Spend limits** and set a monthly amount. That amount is the most this app can cost in a month. (The Default Workspace cannot have a cap, which is why this one is separate.)
3. **A Claude API key for that workspace.** On the [API keys](https://platform.claude.com/settings/keys) page choose **Create key**, link it to yourself and pick the workspace you just made. Pick the expiration with care: when a key expires the assistant stops until you paste in a new one, and **Never** avoids that. The key starts with `sk-ant-` and is shown once, so copy it somewhere safe.
4. **Some credit.** On the Console's [Billing](https://platform.claude.com/settings/billing) page choose **Buy credits**. Do not set up auto-reload: when the credit is used up the assistant simply stops. A Claude subscription does not pay for API use, though Max, Ultra and Team plans include some monthly API credit that you can claim in the Console.

## 1. The API, on Render

1. Sign in at [render.com](https://render.com) with your GitHub account.
2. Choose **New**, then **Blueprint**, and pick this repository. Render reads `render.yaml` and proposes one free web service.
3. It asks for two values:
   - `ANTHROPIC_API_KEY`: paste the key.
   - `ADMIN_PASSWORD`: make one up. It unlocks the Issue reports page.
4. Start the deploy. The first build takes a few minutes: it installs Python packages and builds the database from the Excel reports.
5. Copy the service's address. It looks like `https://property-intelligence-api.onrender.com`. Add `/api/health` to it in a browser and you should see `{"status":"ok","up_for":12}`. The number is how many seconds the API has been running.

## 2. The site, on Vercel

1. Sign in at [vercel.com](https://vercel.com) with your GitHub account.
2. Add a new project and import this repository.
3. Set **Root Directory** to `frontend`.
4. Add one environment variable: `BACKEND_URL`, set to the Render address from step 1.5.
5. Deploy. The address Vercel gives you is your public link.

## 3. Check it

Open the link and ask a question. Once it works, add the link to the repository on GitHub: the gear beside **About**, then **Website**.

If something is off:

| What you see | What to do |
|---|---|
| "Waking the server" for up to a minute | It should be rare: see **Staying awake** below. It still happens for about a minute after Render restarts the service, which it may do at any time. If you see it often, work through the checks in that section. |
| "The API key set on the server was not accepted" | The key was pasted wrongly, has expired or was deleted. In Render, open the service, then **Environment**, and paste a working key. |
| "The API key set on the server is not tied to a workspace" | Create a key for one workspace (step 3 above). Or keep the key and add `ANTHROPIC_WORKSPACE_ID` in Render's Environment, with the ID shown on the Console's Workspaces page. |
| "Out of credit or has reached its spending limit" | Buy credits in the Claude Console, or raise the limit you set there. |
| "The assistant is switched off here" | `ANTHROPIC_API_KEY` is not set on Render. |
| Pages say they could not load | `BACKEND_URL` on Vercel is missing or wrong. Fix it, then redeploy the site. |

## Staying awake

Render puts a free web service to sleep after 15 minutes without a request, and takes about a minute to start it again. A visitor who arrives then is kept waiting, so the API is kept awake in two ways:

1. **It asks for its own health page every 10 minutes**, at the public address Render gives it (`backend/app/services/keep_awake.py`). Nothing to set up: it starts with the service. `KEEP_AWAKE=0` in Render's Environment settings switches it off, and `KEEP_AWAKE_MINUTES` changes how often.
2. **GitHub asks from outside every 10 minutes** (`.github/workflows/keep-awake.yml`), through the public site. That also starts the API again if it ever did stop. If the site's address changes, change `SITE` in that file.

To check that it is working, open `/api/health` on the site and look at `up_for`, the seconds since the API started. Come back an hour later with no visits in between: the number should be about 3,600 larger. A small number means the API went to sleep and has just been woken.

Two things to know:

- **Hours.** Render gives a workspace 750 free hours a month, and a service that never sleeps uses up to 744 of them. So this should be the only free web service in its workspace. If the hours run out, Render suspends every free service in the workspace until the next month.
- **The only way to be certain** is a paid instance on Render, which never sleeps. Everything here is free and works within Render's published limits, but Render can change those.

## What it costs, and what stops it

- **Hosting:** nothing on Render's free web service and Vercel's Hobby plan.
- **Claude:** a question is three short calls to Claude Haiku 5.5. From the size of the prompts that is roughly 10,000 to 13,000 tokens in and a few hundred out, which at Haiku 5.5's prices ($0.10 per million tokens in, $0.50 out) is about a tenth to a fifth of a cent. This is an estimate, not a measurement.
- **Limits in the app:** 20 questions per visitor per hour and 300 per day in total. Change them with `CHAT_LIMIT_PER_VISITOR` and `CHAT_LIMIT_PER_DAY` in Render's Environment settings. They are counted in memory, so they start again when the server restarts. Treat them as speed bumps.
- **The hard stops:** the workspace's monthly spend limit, and your credit balance with auto-reload off. Both are enforced by Anthropic, whatever happens to this app.

The SQL console, the dashboards and every other page never call the model, so they cost nothing and are not limited.

## Later

- **Changing the code:** push to GitHub. Both hosts rebuild.
- **Changing the key:** edit it in Render's Environment settings. If a key is ever exposed, delete it in the Claude Console and create a new one.
- **Never put a key** in the code, in a commit, or in a variable on Vercel. The site does not need it: only the API talks to Claude.
