# CloudGuard Review

A local MERN app for deciding what to do with cloud cost recommendations. An unattached disk may still be the rollback copy for a release. A team can defer the finding with a reason, revisit it on a specific date and record measured savings only after approval.

![Dashboard with synthetic monthly costs](docs/dashboard.png)

[Review a deferred disk](docs/decision.png)

## Run

Install Node.js 24 LTS with npm. From the project directory run these commands in order.

```sh
npm ci
npm test
npm run demo
```

Open http://127.0.0.1:3000. The first test or local launch downloads MongoDB 7.0.24 via mongodb-memory-server-core. Allow internet access and time for the download. A real MongoDB process runs locally. No cloud credentials are needed.

- Demo uses seven fictional records and resets at restart.
- Stop with Ctrl+C. Run npm start for an empty persistent workspace using WiredTiger in .data. Restart after changing source files. Both modes build React with Vite before serving it.
- Optional for npm start only — copy .env.example to .env and set MONGODB_URI to an existing database URI including the database name. Keep .env private. Demo and tests always use isolated temporary databases.
- If port 3000 is busy, stop the previous server. If downloading MongoDB fails, check connectivity or use an installed MongoDB with npm start.

## Walkthrough

1. Add a provider, resource ID, team, finding type and monthly estimate in whole INR. Select a provider bar to filter. Search by team, issue or resource. CSV exports the visible rows. Summary cards always cover all records.
2. Select Reviews due. Open vol-orders-02 to see the rollback reason. Defer again with a future UTC date or approve it with a reason. Approval records a decision only.
3. Open the approved record again. Choose Verified and enter 900 with sample billing evidence. The verified total rises from ₹5,100 to ₹6,000 while potential falls by the ₹1,650 estimate. Reopen to correct a mistake. The earlier decisions stay visible.

Potential includes open, approved and deferred estimates. On hold is the deferred portion including overdue items. Due is a display status computed from the UTC date. Verified uses reviewer-entered amounts only.

## Architecture

React (src/main.jsx and src/Editor.jsx) calls the same-origin JSON API through src/api.js. Node.js runs Express (server/app.js). The official MongoDB driver stores findings with embedded history. server/database.js manages connections and indexes. server/start.js handles seeding and shutdown. shared.js contains status rules and totals. CSS provides responsive layouts and proportional provider bars. Icons use Lucide.

| Endpoint | Behaviour |
| --- | --- |
| GET /api/findings | 200 with recent updates first |
| POST /api/findings | 201 with a new open record |
| PUT /api/findings/:id | 200 with the updated record and appended decision |

Example POST body for a future recommendation importer

```json
{"provider":"AWS","resource":"vol-example","owner":"Platform","type":"Detached disk","amount":1650}
```

Example PUT body using the returned ID and revision

```json
{"revision":0,"state":"Approved","note":"Owner confirmed rollback window ended."}
```

Use Deferred with until (YYYY-MM-DD), Approved, Verified with actual, or Open. Verified requires prior approval and can only be reopened. Every decision requires a note of up to 500 characters. Provider and resource ID form a unique pair. Amounts must be positive integers up to 100 million INR. The server matches the revision in the atomic update so a second writer cannot silently overwrite a review. Refresh after a conflict.

Errors include invalid input (400), missing record (404), duplicate resource, stale revision or invalid transition (409), oversized body (413) and database failure (500).

## Testing and limits

npm test runs test/review.test.js with Node's test runner and temporary MongoDB. It checks UTC date boundaries, validation, duplicates, transition order, concurrent writes, history, savings and reopening. The walkthrough above doubles as a manual test.

Single-user localhost prototype with no authentication. Records are retained for history. Resource metadata is fixed after creation. One resource per provider and ID is assumed. Filtering runs in the browser. No live cloud scanner, billing verification, AI integration or cloud actions. A future adapter could translate an authorized recommendation feed into the POST schema after adding authentication and account scoping.

## Savings priority

The dashboard calculates priority from the original monthly estimate. It helps reviewers decide what to look at first. A high estimate alone does not establish that a resource is safe to remove.

| Monthly estimate | Priority |
| --- | --- |
| Below ₹2,000 | Low |
| ₹2,000 through ₹4,999 | Medium |
| ₹5,000 or more | High |

The table, review dialog, priority filter and CSV use the same calculation. The filter changes which records appear in the table and export. The summary cards still show the full portfolio.

### Reproduce the priority checks

Start a fresh demo. With all providers and statuses selected, expect one High, two Medium and four Low findings. Select Medium and export CSV. The two resources should be payments-staging and qa-runner-07. Clear the filter before starting the review walkthrough.

## AI development experience

ChatGPT helped with the initial MERN implementation, testing, review of suggestions and documentation. I used Frigga's Code0 (CodeZero) extension in VS Code to analyse the existing project and develop the priority feature.

| Activity | How Code0 helped | What I checked and the outcome |
| --- | --- | --- |
| Understand the application | Traced how a form submission reaches the API and explained the savings calculation in shared.js. | I added an AWS finding for ₹1,500. Potential rose from ₹12,600 to ₹14,100 and verified stayed at ₹5,100. |
| Design the priority calculation | Initially proposed storing a priority field in MongoDB. After reviewing that suggestion with ChatGPT, I asked Code0 to calculate it from the estimate. | I reviewed the revised plan before approval and checked that the ₹1,500 record displayed Low. The feature uses a shared function without a database migration. |
| Develop the interface | Added priority badges, a dropdown, a read-only display in the dialog and a CSV column. | I checked that the table displayed the new column and coloured badge, and that the dropdown remained visible in the narrow browser layout. |
| Test the thresholds | Created test/priority.test.js with cases for 1, 1999, 2000, 4999, 5000 and 5001 rupees. | I reran npm test locally and saw zero failures. Running npm run demo also rebuilt the frontend successfully and loaded the seven sample findings. |
