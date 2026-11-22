export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function api<T = any>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await fetch("/api/v1/" + path, {
    method,
    credentials: "include",
    headers: { "content-type": "application/json", "x-pharmaos-request": "1" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await response.json();
  if (!response.ok)
    throw new ApiError(data.message || "Opération impossible", response.status);
  return data;
}
export const mad = (n: number | string) =>
  new Intl.NumberFormat("fr-MA", { style: "currency", currency: "MAD" }).format(
    Number(n),
  );
export const date = (s: string) =>
  new Intl.DateTimeFormat("fr-MA", {
    dateStyle: "medium",
    timeZone: "Africa/Casablanca",
  }).format(new Date(s));
export const available = (p: any) =>
  p.batches
    .filter((b: any) => new Date(b.expiresAt) > new Date())
    .reduce((sum: number, b: any) => sum + b.quantity, 0);
