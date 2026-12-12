export const types = ["Idle compute", "Detached disk", "Old snapshot"];
export const providers = ["AWS", "Azure", "GCP"];
export const actions = ["Deferred", "Approved", "Verified", "Open"];
export function status(row, today = new Date().toISOString().slice(0, 10)) {
  return row.state === "Deferred" && row.until <= today ? "Due" : row.state;
}
export function totals(rows) {
  return rows.reduce(
    (sum, row) => {
      if (row.state === "Verified") sum.verified += row.actual;
      else sum.potential += row.amount;
      if (row.state === "Deferred") sum.deferred += row.amount;
      return sum;
    },
    { potential: 0, verified: 0, deferred: 0 },
  );
}
export function priority(amount) {
  if (amount >= 5000) return "High";
  if (amount >= 2000) return "Medium";
  return "Low";
}