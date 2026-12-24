<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/logo-dark.svg">
    <img src="./public/logo-light.svg" alt="Statly logo" width="96" height="96">
  </picture>

  <h1>Statly</h1>

  <p>A full-stack web app that works alongside TickTick, turning your entire focus and task history into searchable records, detailed stats, medals and daily goal rings.</p>

  <p>
    <a href="https://statly-pi.vercel.app/demo"><strong>Live demo</strong></a> (guest mode, no TickTick account needed)
    ·
    <a href="https://www.carlosdmartinez.com/projects/statly">Case study</a>
    ·
    <a href="https://github.com/curlos/statly-backend">Backend repo</a>
  </p>
</div>

<br>

## Screenshots

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/screenshots/stats.webp" alt="Stats: focus totals, a breakdown by project and trend curves"><br><sub>Stats: focus totals, a breakdown by project and trend curves</sub></td>
    <td width="50%" valign="top"><img src="docs/screenshots/goal-rings.webp" alt="Daily focus goal rings with streak counts"><br><sub>Daily focus goal rings with streak counts</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="docs/screenshots/focus-records.webp" alt="Focus records: a timeline of focus sessions with notes and completed tasks"><br><sub>Focus records: a timeline of focus sessions with notes and completed tasks</sub></td>
    <td width="50%" valign="top"><img src="docs/screenshots/medals.webp" alt="Medals for focus milestones, with how many times each was earned"><br><sub>Medals for focus milestones, with how many times each was earned</sub></td>
  </tr>
</table>

## Demo

https://github.com/user-attachments/assets/5855020a-854c-402c-ad29-0d2935621e37

## What it does

- **Your whole history, searchable:** every focus session and completed task as cards with pagination, a search bar and filters for project, task, date and AI-tagged emotion.
- **Medals and challenges:** achievements for your work. Medals count how many times you've hit a milestone (a 6-hour day, a 30-hour week), and challenges track lifetime totals.
- **Deeper stats:** time adds up through nested tasks, so every parent task shows the total for itself and everything under it. Pomodoro and stopwatch sessions count together, and you can pick any date range and rank your best days, weeks and months.
- **Goal rings:** daily focus goals that fill like Apple Watch rings, each with its own projects, streaks, rest days and per-day goals.

## Why I built it

I've planned and tracked my work in TickTick for years, and I still use it every day. I wanted to go further with that history: search any session in seconds, see the total time spent on a task and all its subtasks, and get the same motivation I get from the stats and achievements in video games. So I built Statly as a companion to TickTick. I use it daily on my own history of 12,000+ focus sessions and 30,000+ tasks, and every page loads in under a second. Anyone can sign up and connect a TickTick account, or try guest mode with demo data.

## Technical challenges

**Every page loads in under a second.** All records lived in one JSON document per type, and the tasks one had reached 8.7 MB, over half of MongoDB's 16 MB limit and growing daily. Giving each record its own indexed document, with filtering and totals done in the database, took the slowest page from 13 seconds to under 1 second.

**A day with different hours in production.** The same day showed 9h05m on my laptop and 7h17m in production, because the server runs in UTC and my laptop in Eastern time. Every day boundary is now computed in the user's time zone, and sessions that cross midnight are split between the two days.

**Each account's data stays separate.** While testing multiple accounts, a second account's import silently took over the first account's records, because records were matched by TickTick ID alone. Records are now unique per user, and any find or update query without a user ID throws an error.

## How it's built

- **Frontend (this repo):** React, TypeScript, Redux Toolkit, Tailwind CSS, ApexCharts, Recharts
- **Backend ([statly-backend](https://github.com/curlos/statly-backend)):** Node.js, Express, MongoDB Atlas
- **Emotion service ([emotion-analyzer](https://huggingface.co/spaces/curlos/emotion-analyzer)):** Python, FastAPI, Hugging Face
- **Testing:** Jest (130+ tests in this repo), 80+ backend tests against a real MongoDB, and VoiceOver checks on desktop and mobile

The React app calls an Express API, which reads and writes MongoDB, syncs from TickTick and sends notes in batches to the Python emotion service. The app and API are hosted on Vercel.

## Credits

The font "[Pixel Operator](https://notabug.org/HarvettFox96/ttf-pixeloperator)" by Jayvee Enaguas is in the public domain ([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)). The other fonts are under the [SIL Open Font License](https://openfontlicense.org), and the Material Symbols icons are under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0).
