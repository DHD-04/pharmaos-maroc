import { t, useLocale } from "./i18n";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "../../../packages/ui/button";
import { api, mad, date } from "./api";

function useRequest(path: string, actorId: string) {
  const qc = useQueryClient();
  const key = "pending:" + actorId + ":" + path;
  const [pending, setPending] = useState<any>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) || "null");
    } catch {
      return null;
    }
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function send(body: any) {
    if (busy) return;
    setBusy(true);
    setError("");
    const input = pending || { ...body, idempotencyKey: crypto.randomUUID() };
    try {
      localStorage.setItem(key, JSON.stringify(input));
      setPending(input);
      await api(path, "POST", input);
      localStorage.removeItem(key);
      setPending(null);
      await qc.invalidateQueries();
      return true;
    } catch (e: any) {
      setError(e.message);
      if ([400, 401, 403, 404, 409].includes(e.status)) {
        localStorage.removeItem(key);
        setPending(null);
        await qc.invalidateQueries();
      }
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { pending, busy, error, send };
}
function Pending({ request }: { request: ReturnType<typeof useRequest> }) {
  useLocale();
  return (
    <>
      {request.error && (
        <p className="error" role="alert">
          {request.error}
        </p>
      )}
      {request.pending && (
        <div className="info">
          <p>
            {t(
              " Réponse à confirmer. Réessayez la même demande pour éviter un doublon. ",
            )}
          </p>
          <Button
            disabled={request.busy}
            onClick={() => void request.send(null)}
          >
            {t(" Réessayer la demande ")}
          </Button>
        </div>
      )}
    </>
  );
}
export function SaleAftercare({ id, actor }: { id: string; actor: any }) {
  useLocale();
  const detail = useQuery({
    queryKey: ["return-detail", id],
    queryFn: () => api(`sales/${id}/returns`),
  });
  const registers = useQuery({
    queryKey: ["cash/registers"],
    queryFn: () => api("cash/registers"),
  });
  const returns = useRequest(`sales/${id}/returns`, actor.id);
  const refund = useRequest(`sales/${id}/refunds`, actor.id);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [method, setMethod] = useState("CASH");
  const sale = detail.data;
  if (detail.error)
    return (
      <p role="alert" className="error">
        {detail.error.message}
      </p>
    );
  if (!sale) return <p>{t(" Chargement… ")}</p>;
  const allocations = sale.items.flatMap((i: any) =>
    i.batches.map((b: any) => ({
      ...b,
      name: i.name,
      remaining:
        b.quantity - b.returns.reduce((n: number, r: any) => n + r.quantity, 0),
    })),
  );
  return (
    <>
      <h2>{t(" Retours et remboursements ")}</h2>
      <p>
        {t(" Vente # ")}
        {id.slice(0, 8)}
        {t(" · Reste à rembourser : ")} <b>{mad(sale.refundDue)}</b>
      </p>
      <Pending request={returns} />
      {sale.status === "COMPLETED" &&
        !returns.pending &&
        allocations.some((b: any) => b.remaining > 0) && (
          <form
            className="form"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              if (
                await returns.send({
                  reason: f.get("reason"),
                  lines: allocations
                    .filter((b: any) => quantities[b.id] > 0)
                    .map((b: any) => ({
                      allocationId: b.id,
                      quantity: quantities[b.id],
                    })),
                })
              )
                setQuantities({});
            }}
          >
            <p className="info">
              {t(
                " Les articles retournés restent en quarantaine, séparés du stock vendable. Identifiez les lots réellement rapportés. ",
              )}
            </p>
            {allocations
              .filter((b: any) => b.remaining > 0)
              .map((b: any) => (
                <label key={b.id}>
                  {b.name}
                  {t(" · Lot ")}
                  {b.batch.number}
                  {t(" · Retournable : ")}
                  {b.remaining}
                  <input
                    aria-label={t("Retour lot ") + b.batch.number}
                    type="number"
                    min="0"
                    max={b.remaining}
                    step="1"
                    value={quantities[b.id] || 0}
                    onChange={(e) =>
                      setQuantities({
                        ...quantities,
                        [b.id]: Number(e.target.value),
                      })
                    }
                  />
                </label>
              ))}
            <label>
              {t(" Motif du retour ")}
              <input name="reason" minLength={5} maxLength={500} required />
            </label>
            <Button
              disabled={
                returns.busy || !Object.values(quantities).some((v) => v > 0)
              }
            >
              {t(" Enregistrer le retour en quarantaine ")}
            </Button>
          </form>
        )}
      <h3 className="spaced">{t(" Régler le remboursement ")}</h3>
      <Pending request={refund} />
      {Number(sale.refundDue) > 0 && !refund.pending && (
        <form
          className="form"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = new FormData(form);
            const body: any = {
              amount: f.get("amount"),
              reason: f.get("reason"),
              method,
            };
            if (method === "CASH") body.cashSessionId = f.get("cashSessionId");
            else {
              body.externalReference = f.get("reference");
              body.externalConfirmed = true;
            }
            if (await refund.send(body)) form.reset();
          }}
        >
          <label>
            {t(" Mode de remboursement ")}
            <select value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="CASH">{t(" Espèces ")}</option>
              <option value="CARD">{t(" Carte — confirmation externe ")}</option>
            </select>
          </label>
          <label>
            {t(" Montant à rembourser (MAD) ")}
            <input
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              max={sale.refundDue}
              defaultValue={sale.refundDue}
              required
            />
          </label>
          {method === "CASH" ? (
            <label>
              {t(" Session de remboursement ")}
              <select name="cashSessionId" required>
                <option value="">{t(" Sélectionner une caisse ouverte ")}</option>
                {registers.data?.flatMap((r: any) =>
                  r.sessions
                    .filter(
                      (s: any) =>
                        actor.role === "ADMIN" || s.openedBy === actor.id,
                    )
                    .map((s: any) => (
                      <option key={s.id} value={s.id}>
                        {r.name}
                      </option>
                    )),
                )}
              </select>
            </label>
          ) : (
            <label>
              {t(" Référence du remboursement externe ")}
              <input name="reference" minLength={3} maxLength={120} required />
            </label>
          )}
          <label>
            {t(" Motif du remboursement ")}
            <input name="reason" minLength={5} maxLength={500} required />
          </label>
          <label>
            <input type="checkbox" required />
            {t(
              " Je confirme le règlement effectif. Aucun paiement bancaire automatique n’est exécuté. ",
            )}
          </label>
          <Button disabled={refund.busy}>
            {t(" Enregistrer le remboursement ")}
          </Button>
        </form>
      )}
      <h3 className="spaced">{t(" Historique des retours ")}</h3>
      {sale.returns.map((r: any) => (
        <section className="card spaced" key={r.id}>
          <p>
            {date(r.createdAt)} · {mad(r.amount)} · {r.reason}
          </p>
          {r.lines.map((l: any) => (
            <p key={l.id}>
              {allocations.find((b: any) => b.id === l.allocationId)?.name} ·{" "}
              {l.quantity}
              {t(" unités · ")}{" "}
              {l.status === "QUARANTINED"
                ? t("En quarantaine")
                : l.status === "RESTOCKED"
                  ? t("Remis en stock")
                  : t("Élimination enregistrée")}
              {l.resolutionReason && " · " + l.resolutionReason}
            </p>
          ))}
        </section>
      ))}
      <h3 className="spaced">{t(" Historique des remboursements ")}</h3>
      {sale.refunds.map((r: any) => (
        <p key={r.id}>
          {date(r.createdAt)} · {mad(r.amount)} ·{" "}
          {r.method === "CASH" ? t("Espèces") : t("Carte")} · {r.reason}
          {r.externalReference && " · " + r.externalReference}
        </p>
      ))}
    </>
  );
}
export function Quarantine({ actor }: { actor: any }) {
  useLocale();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const q = useQuery({
    queryKey: ["quarantine", page],
    queryFn: () => api("quarantine?page=" + page),
  });
  return (
    <>
      <div className="page-heading">
        <h1>{t(" Quarantaine des retours ")}</h1>
      </div>
      <p className="info">
        {t(
          " Ces quantités sont exclues du stock vendable. Le pharmacien vérifie les articles et justifie chaque décision. L’élimination est enregistrée après traitement physique. ",
        )}
      </p>
      {(error || q.error) && (
        <p role="alert" className="error">
          {error || q.error?.message}
        </p>
      )}
      {q.isPending && <p>{t(" Chargement… ")}</p>}
      {q.data?.total === 0 && <p>{t(" Aucun retour en quarantaine. ")}</p>}
      {q.data?.items.map((l: any) => (
        <section className="card spaced" key={l.id}>
          <h2>
            {l.allocation.batch.product.name}
            {t(" · Lot ")}
            {l.allocation.batch.number}
          </h2>
          <p>
            {l.quantity}
            {t(" unités · Limite ")}
            {date(l.allocation.batch.expiresAt)} · {l.return.reason}
          </p>
          {actor.role === "PHARMACIST" ? (
            <form
              className="form"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                setBusy(true);
                setError("");
                try {
                  await api(`quarantine/${l.id}/resolve`, "POST", {
                    status: f.get("status"),
                    reason: f.get("reason"),
                  });
                  await qc.invalidateQueries();
                } catch (e: any) {
                  setError(e.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label>
                {t(" Décision ")}
                <select name="status">
                  <option value="DISPOSED">
                    {t(" Élimination enregistrée ")}
                  </option>
                  <option value="RESTOCKED">
                    {t(" Remise en stock après contrôle ")}
                  </option>
                </select>
              </label>
              <label>
                {t(" Justification du contrôle ")}
                <input name="reason" required minLength={5} maxLength={500} />
              </label>
              <Button disabled={busy}>{t(" Confirmer la décision ")}</Button>
            </form>
          ) : (
            <p>{t(" Décision réservée au pharmacien. ")}</p>
          )}
        </section>
      ))}
      <div className="pagination">
        <span>
          {q.data?.total || 0}
          {t(" retours ")}
        </span>
        <Button disabled={page === 1} onClick={() => setPage(page - 1)}>
          {t(" Précédent ")}
        </Button>
        <span>{page}</span>
        <Button
          disabled={page * 20 >= (q.data?.total || 0)}
          onClick={() => setPage(page + 1)}
        >
          {t(" Suivant ")}
        </Button>
      </div>
    </>
  );
}
