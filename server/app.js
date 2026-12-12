import express from "express";
import { ObjectId } from "mongodb";
import { providers, types, actions } from "../shared.js";
const valid = (x, max = 80) =>
  typeof x === "string" && x.trim() && x.length <= max;
const money = (x) => Number.isInteger(x) && x > 0 && x <= 100000000;
function future(d) {
  return (
    typeof d === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(d) &&
    Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().slice(0, 10) === d &&
    d > new Date().toISOString().slice(0, 10)
  );
}
export function createApp(collection) {
  const app = express();
  app.use(express.json({ limit: "16kb" }));
  const path = "/api/findings";
  app.get(path, async (req, res) =>
    res.json(
      await collection.find().sort({ updatedAt: -1, _id: -1 }).toArray(),
    ),
  );
  app.post(path, async (req, res) => {
    const { resource, owner, provider, type, amount } = req.body ?? {};
    if (
      !valid(resource) ||
      !valid(owner) ||
      !providers.includes(provider) ||
      !types.includes(type) ||
      !money(amount)
    )
      return res
        .status(400)
        .json({
          error:
            "Enter a resource, owner, valid provider, category and positive whole rupee estimate.",
        });
    const doc = {
      resource: resource.trim(),
      owner: owner.trim(),
      provider,
      type,
      amount,
      state: "Open",
      revision: 0,
      history: [],
      updatedAt: new Date(),
    };
    try {
      await collection.insertOne(doc);
    } catch (e) {
      if (e.code === 11000)
        return res
          .status(409)
          .json({ error: "This resource already exists for this provider." });
      throw e;
    }
    res.status(201).json(doc);
  });
  app.put(path + "/:id", async (req, res, next) => {
    const { state, note, until, revision, actual } = req.body ?? {};
    if (
      !/^[a-f0-9]{24}$/i.test(req.params.id) ||
      !actions.includes(state) ||
      !valid(note, 500) ||
      !Number.isInteger(revision)
    )
      return res
        .status(400)
        .json({ error: "Check ID, revision, action and reason." });
    if (state === "Deferred" && !future(until))
      return res
        .status(400)
        .json({ error: "Select a future review date (UTC)." });
    if (state === "Verified" && !money(actual))
      return res
        .status(400)
        .json({ error: "Enter the measured monthly saving in whole rupees." });
    const _id = new ObjectId(req.params.id);
    const old = await collection.findOne({ _id });
    if (!old) return next();
    if (old.revision !== revision)
      return res.status(409).json({ error: "Stale record. Refresh first." });
    if (
      (state === "Verified" && old.state !== "Approved") ||
      (old.state === "Verified" && state !== "Open") ||
      (state === old.state && state !== "Deferred")
    )
      return res
        .status(409)
        .json({ error: "Invalid transition. Check the current status." });
    const changes = {
      state,
      until: state === "Deferred" ? until : null,
      actual: state === "Verified" ? actual : null,
      updatedAt: new Date(),
    };
    const row = await collection.findOneAndUpdate(
      { _id, revision },
      {
        $set: changes,
        $inc: { revision: 1 },
        $push: { history: { ...changes, note: note.trim() } },
      },
      { returnDocument: "after" },
    );
    if (!row)
      return res
        .status(409)
        .json({ error: "Another review was saved. Refresh first." });
    res.json(row);
  });
  app.use("/api", (req, res) =>
    res
      .status(404)
      .json({ error: "Record or endpoint missing. Refresh the page." }),
  );
  app.use(express.static("dist"));
  app.use((err, req, res, next) => {
    if (err.status === 413)
      return res.status(413).json({ error: "Request too large." });
    if (err.status === 400)
      return res.status(400).json({ error: "Invalid JSON." });
    console.error(err.name);
    res.status(500).json({
      error: "Database request failed. Check the connection and refresh.",
    });
  });
  return app;
}
