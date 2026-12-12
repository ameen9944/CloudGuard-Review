import "dotenv/config";
import { createApp } from "./app.js";
import { connect } from "./database.js";
import { types, providers } from "../shared.js";

const demo = process.argv.includes("--demo");
const db = await connect({ temporary: demo, uri: process.env.MONGODB_URI });
if (demo) {
  const rows = [
    ["payments-staging", "Platform", 0, 0, 4800, "Open"],
    ["vol-orders-02", "Commerce", 0, 1, 1650, "Deferred", -1],
    ["qa-runner-07", "Quality", 1, 0, 3200, "Approved"],
    ["snap-ledger", "Finance", 2, 2, 920, "Deferred", 14],
    ["dev-sandbox", "Platform", 2, 0, 5600, "Verified"],
    ["disk-build-11", "DevOps", 1, 1, 1250, "Open"],
    ["snap-checkout", "Commerce", 0, 2, 780, "Open"],
  ];
  await db.collection.insertMany(
    rows.map(([resource, owner, p, t, amount, state, days], i) => {
      const updatedAt = new Date(Date.now() - 86400000 * (i + 2));
      const until = days
        ? new Date(Date.now() + 86400000 * days).toISOString().slice(0, 10)
        : null;
      const actual = state === "Verified" ? 5100 : null;
      const history = [];
      if (state === "Verified" || state === "Approved")
        history.push({
          state: "Approved",
          note: "Owner confirmed the test workload ended.",
          updatedAt,
        });
      if (state === "Verified")
        history.push({
          state,
          actual,
          note: "Sample billing comparison after shutdown.",
          updatedAt: new Date(updatedAt.getTime() + 1000),
        });
      if (until)
        history.push({
          state,
          until,
          note: "Keep for rollback until the release is stable.",
          updatedAt,
        });
      return {
        resource,
        owner,
        provider: providers[p],
        type: types[t],
        amount,
        state,
        actual,
        until,
        updatedAt,
        history,
        revision: history.length,
      };
    }),
  );
}
const server = createApp(db.collection).listen(3000, "127.0.0.1", () =>
  console.log("Open http://127.0.0.1:3000", demo ? "Temporary demo" : ""),
);
server.on("error", async (err) => {
  console.error(err.message);
  await db.close();
  process.exitCode = 1;
});
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => server.close(() => db.close()));
