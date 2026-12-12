import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Cloud,
  Layers,
  Clock,
  CheckCircle,
  Plus,
  Search,
  ArrowRight,
  Download,
  LayoutGrid,
} from "lucide-react";
import { request } from "./api";
import Editor from "./Editor";
import { status, totals, actions, providers, priority } from "../shared";
import "./style.css";
const rs = (n) => "₹" + n.toLocaleString("en-IN");
function download(rows) {
  function cell(x) {
    const s = String(x);
    return '"' + (/^[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"';
  }
  const data = [
    [
      "Resource",
      "Provider",
      "Owner",
      "Finding",
      "Status",
      "Priority",
      "Estimate INR",
      "Reported INR",
      "Review UTC",
    ],
    ...rows.map((r) => [
      r.resource,
      r.provider,
      r.owner,
      r.type,
      status(r),
      priority(r.amount),
      r.amount,
      r.actual ?? "",
      r.until ?? "",
    ]),
  ];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([data.map((row) => row.map(cell).join(",")).join("\r\n")], {
      type: "text/csv",
    }),
  );
  a.download = "cloud-review.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function App() {
  const [rows, setRows] = useState([]);
  const [query, search] = useState("");
  const [filter, select] = useState("");
  const [provider, pick] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [editor, edit] = useState(null);
  const [message, setMessage] = useState("Loading…");
  const [today, setToday] = useState(new Date().toISOString().slice(0, 10));
  useEffect(() => {
    request()
      .then((data) => {
        setRows(data);
        setMessage("");
      })
      .catch(() => setMessage("Load failed. Refresh to retry."));
    const timer = setInterval(
      () => setToday(new Date().toISOString().slice(0, 10)),
      30000,
    );
    return () => clearInterval(timer);
  }, []);
  const state = (r) => status(r, today);
  const due = rows.filter((r) => state(r) === "Due").length;
  const { potential, verified, deferred } = totals(rows);
  const shown = rows.filter(
    (r) =>
      (!filter || filter === state(r)) &&
      (!provider || r.provider === provider) &&
      (!priorityFilter || priority(r.amount) === priorityFilter) &&
      [r.owner, r.resource, r.type].some((s) =>
        s.toLowerCase().includes(query.trim().toLowerCase()),
      ),
  );
  function reset(f = "") {
    select(f);
    pick("");
    search("");
    setPriorityFilter("");
  }
  return (
    <>
      <aside>
        <strong>
          <Cloud size={28} />
          CloudGuard
        </strong>
        <nav>
          <button
            className={filter !== "Due" ? "active" : ""}
            onClick={() => reset()}
          >
            <LayoutGrid />
            Overview
          </button>
          <button
            className={filter === "Due" ? "active" : ""}
            onClick={() => reset("Due")}
          >
            <Clock />
            Reviews due <b>{due}</b>
          </button>
        </nav>
        <footer>Local workspace · INR</footer>
      </aside>
      <main>
        <header>
          <div>
            <small>FINOPS / MONTHLY SAVINGS</small>
            <h1>Cost review</h1>
          </div>
          <button
            disabled={!!message}
            className="primary"
            onClick={() => edit({})}
          >
            <Plus />
            Add finding
          </button>
        </header>
        <section>
          {[
            ["Potential", potential, Layers, "Applied"],
            ["On hold¹", deferred, Clock, "Interview"],
            ["Verified", verified, CheckCircle, "Offer"],
          ].map(([label, value, Icon, color]) => (
            <div key={label} className={"card " + color}>
              <i>
                <Icon />
              </i>
              <div>
                {label}
                <strong>{rs(value)}</strong>
              </div>
            </div>
          ))}
        </section>
        <p>
          ¹ On hold is included in potential. Verified savings are entered
          manually.
        </p>
        <article className="chart">
          <header>
            <h2>Potential by provider</h2>
            <button onClick={() => pick("")}>Show all</button>
          </header>
          {providers.map((p) => {
            const value = totals(
              rows.filter((r) => r.provider === p),
            ).potential;
            return (
              <button
                key={p}
                aria-pressed={provider === p}
                onClick={() => pick(provider === p ? "" : p)}
              >
                <span>{p}</span>
                <div>
                  <div
                    style={{
                      width: (potential ? (100 * value) / potential : 0) + "%",
                    }}
                  />
                </div>
                {rs(value)}
              </button>
            );
          })}
        </article>
        <article>
          <header>
            <h2>
              Findings <em>{shown.length}</em>
            </h2>
            <div className="tools">
              <div>
                <Search />
                <input
                  type="search"
                  aria-label="Search"
                  placeholder="Resource, team or issue"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </div>
              <select
                aria-label="Status"
                value={filter}
                onChange={(e) => select(e.target.value)}
              >
                <option value="">All statuses</option>
                {[...actions, "Due"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <select
                aria-label="Priority"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
              >
                <option value="">All priorities</option>
                <option>High</option>
                <option>Medium</option>
                <option>Low</option>
              </select>
              <button aria-label="Export CSV" onClick={() => download(shown)}>
                <Download />
                CSV
              </button>
            </div>
          </header>
          <div className="table">
            <table>
              <thead>
                <tr>
                  {[
                    "Resource / team",
                    "Finding",
                    "Status",
                    "Priority",
                    "Est. / month",
                    "",
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r._id}>
                    <td>
                      <strong>{r.resource}</strong>
                      {r.provider} · {r.owner}
                    </td>
                    <td>{r.type}</td>
                    <td>
                      <span className={"tag " + state(r)}>{state(r)}</span>
                      {r.until && <div>{r.until}</div>}
                    </td>
                    <td>
                      <span className={"tag priority-" + priority(r.amount)}>
                        {priority(r.amount)}
                      </span>
                    </td>
                    <td>
                      {rs(r.amount)}
                      {r.actual && <div>Actual {rs(r.actual)}</div>}
                    </td>
                    <td>
                      <button
                        aria-label={"Review " + r.resource}
                        onClick={() => edit(r)}
                      >
                        Review <ArrowRight />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!shown.length && (
            <p className="empty">{message || "No findings in this view."}</p>
          )}
        </article>
        <p>
          Manual review only. No cloud connection or infrastructure changes.
        </p>
      </main>
      {editor && (
        <Editor
          row={editor}
          close={() => edit(null)}
          save={(r) => {
            setRows([r, ...rows.filter((x) => x._id !== r._id)]);
            reset();
            edit(null);
          }}
        />
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
