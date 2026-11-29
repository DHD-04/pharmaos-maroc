import { t, useLocale, locale } from "./i18n";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "../../../packages/ui/button";
import { api, mad } from "./api";

type MovementInput = {
  idempotencyKey: string;
  kind: string;
  amount: string;
  reason: string;
};
export default function CashMovements({
  session,
  actor,
  notify,
}: {
  session: any;
  actor: any;
  notify: (s: string) => void;
}) {
  useLocale();
  const qc = useQueryClient();
  const storageKey = `cash-movement:${actor.id}:${session.id}`;
  const [pending, setPending] = useState<MovementInput | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey) || "null");
    } catch {
      return null;
    }
  });
  const [kind, setKind] = useState(pending?.kind || "IN");
  const [amount, setAmount] = useState(pending?.amount || "");
  const [reason, setReason] = useState(pending?.reason || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const canRecord = session.openedBy === actor.id || actor.role === "ADMIN";
  const history = useQuery({
    queryKey: ["cash/movements", session.id, page],
    queryFn: () => api(`cash/sessions/${session.id}/movements?page=${page}`),
    refetchInterval: 5000,
  });
  async function submit() {
    if (busy) return;
    setBusy(true);
    setError("");
    const input = pending || {
      idempotencyKey: crypto.randomUUID(),
      kind,
      amount,
      reason: reason.trim(),
    };
    try {
      localStorage.setItem(storageKey, JSON.stringify(input));
      setPending(input);
      await api(`cash/sessions/${session.id}/movements`, "POST", input);
      localStorage.removeItem(storageKey);
      setPending(null);
      setAmount("");
      setReason("");
      setPage(1);
      notify(t("Mouvement d’espèces enregistré"));
      await qc.invalidateQueries();
    } catch (e: any) {
      setError(e.message);
      // Definite validation/authorization refusals can be corrected; network errors retain the same key.
      if ([400, 401, 403, 404, 409].includes(e.status)) {
        localStorage.removeItem(storageKey);
        setPending(null);
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="spaced cash-movements">
      <h2>{t(" Mouvements d’espèces ")}</h2>
      <p className="muted">
        {t(
          " Apports de fond et retraits, hors ventes. Un retrait ne règle pas un remboursement dû. Les mouvements enregistrés ne sont pas modifiables. ",
        )}
      </p>
      {(error || history.error) && (
        <p role="alert" className="error">
          {error || history.error?.message}
        </p>
      )}
      {canRecord && (!session.closedAt || pending) && (
        <form
          className="form spaced"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {pending && (
            <p className="info">
              {t(
                " Une demande reste à confirmer. Réessayez : la même opération ne sera enregistrée qu’une fois. ",
              )}
            </p>
          )}
          <label>
            {t(" Type de mouvement ")}
            <select
              aria-label={t("Type de mouvement")}
              value={kind}
              disabled={busy || !!pending}
              onChange={(e) => setKind(e.target.value)}
            >
              <option value="IN">{t(" Apport d’espèces ")}</option>
              <option value="OUT">{t(" Retrait d’espèces ")}</option>
            </select>
          </label>
          <label>
            {t(" Montant du mouvement (MAD) ")}
            <input
              aria-label={t("Montant du mouvement (MAD)")}
              type="number"
              min="0.01"
              max="99999999.99"
              step="0.01"
              required
              value={amount}
              disabled={busy || !!pending}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
          <label>
            {t(" Motif du mouvement ")}
            <input
              aria-label={t("Motif du mouvement")}
              minLength={5}
              maxLength={500}
              required
              value={reason}
              disabled={busy || !!pending}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t("Ex. apport de monnaie ou dépôt au coffre")}
            />
          </label>
          <Button disabled={busy}>
            {pending
              ? t("Réessayer le mouvement")
              : t("Enregistrer le mouvement")}
          </Button>
        </form>
      )}
      {!canRecord && !session.closedAt && (
        <p className="info">
          {t(
            " Les mouvements sont réservés à l’employé ayant ouvert la caisse ou à un administrateur. ",
          )}
        </p>
      )}
      {session.closedAt && (
        <p className="info">
          {t(" Session clôturée : aucun nouveau mouvement autorisé. ")}
        </p>
      )}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>{t(" Date ")}</th>
              <th>{t(" Type ")}</th>
              <th>{t(" Montant ")}</th>
              <th>{t(" Motif ")}</th>
              <th>{t(" Auteur ")}</th>
            </tr>
          </thead>
          <tbody>
            {history.data?.items.map((m: any) => (
              <tr key={m.id}>
                <td>
                  {new Date(m.createdAt).toLocaleString(locale(), {
                    timeZone: "Africa/Casablanca",
                  })}
                </td>
                <td>{m.kind === "IN" ? t("Apport") : t("Retrait")}</td>
                <td>{mad(m.amount)}</td>
                <td>{m.reason}</td>
                <td>
                  <small>{m.createdBy}</small>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {history.isPending && <p>{t(" Chargement des mouvements… ")}</p>}
      {history.data?.total === 0 && (
        <p>{t(" Aucun mouvement d’espèces enregistré. ")}</p>
      )}
      <div className="pagination">
        <span>
          {history.data?.total || 0}
          {t(" mouvements ")}
        </span>
        <Button
          variant="secondary"
          disabled={page === 1}
          onClick={() => setPage(page - 1)}
        >
          {t(" Mouvements précédents ")}
        </Button>
        <span>{page}</span>
        <Button
          variant="secondary"
          disabled={page * 20 >= (history.data?.total || 0)}
          onClick={() => setPage(page + 1)}
        >
          {t(" Mouvements suivants ")}
        </Button>
      </div>
    </section>
  );
}
