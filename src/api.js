export async function request(method = "GET", id = "", data) {
  const response = await fetch("/api/findings" + (id ? "/" + id : ""), {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (response.status === 204) return;
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Request failed");
  return result;
}
