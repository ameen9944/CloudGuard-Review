import React, { useState, useRef, useEffect } from "react";
import { X } from "lucide-react";
import { types, providers, actions, priority } from "../shared";
import { request } from "./api";
function options(list) {
  return list.map((x) => <option key={x}>{x}</option>);
}
export default function Editor({ row, close, save }) {
  const dialog = useRef();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const allowed = actions.filter((a) =>
    row.state === "Verified"
      ? a === "Open"
      : a === "Verified"
        ? row.state === "Approved"
        : a !== row.state || a === "Deferred",
  );
  const [state, setState] = useState(allowed[0]);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  async function submit(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    if (row._id) body.revision = row.revision;
    for (const key of ["amount", "actual"])
      if (key in body) body[key] = Number(body[key]);
    setBusy(true);
    try {
      save(await request(row._id ? "PUT" : "POST", row._id, body));
    } catch (e) {
      setBusy(false);
      setError(e.message);
    }
  }
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => (busy ? e.preventDefault() : close())}
      aria-label="Finding"
    >
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <header>
            <h2>{row.resource || "New finding"}</h2>
            <button type="button" aria-label="Close" onClick={close}>
              <X />
            </button>
          </header>
          {row._id ? (
            <>
              <p>
                {row.owner} · {row.provider} · {row.type}
              </p>
              <p>
                <span className={"tag priority-" + priority(row.amount)}>
                  {priority(row.amount)}
                </span>
              </p>
              <small>REVIEW HISTORY</small>
              {!row.history.length && <p>No decisions yet.</p>}
              {row.history.map((h, i) => (
                <p key={i}>
                  <strong>
                    {h.state} {h.until && "until " + h.until}{" "}
                    {h.actual && "₹" + h.actual} · {h.updatedAt.slice(0, 10)}
                  </strong>
                  {h.note}
                </p>
              ))}
              <label>
                Decision
                <select
                  name="state"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                >
                  {options(allowed)}
                </select>
              </label>
              {state === "Deferred" && (
                <label>
                  Review again (UTC)
                  <input name="until" type="date" required />
                </label>
              )}
              {state === "Verified" && (
                <label>
                  Measured savings (₹/month)
                  <input
                    name="actual"
                    type="number"
                    min="1"
                    max="100000000"
                    required
                  />
                </label>
              )}
              <label>
                Reason or evidence
                <textarea name="note" maxLength="500" required rows="3" />
              </label>
            </>
          ) : (
            <>
              <label>
                Provider<select name="provider">{options(providers)}</select>
              </label>
              <label>
                Resource ID
                <input name="resource" required maxLength="80" />
              </label>
              <label>
                Owner team
                <input name="owner" required maxLength="80" />
              </label>
              <label>
                Finding<select name="type">{options(types)}</select>
              </label>
              <label>
                Estimated savings (₹/month)
                <input
                  type="number"
                  name="amount"
                  min="1"
                  max="100000000"
                  required
                />
              </label>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="primary">
            {busy ? "Saving…" : row._id ? "Save decision" : "Create finding"}
          </button>
        </fieldset>
      </form>
    </dialog>
  );
}
