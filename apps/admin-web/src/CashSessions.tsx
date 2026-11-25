import { useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Printer, Plus, LockKeyhole } from "lucide-react";
import { Button } from "../../../packages/ui/button";
import { api, mad } from "./api";
import "./cash.css";
import CashMovements from "./CashMovements";
const stamp = (s: string) =>
  new Intl.DateTimeFormat("fr-MA", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Casablanca",
  }).format(new Date(s));
export default function CashSessions({
  actor,
  notify,
}: {
  actor: any;
  notify: (s: string) => void;
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [registerId, setRegisterId] = useState(
    () => localStorage.getItem("cash-register:" + actor.pharmacyId) || "",
  );
  const [detailId, setDetailId] = useState("");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [counted, setCounted] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const openingKey = useRef(crypto.randomUUID());
  const registers = useQuery({
    queryKey: ["cash/registers"],
    queryFn: () => api("cash/registers"),
    refetchInterval: 5000,
  });
  const history = useQuery({
    queryKey: ["cash/sessions", page],
    queryFn: () => api("cash/sessions?page=" + page),
  });
  const selected =
    registers.data?.find((r: any) => r.id === registerId) ||
    registers.data?.[0];
  const id = detailId || selected?.sessions[0]?.id;
  const detail = useQuery({
    queryKey: ["cash/session", id],
    queryFn: () => api("cash/sessions/" + id),
    enabled: !!id,
    refetchInterval: 5000,
  });
  const s = detail.data;
  const canClose = s && (s.openedBy === actor.id || actor.role === "ADMIN");
  async function perform(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
      await qc.invalidateQueries();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">GESTION DE CAISSE</p>
          <h1>Sessions de caisse</h1>
          <p className="muted">
            Fond initial, encaissements, comptage et clôture traçable.
          </p>
        </div>
        <Button onClick={() => navigate("/pos")}>Aller à la caisse</Button>
      </div>
      <p className="info">
        Les espèces attendues comprennent le fond initial et les ventes en
        espèces, nettes de monnaie rendue, plus les apports et moins les
        retraits. Les cartes sont séparées. Un remboursement « dû » n’est pas
        une sortie d’argent et n’est pas déduit automatiquement.
      </p>
      {(registers.error || history.error || detail.error || error) && (
        <p role="alert" className="error">
          {error ||
            registers.error?.message ||
            history.error?.message ||
            detail.error?.message}
        </p>
      )}
      {registers.isPending ? (
        <p>Chargement des caisses…</p>
      ) : (
        <section className="card">
          <div className="toolbar">
            <label>
              Caisse physique
              <select
                aria-label="Caisse physique"
                value={selected?.id || ""}
                onChange={(e) => {
                  setRegisterId(e.target.value);
                  setDetailId("");
                  setCounted("");
                  setReason("");
                  openingKey.current = crypto.randomUUID();
                }}
              >
                {registers.data?.map((r: any) => (
                  <option value={r.id} key={r.id}>
                    {r.name}
                    {r.sessions.length ? " · ouverte" : " · fermée"}
                  </option>
                ))}
              </select>
            </label>
            {actor.permissions.includes("users") && (
              <form
                className="inline"
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const name = new FormData(form).get("name");
                  void perform(async () => {
                    const r = await api("cash/registers", "POST", { name });
                    setRegisterId(r.id);
                    setDetailId("");
                    form.reset();
                    notify("Caisse créée");
                  });
                }}
              >
                <input
                  aria-label="Nom de la nouvelle caisse"
                  name="name"
                  placeholder="Nom d’une nouvelle caisse"
                  minLength={2}
                  required
                />
                <Button disabled={busy}>
                  <Plus size={16} />
                  Créer
                </Button>
              </form>
            )}
          </div>
          {selected && !selected.sessions.length && !detailId && (
            <form
              className="form"
              onSubmit={(e) => {
                e.preventDefault();
                const openingAmount = String(
                  new FormData(e.currentTarget).get("openingAmount"),
                );
                void perform(async () => {
                  const opened = await api("cash/sessions", "POST", {
                    registerId: selected.id,
                    openingKey: openingKey.current,
                    openingAmount,
                  });
                  localStorage.setItem(
                    "cash-register:" + actor.pharmacyId,
                    selected.id,
                  );
                  setDetailId(opened.id);
                  openingKey.current = crypto.randomUUID();
                  notify("Session de caisse ouverte");
                });
              }}
            >
              <h2>Ouvrir une session</h2>
              <label>
                Fond initial en espèces (MAD)
                <input
                  name="openingAmount"
                  aria-label="Fond initial en espèces (MAD)"
                  inputMode="decimal"
                  pattern="[0-9]+([.][0-9]{1,2})?"
                  defaultValue="0.00"
                  required
                />
              </label>
              <Button disabled={busy}>Ouvrir la caisse</Button>
            </form>
          )}
          {id && detail.isPending && <p>Chargement de la session…</p>}
          {s && (
            <>
              <div className="cash-report receipt">
                <h2>
                  {s.closedAt ? "Rapport de clôture" : "Session en cours"} ·{" "}
                  {s.register.name}
                </h2>
                <p>
                  Session : {s.id}
                  <br />
                  Ouverte le {stamp(s.openedAt)}
                  {s.closedAt && (
                    <>
                      <br />
                      Clôturée le {stamp(s.closedAt)}
                    </>
                  )}
                </p>
                <div className="stats">
                  <Summary label="Fond initial" value={s.openingAmount} />
                  <Summary label="Ventes espèces" value={s.cashSales || "0"} />
                  <Summary label="Apports d’espèces" value={s.cashIn || "0"} />
                  <Summary
                    label="Retraits d’espèces"
                    value={s.cashOut || "0"}
                  />
                  <Summary
                    label="Ventes carte (TPE)"
                    value={s.cardSales || "0"}
                  />
                  <Summary
                    label="Espèces attendues"
                    value={s.expectedAmount || s.openingAmount}
                  />
                </div>
                {Number(s.refundDue) > 0 && (
                  <p className="info">
                    Remboursements dus : {mad(s.refundDue)} — non déduits des
                    espèces attendues.
                  </p>
                )}
                {s.closedAt && (
                  <>
                    <div className="stats">
                      <Summary
                        label="Espèces comptées"
                        value={s.countedAmount}
                      />
                      <Summary label="Écart de caisse" value={s.difference} />
                    </div>
                    <p>
                      Justification : {s.closeReason || "Aucun écart"}
                      <br />
                      Ouverture par : {s.openedBy || "Historique"}
                      <br />
                      Clôture par : {s.closedBy || "Historique"}
                    </p>
                    <p>
                      Document interne de caisse — données fictives, sans valeur
                      de facture fiscale.
                    </p>
                  </>
                )}
              </div>
              <CashMovements
                key={s.id}
                session={s}
                actor={actor}
                notify={notify}
              />
              {!s.closedAt && (
                <>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      localStorage.setItem(
                        "cash-register:" + actor.pharmacyId,
                        s.registerId,
                      );
                      navigate("/pos");
                    }}
                  >
                    Utiliser cette caisse pour les ventes
                  </Button>
                  {canClose ? (
                    <form
                      className="form spaced"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void perform(async () => {
                          const closed = await api(
                            "cash/sessions/" + s.id + "/close",
                            "POST",
                            { countedAmount: counted, reason },
                          );
                          setDetailId(closed.id);
                          notify(
                            "Clôture enregistrée. Les nouvelles ventes sur cette session sont bloquées.",
                          );
                        });
                      }}
                    >
                      <h2>Clôturer après comptage</h2>
                      <p className="muted">
                        Terminez les encaissements sur les autres postes avant
                        de confirmer. Le serveur recalcule le montant attendu au
                        moment de la clôture.
                      </p>
                      <label>
                        Espèces réellement comptées (MAD)
                        <input
                          aria-label="Espèces réellement comptées (MAD)"
                          inputMode="decimal"
                          pattern="[0-9]+([.][0-9]{1,2})?"
                          required
                          value={counted}
                          onChange={(e) => setCounted(e.target.value)}
                        />
                      </label>
                      <label>
                        Justification de l’écart
                        <input
                          aria-label="Justification de l’écart"
                          maxLength={500}
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          placeholder="Obligatoire si le comptage diffère du montant attendu"
                        />
                      </label>
                      <p>
                        Écart indicatif :{" "}
                        <b>
                          {counted
                            ? mad(Number(counted) - Number(s.expectedAmount))
                            : "—"}
                        </b>
                      </p>
                      <Button disabled={busy}>
                        <LockKeyhole size={16} />
                        Confirmer la clôture
                      </Button>
                    </form>
                  ) : (
                    <p className="info spaced">
                      La clôture est réservée à l’employé ayant ouvert cette
                      caisse ou à un administrateur.
                    </p>
                  )}
                </>
              )}
              {s.closedAt && (
                <div className="inline">
                  <Button onClick={() => window.print()}>
                    <Printer size={16} />
                    Imprimer la clôture
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setDetailId("");
                      setCounted("");
                      setReason("");
                    }}
                  >
                    Retour à la caisse actuelle
                  </Button>
                </div>
              )}
            </>
          )}
          {!selected && (
            <p>
              Aucune caisse. Un administrateur doit créer la première caisse
              physique.
            </p>
          )}
        </section>
      )}
      <section className="card spaced">
        <h2>Historique des sessions</h2>
        <table>
          <thead>
            <tr>
              <th>Caisse</th>
              <th>Ouverture</th>
              <th>État</th>
              <th>Attendu</th>
              <th>Compté</th>
              <th>Écart</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {history.data?.items.map((h: any) => (
              <tr key={h.id}>
                <td>{h.register.name}</td>
                <td>{stamp(h.openedAt)}</td>
                <td>
                  <span className={"badge " + (h.closedAt ? "blue" : "green")}>
                    {h.closedAt ? "Clôturée" : "Ouverte"}
                  </span>
                </td>
                <td>
                  {h.expectedAmount === null ? "—" : mad(h.expectedAmount)}
                </td>
                <td>{h.countedAmount === null ? "—" : mad(h.countedAmount)}</td>
                <td>{h.difference === null ? "—" : mad(h.difference)}</td>
                <td>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setRegisterId(h.registerId);
                      setDetailId(h.id);
                      setCounted("");
                      setReason("");
                    }}
                  >
                    Consulter
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {history.data?.total === 0 && (
          <p className="empty">Aucune session enregistrée.</p>
        )}
        <div className="pagination">
          <span>{history.data?.total || 0} sessions</span>
          <Button
            variant="secondary"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            Précédent
          </Button>
          <span>{page}</span>
          <Button
            variant="secondary"
            disabled={page * 20 >= (history.data?.total || 0)}
            onClick={() => setPage(page + 1)}
          >
            Suivant
          </Button>
        </div>
      </section>
    </>
  );
}
function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <p className="muted">{label}</p>
      <strong>{mad(value)}</strong>
    </div>
  );
}
