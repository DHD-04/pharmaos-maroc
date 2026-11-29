import { t, useLocale } from "./i18n";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "../../../packages/ui/button";
import { api, date } from "./api";

export function receivedQuantity(order: any, productId: string): number {
  return order.receipts
    .flatMap((r: any) => r.batches)
    .filter((b: any) => b.productId === productId)
    .reduce((n: number, b: any) => n + b.receivedQuantity, 0);
}
export default function OrderReceipt({
  order,
  notify,
}: {
  order: any;
  notify: (s: string) => void;
}) {
  useLocale();
  const qc = useQueryClient();
  const key = "purchase-receipt:" + order.pharmacyId + ":" + order.id;
  const [pending, setPending] = useState<any>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) || "null");
    } catch {
      return null;
    }
  });
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(form: HTMLFormElement) {
    setBusy(true);
    setError("");
    try {
      const data = new FormData(form);
      const input = pending || {
        idempotencyKey: crypto.randomUUID(),
        batches: order.items
          .filter((i: any) => (quantities[i.id] || 0) > 0)
          .map((i: any) => ({
            productId: i.productId,
            quantity: quantities[i.id],
            number: String(data.get("lot-" + i.id)).trim(),
            expiresAt: new Date(
              String(data.get("expiry-" + i.id)) + "T00:00:00Z",
            ).toISOString(),
          })),
      };
      if (!input.batches.length)
        throw new Error(t("Saisissez au moins une quantité livrée."));
      localStorage.setItem(key, JSON.stringify(input));
      setPending(input);
      await api("orders/" + order.id + "/receive", "POST", input);
      localStorage.removeItem(key);
      setPending(null);
      setQuantities({});
      form.reset();
      await qc.invalidateQueries();
      notify(t("Réception enregistrée et stock mis à jour"));
    } catch (e: any) {
      setError(e.message);
      if ([400, 401, 403, 404, 409].includes(e.status)) {
        localStorage.removeItem(key);
        setPending(null);
        await qc.invalidateQueries();
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <table aria-label={t("Suivi des quantités")}>
        <thead>
          <tr>
            <th>{t(" Article ")}</th>
            <th>{t(" Commandé ")}</th>
            <th>{t(" Reçu ")}</th>
            <th>{t(" Restant ")}</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((i: any) => (
            <tr key={i.id}>
              <td>{i.product.name}</td>
              <td>{i.quantity}</td>
              <td>{receivedQuantity(order, i.productId)}</td>
              <td>{i.quantity - receivedQuantity(order, i.productId)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {(order.status !== "RECEIVED" || pending) && (
        <form
          className="form spaced"
          onSubmit={(e) => {
            e.preventDefault();
            void submit(e.currentTarget);
          }}
        >
          <p className="info">
            {t(
              " Saisissez uniquement les quantités de cette livraison. Laissez 0 pour les articles absents. Un lot par article et par réception ; plusieurs réceptions sont possibles. ",
            )}
          </p>
          {pending ? (
            <p className="info">
              {t(
                " Réception en attente de confirmation. Réessayez la même demande pour éviter un doublon. ",
              )}
            </p>
          ) : (
            order.items
              .filter(
                (i: any) => i.quantity > receivedQuantity(order, i.productId),
              )
              .map((i: any) => (
                <fieldset key={i.id} disabled={busy}>
                  <legend>{i.product.name}</legend>
                  <label>
                    {t(" Quantité livrée ")}
                    <input
                      aria-label={t("Quantité livrée ") + i.product.name}
                      type="number"
                      min="0"
                      max={i.quantity - receivedQuantity(order, i.productId)}
                      step="1"
                      value={quantities[i.id] || 0}
                      onChange={(e) =>
                        setQuantities({
                          ...quantities,
                          [i.id]: Number(e.target.value),
                        })
                      }
                    />
                  </label>
                  <label>
                    {t(" Numéro de lot ")}
                    <input
                      name={"lot-" + i.id}
                      maxLength={80}
                      required={(quantities[i.id] || 0) > 0}
                    />
                  </label>
                  <label>
                    {t(" Date limite de délivrance (exclusive) ")}
                    <input
                      type="date"
                      name={"expiry-" + i.id}
                      required={(quantities[i.id] || 0) > 0}
                    />
                  </label>
                </fieldset>
              ))
          )}
          <Button disabled={busy}>
            {pending
              ? t("Réessayer la réception")
              : t("Valider cette livraison")}
          </Button>
        </form>
      )}
      <h2 className="spaced">{t(" Historique des réceptions ")}</h2>
      {!order.receipts.length && <p>{t(" Aucune livraison enregistrée. ")}</p>}
      {order.receipts.map((r: any) => (
        <section className="card spaced" key={r.id}>
          <p>
            {t(" Réception # ")}
            {r.id.slice(0, 8)} · {date(r.createdAt)}
          </p>
          <p className="muted">
            {t(" Auteur : ")}
            {r.createdBy || t("Historique")}
          </p>
          {r.batches.map((b: any) => (
            <p key={b.id}>
              {
                order.items.find((i: any) => i.productId === b.productId)
                  ?.product.name
              }{" "}
              {t(" · Lot ")}
              {b.number} · {b.receivedQuantity}
              {t(" unités · Limite ")} {date(b.expiresAt)}
            </p>
          ))}
        </section>
      ))}
    </>
  );
}
