import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../server/app.js";
import { connect } from "../server/database.js";
import { status, totals } from "../shared.js";
test("review becomes due on its UTC date", () => {
  const row = { state: "Deferred", until: "2027-01-02" };
  assert.equal(status(row, "2027-01-01"), "Deferred");
  assert.equal(status(row, "2027-01-02"), "Due");
});
test("MongoDB review workflow", async (t) => {
  const db = await connect({ temporary: true });
  const server = createApp(db.collection).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    server.close();
    await db.close();
  });
  const url = "http://127.0.0.1:" + server.address().port + "/api/findings";
  const send = (body, path = "") =>
    fetch(url + path, {
      method: path ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  const data = {
    resource: "disk",
    owner: "QA",
    type: "Detached disk",
    provider: "AWS",
    amount: 500,
  };
  assert.equal((await send({ ...data, amount: -1 })).status, 400);
  const res = await send(data);
  assert.equal(res.status, 201);
  const path = "/" + (await res.json())._id;
  assert.equal((await send(data)).status, 409);
  const decide = (state, revision, extra = {}) =>
    send({ state, revision, note: "Review evidence", ...extra }, path);
  await t.test("reject skipped approval and impossible dates", async () => {
    assert.equal((await decide("Verified", 0, { actual: 400 })).status, 409);
    assert.equal(
      (await decide("Deferred", 0, { until: "2099-02-30" })).status,
      400,
    );
    assert.equal(
      (await decide("Deferred", 0, { until: "2099-02-28" })).status,
      200,
    );
  });
  await t.test("only one concurrent approval succeeds", async () => {
    const results = await Promise.all([
      decide("Approved", 1),
      decide("Approved", 1),
    ]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  });
  await t.test("count actual savings once and preserve history", async () => {
    assert.equal((await decide("Verified", 2, { actual: 420 })).status, 200);
    const rows = await (await fetch(url)).json();
    assert.deepEqual(totals(rows), {
      potential: 0,
      verified: 420,
      deferred: 0,
    });
    assert.equal((await db.collection.findOne()).history.length, 3);
    assert.equal((await decide("Open", 3)).status, 200);
    assert.equal((await db.collection.findOne()).actual, null);
  });
});
