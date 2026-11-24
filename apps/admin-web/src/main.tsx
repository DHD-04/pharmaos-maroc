import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Navigate,
  useNavigate,
  useLocation,
} from "react-router-dom";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Boxes,
  Truck,
  ClipboardList,
  History,
  ChartNoAxesCombined,
  Users,
  Settings,
  RefreshCw,
  LogOut,
  Plus,
  Search,
  ScanBarcode,
  Trash2,
  Printer,
  ShieldCheck,
  Activity,
  AlertTriangle,
  Check,
  Pill,
} from "lucide-react";
import { Button } from "../../../packages/ui/button";
import { productSchema } from "../../../packages/validation";
import { cents, money } from "../../../packages/business-rules";
import { api, ApiError, mad, date, available } from "./api";
import "./styles.css";
import CashSessions from "./CashSessions";
const client = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 5000 } },
});
const Session = React.createContext<any>(null);
const Notice = React.createContext<(s: string) => void>(() => {});
const useData = (path: string) =>
  useQuery({ queryKey: [path], queryFn: () => api(path) });
function Empty({
  text = "Aucun enregistrement pour le moment.",
}: {
  text?: string;
}) {
  return (
    <div className="empty">
      <Package size={30} />
      <p>{text}</p>
    </div>
  );
}
function Load({
  query,
  children,
}: {
  query: any;
  children: (data: any) => React.ReactNode;
}) {
  if (query.isPending) return <div className="empty">Chargement…</div>;
  if (query.error)
    return (
      <div role="alert" className="error">
        {query.error.message}{" "}
        <Button variant="secondary" onClick={() => query.refetch()}>
          Réessayer
        </Button>
      </div>
    );
  return <>{children(query.data)}</>;
}
function Badge({
  children,
  tone = "green",
}: {
  children: React.ReactNode;
  tone?: string;
}) {
  return <span className={"badge " + tone}>{children}</span>;
}
function Header({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">ESPACE OFFICINE</p>
        <h1>{title}</h1>
        <p className="muted">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}
function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: React.ReactNode;
  close: () => void;
}) {
  return (
    <div className="overlay">
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="modal"
      >
        <div className="section-heading">
          <h2>{title}</h2>
          <Button variant="secondary" onClick={close}>
            Fermer
          </Button>
        </div>
        {children}
      </section>
    </div>
  );
}
function Login() {
  const qc = useQueryClient();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await api("auth/login", "POST", data);
      await qc.invalidateQueries({ queryKey: ["auth/me"] });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="login">
      <section className="login-story">
        <div className="brand">
          <span className="brand-mark">✚</span>PharmaOS<span>MAROC</span>
        </div>
        <div>
          <p className="eyebrow">VOTRE OFFICINE, EN TOUTE CLARTÉ</p>
          <h1>
            Plus de sérénité.
            <br />À chaque délivrance.
          </h1>
          <p>
            Votre caisse, vos stocks et vos équipes réunis dans un espace de
            travail local.
          </p>
          <div className="login-features">
            <ShieldCheck /> Traçabilité des lots <Activity /> Continuité sans
            Internet
          </div>
        </div>
        <small>Version de développement · Données fictives uniquement</small>
      </section>
      <section className="login-form">
        <form onSubmit={submit}>
          <span className="brand-mark">✚</span>
          <h2>Bienvenue dans votre officine</h2>
          <p className="muted">Connectez-vous à votre espace PharmaOS.</p>
          <label>
            Identifiant de pharmacie
            <input
              name="pharmacyId"
              defaultValue="00000000-0000-4000-8000-000000000001"
              required
            />
          </label>
          <label>
            Adresse e-mail
            <input
              name="email"
              type="email"
              defaultValue="admin@demo.pharmaos.test"
              required
            />
          </label>
          <label>
            Mot de passe
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <Button disabled={busy}>
            {busy ? "Connexion…" : "Se connecter"}
          </Button>
          <p className="muted small">
            Compte créé par le seed local. Le mot de passe est défini dans votre
            configuration privée.
          </p>
        </form>
      </section>
    </div>
  );
}
const nav = [
  ["/", "Vue d’ensemble", "نظرة عامة", LayoutDashboard],
  ["/pos", "Caisse", "نقطة البيع", ShoppingCart],
  ["/cash", "Sessions de caisse", "جلسات الصندوق", ClipboardList],
  ["/products", "Produits", "المنتجات", Package],
  ["/stock", "Stock & lots", "المخزون", Boxes],
  ["/expiry", "Péremptions", "الصلاحية", AlertTriangle],
  ["/suppliers", "Fournisseurs", "الموردون", Truck],
  ["/orders", "Commandes & réceptions", "الطلبات", ClipboardList],
  ["/sales", "Historique des ventes", "المبيعات", History],
  ["/reports", "Rapports", "التقارير", ChartNoAxesCombined],
  ["/users", "Équipe & permissions", "الفريق", Users],
  ["/settings", "Paramètres", "الإعدادات", Settings],
  ["/sync", "Synchronisation", "المزامنة", RefreshCw],
] as const;
function App() {
  const me = useData("auth/me");
  const [notice, setNotice] = useState("");
  const [lang, setLang] = useState(
    localStorage.getItem("pharmaos.lang") || "fr",
  );
  const location = useLocation();
  useEffect(() => {
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = lang;
    localStorage.setItem("pharmaos.lang", lang);
  }, [lang]);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(""), 7000);
      return () => clearTimeout(t);
    }
  }, [notice]);
  if (me.isPending)
    return <div className="empty">Connexion au serveur local…</div>;
  if (me.error) {
    if (me.error instanceof ApiError && me.error.status === 401)
      return <Login />;
    return (
      <div className="empty">
        <h1>Serveur local indisponible</h1>
        <p>Vérifiez le réseau et le service PharmaOS.</p>
        <Button onClick={() => me.refetch()}>Réessayer</Button>
      </div>
    );
  }
  return (
    <Session.Provider value={me.data}>
      <Notice.Provider value={setNotice}>
        <div className="app">
          <aside>
            <div className="brand">
              <span className="brand-mark">✚</span>
              <div>
                PharmaOS<small>MAROC</small>
              </div>
            </div>
            <div className="workspace-label">GESTION DE L’OFFICINE</div>
            <nav>
              {nav
                .filter(([url]) => {
                  const permission: Record<string, string> = {
                    "/": "reports",
                    "/reports": "reports",
                    "/users": "users",
                    "/settings": "users",
                    "/orders": "stock",
                    "/sales": "sell",
                    "/pos": "sell",
                    "/cash": "sell",
                  };
                  return (
                    !permission[url] ||
                    me.data.permissions.includes(permission[url])
                  );
                })
                .map(([url, label, ar, Icon]) => (
                  <NavLink key={url} to={url} end={url === "/"}>
                    <Icon size={19} />
                    {lang === "ar" ? ar : label}
                  </NavLink>
                ))}
            </nav>
            <div className="sidebar-bottom">
              <span className="avatar">
                {me.data.name.slice(0, 2).toUpperCase()}
              </span>
              <div>
                <b>{me.data.name}</b>
                <small>{me.data.role}</small>
              </div>
              <button
                aria-label="Déconnexion"
                onClick={async () => {
                  try {
                    await api("auth/logout", "POST");
                    client.clear();
                    window.location.assign("/");
                  } catch (e: any) {
                    setNotice(e.message);
                  }
                }}
              >
                <LogOut size={18} />
              </button>
            </div>
          </aside>
          <main>
            <div className="topbar">
              <span>
                PharmaOS{" "}
                <span className="muted">
                  /{" "}
                  {nav.find((n) => n[0] === location.pathname)?.[1] ||
                    "Catalogue"}
                </span>
              </span>
              <div className="topbar-right">
                <Badge tone="blue">ENVIRONNEMENT FICTIF</Badge>
                <select
                  aria-label="Langue"
                  value={lang}
                  onChange={(e) => setLang(e.target.value)}
                >
                  <option value="fr">Français</option>
                  <option value="ar">العربية — جزئي</option>
                </select>
              </div>
            </div>
            <div className="content">
              {lang === "ar" && (
                <p className="info">
                  الترجمة جزئية — بعض النماذج متوفرة بالفرنسية. Traduction
                  partielle.
                </p>
              )}
              <Routes>
                <Route
                  path="/"
                  element={
                    me.data.permissions.includes("reports") ? (
                      <Dashboard />
                    ) : (
                      <Navigate
                        to={
                          me.data.permissions.includes("sell")
                            ? "/pos"
                            : "/stock"
                        }
                      />
                    )
                  }
                />
                <Route path="/reports" element={<Dashboard report />} />
                <Route path="/pos" element={<POS />} />
                <Route
                  path="/cash"
                  element={<CashSessions actor={me.data} notify={setNotice} />}
                />
                <Route path="/products" element={<Products />} />
                <Route path="/products/new" element={<ProductForm />} />
                <Route path="/stock" element={<Stock />} />
                <Route path="/expiry" element={<Stock expiry />} />
                <Route path="/suppliers" element={<Suppliers />} />
                <Route path="/orders" element={<Orders />} />
                <Route path="/sales" element={<Sales />} />
                <Route path="/users" element={<Team />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/sync" element={<Sync />} />
                <Route path="*" element={<Navigate to="/" />} />
              </Routes>
            </div>
          </main>
        </div>
        {notice && (
          <div role="status" className="toast">
            {notice}
            <button
              aria-label="Fermer notification"
              onClick={() => setNotice("")}
            >
              ×
            </button>
          </div>
        )}
      </Notice.Provider>
    </Session.Provider>
  );
}
function Dashboard({ report = false }: { report?: boolean }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const query = useData(
    "dashboard" + (from && to ? "?from=" + from + "&to=" + to : ""),
  );
  const navigate = useNavigate();
  return (
    <>
      <Header
        title={report ? "Rapports d’activité" : "Votre officine, en un regard"}
        subtitle={
          report
            ? "Analyse des ventes validées, selon la période choisie."
            : "Les informations essentielles pour commencer votre journée."
        }
      >
        <Button onClick={() => navigate("/pos")}>
          <Plus size={17} /> Nouvelle vente
        </Button>
      </Header>
      <div className="period">
        <span>Période · Aujourd’hui par défaut</span>
        <input
          aria-label="Du"
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
        <span>au</span>
        <input
          aria-label="Au"
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
      </div>
      <Load query={query}>
        {(d) => (
          <>
            <div className="stats">
              <Stat
                label="Chiffre d’affaires"
                value={mad(d.total)}
                icon={<ChartNoAxesCombined />}
                hint="Ventes validées · MAD"
              />
              <Stat
                label="Transactions"
                value={d.transactions}
                icon={<ShoppingCart />}
                hint="Sur la période sélectionnée"
              />
              <Stat
                label="Stock à surveiller"
                value={d.lowStock.length}
                icon={<Boxes />}
                hint="Produits au seuil minimum"
              />
              <Stat
                label="Lots à surveiller"
                value={d.expiring.length}
                icon={<AlertTriangle />}
                hint="Échus ou sous 90 jours"
              />
            </div>
            <div className="dashboard-grid">
              <section className="card">
                <div className="section-heading">
                  <div>
                    <h2>Évolution des ventes</h2>
                    <p className="muted">Montants enregistrés sur la période</p>
                  </div>
                  <Badge tone="blue">MAD</Badge>
                </div>
                {d.chart.length ? (
                  <ResponsiveContainer width="100%" height={270}>
                    <BarChart data={d.chart}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="day" tickLine={false} axisLine={false} />
                      <YAxis tickLine={false} axisLine={false} />
                      <Tooltip formatter={(v: any) => mad(v)} />
                      <Bar
                        dataKey="total"
                        name="Ventes"
                        fill="#138c79"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={55}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <Empty text="Les ventes apparaîtront ici après le premier encaissement." />
                )}
              </section>
              <section className="card">
                <div className="section-heading">
                  <h2>Produits les plus vendus</h2>
                  <Pill size={20} />
                </div>
                {d.top.length ? (
                  d.top.map((p: any, i: number) => (
                    <div className="rank" key={p.name}>
                      <span>{String(i + 1).padStart(2, "0")}</span>
                      <b>{p.name}</b>
                      <Badge tone="blue">{p.quantity} unités</Badge>
                    </div>
                  ))
                ) : (
                  <Empty />
                )}
              </section>
              <section className="card">
                <div className="section-heading">
                  <h2>Dernières ventes</h2>
                  <Button
                    variant="secondary"
                    onClick={() => navigate("/sales")}
                  >
                    Voir l’historique
                  </Button>
                </div>
                <table>
                  <thead>
                    <tr>
                      <th>Référence</th>
                      <th>Date</th>
                      <th>Total</th>
                      <th>Statut</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.recent.map((s: any) => (
                      <tr key={s.id}>
                        <td>#{s.id.slice(0, 8)}</td>
                        <td>{date(s.createdAt)}</td>
                        <td className="strong">{mad(s.total)}</td>
                        <td>
                          <Badge>Validée</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!d.recent.length && <Empty />}
              </section>
              <section className="card">
                <div className="section-heading">
                  <h2>Vigilance stock</h2>
                  <Button
                    variant="secondary"
                    onClick={() => navigate("/stock")}
                  >
                    Consulter
                  </Button>
                </div>
                {d.lowStock.slice(0, 5).map((p: any) => (
                  <div className="rank" key={p.id}>
                    <span className="product-icon">
                      <Package size={18} />
                    </span>
                    <b>{p.name}</b>
                    <Badge tone="amber">{available(p)} restants</Badge>
                  </div>
                ))}
                {!d.lowStock.length && (
                  <Empty text="Aucun produit sous le seuil minimum." />
                )}
              </section>
            </div>
          </>
        )}
      </Load>
    </>
  );
}
function Stat({ label, value, icon, hint }: any) {
  return (
    <section className="stat">
      <div className="stat-label">
        {label}
        <span>{icon}</span>
      </div>
      <strong>{value}</strong>
      <small>{hint}</small>
    </section>
  );
}
function Products() {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [edit, setEdit] = useState<any>(null);
  const [filter, setFilter] = useState("");
  const data = useData(
    `products?q=${encodeURIComponent(q)}&page=${page}${filter}`,
  );
  const nav = useNavigate();
  return (
    <>
      <Header
        title="Catalogue produits"
        subtitle="Prix, codes-barres et règles de délivrance de votre officine."
      >
        <Button onClick={() => nav("/products/new")}>
          <Plus size={17} /> Ajouter un produit
        </Button>
      </Header>
      <section className="card">
        <div className="toolbar">
          <div className="search">
            <Search size={18} />
            <input
              aria-label="Rechercher un produit"
              placeholder="Rechercher un nom ou un code-barres…"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            aria-label="Filtre produits"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Tous les produits</option>
            <option value="&active=true">Actifs</option>
            <option value="&prescription=true">Sur ordonnance</option>
          </select>
        </div>
        <Load query={data}>
          {(d) => (
            <>
              <table>
                <thead>
                  <tr>
                    <th>Produit</th>
                    <th>Code-barres</th>
                    <th>Prix de vente</th>
                    <th>Disponible</th>
                    <th>Délivrance</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {d.items.map((p: any) => (
                    <tr key={p.id}>
                      <td>
                        <b>{p.name}</b>
                        <small>{p.active ? "Actif" : "Inactif"}</small>
                      </td>
                      <td className="mono">{p.barcodes[0]?.code}</td>
                      <td>{mad(p.price)}</td>
                      <td>
                        <Badge
                          tone={available(p) <= p.minStock ? "amber" : "green"}
                        >
                          {available(p)} unités
                        </Badge>
                      </td>
                      <td>
                        {p.prescription ? (
                          <Badge tone="amber">Ordonnance</Badge>
                        ) : (
                          "Standard"
                        )}
                      </td>
                      <td>
                        <Button variant="secondary" onClick={() => setEdit(p)}>
                          Modifier
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!d.items.length && <Empty />}
              <div className="pagination">
                <span>{d.total} produits</span>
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
                  disabled={page * 20 >= d.total}
                  onClick={() => setPage(page + 1)}
                >
                  Suivant
                </Button>
              </div>
            </>
          )}
        </Load>
      </section>
      {edit && (
        <Modal title="Modifier le produit" close={() => setEdit(null)}>
          <ProductForm product={edit} onDone={() => setEdit(null)} />
        </Modal>
      )}
    </>
  );
}
function ProductForm({
  product,
  onDone,
}: {
  product?: any;
  onDone?: () => void;
}) {
  const nav = useNavigate();
  const notify = React.useContext(Notice);
  const suppliers = useData("suppliers");
  const categories = useData("categories");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<any>({
    resolver: zodResolver(productSchema),
    defaultValues: product
      ? {
          name: product.name,
          barcode: product.barcodes[0]?.code,
          description: product.description,
          price: product.price,
          purchasePrice: product.purchasePrice,
          minStock: product.minStock,
          prescription: product.prescription,
          active: product.active,
          supplierId: product.supplierId,
          categoryId: product.categoryId,
        }
      : {
          price: "0.00",
          purchasePrice: "0.00",
          minStock: 5,
          active: true,
          prescription: false,
        },
  });
  const [error, setError] = useState("");
  return (
    <>
      {!product && (
        <Header
          title="Nouveau produit"
          subtitle="Catalogue fictif · Les prix saisis ne constituent pas un tarif officiel."
        />
      )}
      <form
        className="form card"
        onSubmit={handleSubmit(async (data) => {
          try {
            setError("");
            await api(
              "products" + (product ? "/" + product.id : ""),
              product ? "PUT" : "POST",
              data,
            );
            await client.invalidateQueries();
            notify("Produit enregistré");
            if (onDone) onDone();
            else nav("/products");
          } catch (e: any) {
            setError(e.message);
          }
        })}
      >
        <div className="form-grid">
          {[
            ["name", "Nom du produit"],
            ["barcode", "Code-barres"],
            ["price", "Prix de vente / PPV (MAD)"],
            ["purchasePrice", "Prix d’achat (MAD)"],
            ["description", "Description"],
            ["minStock", "Stock minimum"],
          ].map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                {...register(
                  key,
                  key === "minStock" ? { valueAsNumber: true } : {},
                )}
                type={key === "minStock" ? "number" : "text"}
              />
              {errors[key] && (
                <span className="error">{String(errors[key]?.message)}</span>
              )}
            </label>
          ))}
          <label>
            Fournisseur
            <select
              {...register("supplierId", { setValueAs: (v) => v || null })}
            >
              <option value="">Sans fournisseur</option>
              {suppliers.data?.map((s: any) => (
                <option value={s.id} key={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Catégorie
            <select
              {...register("categoryId", { setValueAs: (v) => v || null })}
            >
              <option value="">Sans catégorie</option>
              {categories.data?.map((s: any) => (
                <option value={s.id} key={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="check">
          <input type="checkbox" {...register("prescription")} /> Ordonnance et
          validation pharmaceutique obligatoires
        </label>
        <label className="check">
          <input type="checkbox" {...register("active")} /> Produit actif
        </label>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <Button disabled={isSubmitting}>Enregistrer le produit</Button>
        {product && (
          <details>
            <summary>Historique des prix</summary>
            {product.prices.map((p: any) => (
              <p key={p.id}>
                {date(p.createdAt)} · {mad(p.price)}
              </p>
            ))}
          </details>
        )}
      </form>
    </>
  );
}
function POS() {
  const actor = React.useContext(Session);
  const navigate = useNavigate();
  const [registerId, setRegisterId] = useState(
    () => localStorage.getItem("cash-register:" + actor.pharmacyId) || "",
  );
  const registers = useQuery({
    queryKey: ["cash/registers"],
    queryFn: () => api("cash/registers"),
    refetchInterval: 5000,
  });
  const selectedRegister =
    registers.data?.find((r: any) => r.id === registerId) ||
    registers.data?.[0];
  const activeSession = selectedRegister?.sessions[0];
  const notify = React.useContext(Notice);
  const [q, setQ] = useState("");
  const [scan, setScan] = useState("");
  const [cart, setCart] = useState<any[]>([]);
  const [method, setMethod] = useState("CASH");
  const [received, setReceived] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<any>(null);
  const [pending, setPending] = useState<any>(() => {
    try {
      return JSON.parse(
        sessionStorage.getItem(
          "pending-sale:" + actor.pharmacyId + ":" + actor.id,
        ) || "null",
      );
    } catch {
      return null;
    }
  });
  const scanner = useRef<HTMLInputElement>(null);
  const products = useData("products?active=true&q=" + encodeURIComponent(q));
  const total = cart.reduce((s, p) => s + cents(p.price) * p.quantity, 0);
  const locked = busy || !!pending;
  function add(p: any) {
    if (locked) return;
    if (!p.active || available(p) < 1) {
      notify("Produit indisponible ou lots périmés");
      return;
    }
    if (p.prescription && actor.role !== "PHARMACIST") {
      notify(
        "Ce produit doit être délivré dans la session d’un pharmacien habilité.",
      );
      return;
    }
    const exists = cart.find((i) => i.id === p.id);
    if (exists && exists.quantity >= available(p)) {
      notify("Stock valide insuffisant");
      return;
    }
    setCart((c) =>
      exists
        ? c.map((i) => (i.id === p.id ? { ...i, quantity: i.quantity + 1 } : i))
        : [...c, { ...p, quantity: 1 }],
    );
    scanner.current?.focus();
  }
  async function scanItem(e: React.FormEvent) {
    e.preventDefault();
    try {
      const p = await api(
        "products/barcode/" + encodeURIComponent(scan.trim()),
      );
      add(p);
      setScan("");
    } catch (e: any) {
      notify(e.message);
    }
  }
  async function pay() {
    if (busy) return;
    let payload = pending;
    if (!payload) {
      if (!cart.length) return;
      if (!activeSession) {
        notify("Ouvrez une session de caisse avant de confirmer le paiement");
        return;
      }
      try {
        cents(received || money(total));
      } catch {
        notify("Montant invalide");
        return;
      }
      payload = {
        idempotencyKey: crypto.randomUUID(),
        cashSessionId: activeSession.id,
        items: cart.map((p) => ({ productId: p.id, quantity: p.quantity })),
        method,
        received: received || money(total),
        externalConfirmed: confirmed,
        ...(reference ? { prescriptionReference: reference } : {}),
      };
      setPending(payload);
      sessionStorage.setItem(
        "pending-sale:" + actor.pharmacyId + ":" + actor.id,
        JSON.stringify(payload),
      );
    }
    setBusy(true);
    try {
      const sale = await api("sales", "POST", payload);
      setReceipt(sale);
      setCart([]);
      setPending(null);
      setReceived("");
      setReference("");
      setConfirmed(false);
      sessionStorage.removeItem(
        "pending-sale:" + actor.pharmacyId + ":" + actor.id,
      );
      await client.invalidateQueries();
      notify("Vente enregistrée et stock mis à jour");
    } catch (e: any) {
      notify(e.message);
      if (e instanceof ApiError && e.status >= 400 && e.status < 500) {
        setPending(null);
        sessionStorage.removeItem(
          "pending-sale:" + actor.pharmacyId + ":" + actor.id,
        );
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Header
        title="Caisse"
        subtitle="Scannez, vérifiez, encaissez. Les lots sont affectés automatiquement en FEFO."
      >
        <Badge tone="blue">MAD · Serveur local</Badge>
      </Header>
      <section className="card cash-toolbar">
        <label>
          Caisse utilisée
          <select
            aria-label="Caisse utilisée"
            value={selectedRegister?.id || ""}
            disabled={locked || cart.length > 0}
            onChange={(e) => {
              setRegisterId(e.target.value);
              localStorage.setItem(
                "cash-register:" + actor.pharmacyId,
                e.target.value,
              );
            }}
          >
            <option value="" disabled>
              Choisir une caisse
            </option>
            {registers.data?.map((r: any) => (
              <option key={r.id} value={r.id}>
                {r.name}
                {r.sessions.length ? " · ouverte" : " · fermée"}
              </option>
            ))}
          </select>
        </label>
        <span className={"badge " + (activeSession ? "green" : "amber")}>
          {activeSession
            ? "Session ouverte · " + activeSession.id.slice(0, 8)
            : "Ouverture de caisse requise"}
        </span>
        <Button
          variant="secondary"
          disabled={locked}
          onClick={() => navigate("/cash")}
        >
          Gérer les sessions
        </Button>
      </section>
      {registers.error && (
        <p className="error" role="alert">
          {registers.error.message}
        </p>
      )}
      <div className="pos-layout">
        <section>
          <form className="scan-box" onSubmit={scanItem}>
            <ScanBarcode size={25} />
            <input
              autoFocus
              ref={scanner}
              aria-label="Code-barres"
              placeholder="Scanner ou saisir le code-barres, puis Entrée"
              value={scan}
              disabled={locked}
              onChange={(e) => setScan(e.target.value)}
            />
            <Button disabled={locked || !scan}>Ajouter</Button>
          </form>
          <div className="search catalog-search">
            <Search size={18} />
            <input
              aria-label="Recherche caisse"
              placeholder="Ou rechercher un produit…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Load query={products}>
            {(d) => (
              <div className="product-grid">
                {d.items.map((p: any) => (
                  <button
                    className="product-card"
                    key={p.id}
                    disabled={locked || !available(p)}
                    onClick={() => add(p)}
                  >
                    <div className="product-card-top">
                      <span className="product-icon">
                        <Pill size={24} />
                      </span>
                      <Badge
                        tone={available(p) > p.minStock ? "green" : "amber"}
                      >
                        {available(p)} en stock
                      </Badge>
                    </div>
                    <h3>{p.name}</h3>
                    <p>
                      {p.prescription
                        ? "Ordonnance obligatoire"
                        : "Délivrance standard"}
                    </p>
                    <div>
                      <strong>{mad(p.price)}</strong>
                      <span className="add-icon">+</span>
                    </div>
                  </button>
                ))}
                {!d.items.length && <Empty text="Aucun produit trouvé." />}
              </div>
            )}
          </Load>
        </section>
        <section className="card cart">
          <div className="section-heading">
            <h2>Vente en cours</h2>
            <Badge tone="blue">
              {cart.reduce((s, p) => s + p.quantity, 0)} articles
            </Badge>
          </div>
          {pending && (
            <p role="alert" className="info">
              Paiement en attente de confirmation. Le panier est verrouillé.
              Réessayez avec la même clé pour éviter tout doublon.
            </p>
          )}
          <div className="cart-lines">
            {!cart.length && !pending && (
              <Empty text="Scannez votre premier produit pour commencer." />
            )}
            {cart.map((p) => (
              <div className="cart-line" key={p.id}>
                <div>
                  <b>{p.name}</b>
                  <small>{mad(p.price)} / unité</small>
                </div>
                <div className="quantity">
                  <input
                    aria-label={"Quantité " + p.name}
                    type="number"
                    min={1}
                    max={available(p)}
                    value={p.quantity}
                    disabled={locked}
                    onChange={(e) =>
                      setCart(
                        cart.map((i) =>
                          i.id === p.id
                            ? {
                                ...i,
                                quantity: Math.max(
                                  1,
                                  Math.min(
                                    available(p),
                                    Number(e.target.value) || 1,
                                  ),
                                ),
                              }
                            : i,
                        ),
                      )
                    }
                  />
                  <strong>{mad(money(cents(p.price) * p.quantity))}</strong>
                  <button
                    aria-label={"Retirer " + p.name}
                    disabled={locked}
                    onClick={() => setCart(cart.filter((i) => i.id !== p.id))}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="cart-payment">
            <div className="total">
              <span>Total à payer</span>
              <strong>{mad(money(total))}</strong>
            </div>
            <div className="payment-methods">
              <button
                className={method === "CASH" ? "selected" : ""}
                disabled={locked}
                onClick={() => setMethod("CASH")}
              >
                Espèces
              </button>
              <button
                className={method === "CARD" ? "selected" : ""}
                disabled={locked}
                onClick={() => setMethod("CARD")}
              >
                Carte · TPE externe
              </button>
            </div>
            <label>
              Montant reçu (MAD)
              <input
                inputMode="decimal"
                aria-label="Montant reçu"
                disabled={locked}
                placeholder={money(total)}
                value={received}
                onChange={(e) => setReceived(e.target.value)}
              />
            </label>
            {method === "CARD" && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={confirmed}
                  disabled={locked}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />{" "}
                Paiement confirmé sur le terminal externe
              </label>
            )}
            {cart.some((p) => p.prescription) && (
              <label>
                Référence du contrôle d’ordonnance
                <input
                  value={reference}
                  disabled={locked}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="Référence interne, sans identité patient"
                />
              </label>
            )}
            <p className="change">
              Monnaie à rendre{" "}
              <b>
                {mad(
                  Math.max(0, Number(received || money(total)) - total / 100),
                )}
              </b>
            </p>
            <Button
              className="pay-button"
              disabled={
                busy ||
                (!cart.length && !pending) ||
                (!activeSession && !pending)
              }
              onClick={pay}
            >
              <ShieldCheck size={18} />
              {busy
                ? "Enregistrement…"
                : pending
                  ? "Vérifier / réessayer la vente"
                  : "Confirmer le paiement"}
            </Button>
            <Button
              variant="secondary"
              disabled={locked || !cart.length}
              onClick={() => setCart([])}
            >
              Annuler le panier
            </Button>
          </div>
        </section>
      </div>
      {receipt && <Receipt sale={receipt} close={() => setReceipt(null)} />}
    </>
  );
}
function Receipt({ sale, close }: any) {
  const settings = useData("settings");
  return (
    <Modal title="Reçu de vente" close={close}>
      <div className="receipt">
        <h2>{settings.data?.name || "PharmaOS"}</h2>
        <p>
          {settings.data?.address}
          <br />
          {settings.data?.phone}
        </p>
        <p>DÉMONSTRATION — DONNÉES FICTIVES</p>
        <p>
          Référence : {sale.id}
          <br />
          Session de caisse :{" "}
          {sale.cashSessionId || "Vente antérieure au suivi des sessions"}
          <br />
          {date(sale.createdAt)} · {sale.status}
        </p>
        <hr />
        {sale.items.map((i: any) => (
          <div key={i.id}>
            <p>
              <b>{i.name}</b> · {i.quantity} × {mad(i.unitPrice)}
              <span>{mad(Number(i.unitPrice) * i.quantity)}</span>
            </p>
            <small>
              Lots :{" "}
              {i.batches
                .map((b: any) => b.batch.number + " × " + b.quantity)
                .join(", ")}
            </small>
          </div>
        ))}
        <hr />
        <h2>Total : {mad(sale.total)}</h2>
        {sale.payments.map((p: any) => (
          <p key={p.id}>
            {p.method === "CARD"
              ? "Carte confirmée sur terminal externe"
              : p.method === "CASH"
                ? "Espèces"
                : p.method}{" "}
            · {mad(p.amount)}
            <br />
            Reçu : {mad(p.received)} · Monnaie : {mad(p.change)}
          </p>
        ))}
        <p>Merci de votre visite.</p>
      </div>
      <Button onClick={() => window.print()}>
        <Printer size={17} /> Imprimer le ticket
      </Button>
    </Modal>
  );
}
function Stock({ expiry = false }: { expiry?: boolean }) {
  const q = useData("stock");
  const movements = useData("stock/movements");
  const [search, setSearch] = useState("");
  const [adjusting, setAdjusting] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const notify = React.useContext(Notice);
  return (
    <>
      <Header
        title={expiry ? "Lots & péremptions" : "Gestion du stock"}
        subtitle="Chaque unité est rattachée à un lot. Toute correction est historisée."
      />
      <section className="card">
        <div className="search">
          <Search size={18} />
          <input
            aria-label="Rechercher un lot"
            placeholder="Produit ou numéro de lot…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Load query={q}>
          {(data) => {
            const rows = data.filter(
              (b: any) =>
                (b.product.name + " " + b.number)
                  .toLowerCase()
                  .includes(search.toLowerCase()) &&
                (!expiry ||
                  new Date(b.expiresAt) < new Date(Date.now() + 90 * 86400000)),
            );
            return (
              <>
                <table>
                  <thead>
                    <tr>
                      <th>Produit</th>
                      <th>Lot</th>
                      <th>Péremption</th>
                      <th>Reçu</th>
                      <th>Disponible</th>
                      <th>État</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((b: any) => (
                      <tr key={b.id}>
                        <td>
                          <b>{b.product.name}</b>
                        </td>
                        <td className="mono">{b.number}</td>
                        <td>{date(b.expiresAt)}</td>
                        <td>{b.receivedQuantity}</td>
                        <td>{b.quantity}</td>
                        <td>
                          <Badge
                            tone={
                              new Date(b.expiresAt) < new Date()
                                ? "red"
                                : new Date(b.expiresAt) <
                                    new Date(Date.now() + 90 * 86400000)
                                  ? "amber"
                                  : "green"
                            }
                          >
                            {new Date(b.expiresAt) < new Date()
                              ? "Périmé — bloqué"
                              : new Date(b.expiresAt) <
                                  new Date(Date.now() + 90 * 86400000)
                                ? "À surveiller"
                                : "Valide"}
                          </Badge>
                        </td>
                        <td>
                          <Button
                            variant="secondary"
                            onClick={() => setAdjusting(b)}
                          >
                            Inventaire
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!rows.length && <Empty />}
              </>
            );
          }}
        </Load>
      </section>
      <section className="card spaced">
        <h2>Derniers mouvements</h2>
        <Load query={movements}>
          {(rows) => (
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Produit / lot</th>
                  <th>Type</th>
                  <th>Quantité</th>
                  <th>Référence / motif</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((m: any) => (
                  <tr key={m.id}>
                    <td>{date(m.createdAt)}</td>
                    <td>
                      {m.batch.product.name}
                      <small>{m.batch.number}</small>
                    </td>
                    <td>{m.kind}</td>
                    <td>
                      {m.quantity > 0 ? "+" : ""}
                      {m.quantity}
                    </td>
                    <td>{m.reference}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Load>
      </section>
      {adjusting && (
        <Modal title="Inventaire du lot" close={() => setAdjusting(null)}>
          <form
            className="form"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              setBusy(true);
              try {
                await api("stock/adjust", "POST", {
                  batchId: adjusting.id,
                  quantity: Number(f.get("quantity")),
                  reason: f.get("reason"),
                });
                await client.invalidateQueries();
                setAdjusting(null);
                notify("Correction de stock tracée");
              } catch (e: any) {
                notify(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <p>
              {adjusting.product.name} · {adjusting.number}
            </p>
            <label>
              Quantité réellement comptée
              <input
                name="quantity"
                type="number"
                min={0}
                required
                defaultValue={adjusting.quantity}
              />
            </label>
            <label>
              Motif de correction
              <input name="reason" minLength={5} required />
            </label>
            <Button disabled={busy}>Enregistrer l’inventaire</Button>
          </form>
        </Modal>
      )}
    </>
  );
}
function Suppliers() {
  const q = useData("suppliers");
  const [edit, setEdit] = useState<any>(null);
  const notify = React.useContext(Notice);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Header
        title="Fournisseurs"
        subtitle="Vos partenaires et leurs coordonnées professionnelles."
      >
        <Button onClick={() => setEdit({})}>
          <Plus size={17} /> Nouveau fournisseur
        </Button>
      </Header>
      <section className="card">
        <Load query={q}>
          {(rows) => (
            <>
              <table>
                <thead>
                  <tr>
                    <th>Fournisseur</th>
                    <th>E-mail</th>
                    <th>Téléphone</th>
                    <th>Adresse</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((s: any) => (
                    <tr key={s.id}>
                      <td>
                        <b>{s.name}</b>
                        <small>{s.active ? "Actif" : "Inactif"}</small>
                      </td>
                      <td>{s.email}</td>
                      <td>{s.phone}</td>
                      <td>{s.address}</td>
                      <td>
                        <Button variant="secondary" onClick={() => setEdit(s)}>
                          Modifier
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!rows.length && <Empty />}
            </>
          )}
        </Load>
      </section>
      {edit && (
        <Modal
          title={edit.id ? "Modifier le fournisseur" : "Nouveau fournisseur"}
          close={() => setEdit(null)}
        >
          <form
            className="form"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              setBusy(true);
              try {
                await api(
                  "suppliers" + (edit.id ? "/" + edit.id : ""),
                  edit.id ? "PUT" : "POST",
                  {
                    name: f.get("name"),
                    email: f.get("email"),
                    phone: f.get("phone"),
                    address: f.get("address"),
                    active: f.get("active") === "on",
                  },
                );
                await client.invalidateQueries();
                setEdit(null);
                notify("Fournisseur enregistré");
              } catch (e: any) {
                notify(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {[
              ["name", "Nom"],
              ["email", "E-mail"],
              ["phone", "Téléphone"],
              ["address", "Adresse"],
            ].map(([key, label]) => (
              <label key={key}>
                {label}
                <input
                  name={key}
                  required={key === "name"}
                  defaultValue={edit[key] || ""}
                />
              </label>
            ))}
            <label className="check">
              <input
                name="active"
                type="checkbox"
                defaultChecked={edit.active !== false}
              />{" "}
              Actif
            </label>
            <Button disabled={busy}>Enregistrer</Button>
          </form>
        </Modal>
      )}
    </>
  );
}
function Orders() {
  const orders = useData("orders");
  const suppliers = useData("suppliers");
  const [search, setSearch] = useState("");
  const products = useData(
    "products?active=true&q=" + encodeURIComponent(search),
  );
  const [creating, setCreating] = useState(false);
  const [receiving, setReceiving] = useState<any>(null);
  const [lines, setLines] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const notify = React.useContext(Notice);
  return (
    <>
      <Header
        title="Commandes & réceptions"
        subtitle="De la commande fournisseur à l’entrée des lots en stock."
      >
        <Button
          onClick={() => {
            setCreating(true);
            setLines([]);
          }}
        >
          <Plus size={17} /> Créer une commande
        </Button>
      </Header>
      <section className="card">
        <Load query={orders}>
          {(rows) => (
            <>
              <table>
                <thead>
                  <tr>
                    <th>Référence</th>
                    <th>Fournisseur</th>
                    <th>Date</th>
                    <th>Articles</th>
                    <th>Statut</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((o: any) => (
                    <tr key={o.id}>
                      <td className="mono">#{o.id.slice(0, 8)}</td>
                      <td>{o.supplier.name}</td>
                      <td>{date(o.createdAt)}</td>
                      <td>
                        {o.items
                          .map((i: any) => i.product.name + " × " + i.quantity)
                          .join(", ")}
                      </td>
                      <td>
                        <Badge
                          tone={o.status === "RECEIVED" ? "green" : "blue"}
                        >
                          {o.status === "RECEIVED"
                            ? "Réceptionnée"
                            : "Commandée"}
                        </Badge>
                      </td>
                      <td>
                        {o.status === "ORDERED" && (
                          <Button
                            variant="secondary"
                            onClick={() => setReceiving(o)}
                          >
                            Réceptionner
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!rows.length && <Empty />}
            </>
          )}
        </Load>
      </section>
      {creating && (
        <Modal title="Nouvelle commande" close={() => setCreating(false)}>
          <form
            className="form"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              setBusy(true);
              try {
                await api("orders", "POST", {
                  supplierId: f.get("supplierId"),
                  items: lines.map((i) => ({
                    productId: i.id,
                    quantity: i.quantity,
                  })),
                });
                await client.invalidateQueries();
                setCreating(false);
                notify("Commande enregistrée");
              } catch (e: any) {
                notify(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              Fournisseur
              <select name="supplierId" required>
                <option value="">Sélectionner</option>
                {suppliers.data
                  ?.filter((s: any) => s.active)
                  .map((s: any) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Rechercher un article
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <div className="order-products">
              {products.data?.items.map((p: any) => (
                <Button
                  type="button"
                  variant="secondary"
                  key={p.id}
                  onClick={() =>
                    setLines(
                      lines.some((i) => i.id === p.id)
                        ? lines.map((i) =>
                            i.id === p.id
                              ? { ...i, quantity: i.quantity + 1 }
                              : i,
                          )
                        : [...lines, { ...p, quantity: 1 }],
                    )
                  }
                >
                  <Plus size={14} />
                  {p.name}
                </Button>
              ))}
            </div>
            {lines.map((i) => (
              <label key={i.id}>
                {i.name}
                <div className="inline">
                  <input
                    type="number"
                    min={1}
                    value={i.quantity}
                    onChange={(e) =>
                      setLines(
                        lines.map((l) =>
                          l.id === i.id
                            ? { ...l, quantity: Number(e.target.value) }
                            : l,
                        ),
                      )
                    }
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setLines(lines.filter((l) => l.id !== i.id))}
                  >
                    Retirer
                  </Button>
                </div>
              </label>
            ))}
            <Button disabled={busy || !lines.length}>
              Enregistrer la commande
            </Button>
          </form>
        </Modal>
      )}
      {receiving && (
        <Modal
          title="Réception des marchandises"
          close={() => setReceiving(null)}
        >
          <form
            className="form"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              setBusy(true);
              try {
                await api("orders/" + receiving.id + "/receive", "POST", {
                  batches: receiving.items.map((i: any) => ({
                    productId: i.productId,
                    quantity: i.quantity,
                    number: f.get("lot-" + i.id),
                    expiresAt: new Date(
                      String(f.get("expiry-" + i.id)) + "T00:00:00Z",
                    ).toISOString(),
                  })),
                });
                await client.invalidateQueries();
                setReceiving(null);
                notify("Lots réceptionnés et stock mis à jour");
              } catch (e: any) {
                notify(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <p className="info">
              Réception complète. Un lot par article dans cette interface ;
              plusieurs lots sont acceptés par l’API.
            </p>
            {receiving.items.map((i: any) => (
              <fieldset key={i.id}>
                <legend>
                  {i.product.name} · {i.quantity} unités
                </legend>
                <label>
                  Numéro de lot
                  <input name={"lot-" + i.id} required />
                </label>
                <label>
                  Date limite de délivrance (exclusive)
                  <input type="date" name={"expiry-" + i.id} required />
                </label>
              </fieldset>
            ))}
            <Button disabled={busy}>Valider la réception complète</Button>
          </form>
        </Modal>
      )}
    </>
  );
}
function Sales() {
  const q = useData("sales");
  const [receipt, setReceipt] = useState<any>(null);
  const [cancel, setCancel] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const notify = React.useContext(Notice);
  return (
    <>
      <Header
        title="Historique des ventes"
        subtitle="Ventes et affectations de lots conservées. Annulations par compensation."
      />
      <section className="card">
        <Load query={q}>
          {(rows) => (
            <>
              <table>
                <thead>
                  <tr>
                    <th>Référence</th>
                    <th>Date</th>
                    <th>Articles</th>
                    <th>Total</th>
                    <th>Statut</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((s: any) => (
                    <tr key={s.id}>
                      <td className="mono">#{s.id.slice(0, 8)}</td>
                      <td>{date(s.createdAt)}</td>
                      <td>
                        {s.items
                          .map((i: any) => i.name + " × " + i.quantity)
                          .join(", ")}
                      </td>
                      <td>
                        <b>{mad(s.total)}</b>
                      </td>
                      <td>
                        <Badge
                          tone={s.status === "COMPLETED" ? "green" : "red"}
                        >
                          {s.status === "COMPLETED" ? "Validée" : "Annulée"}
                        </Badge>
                      </td>
                      <td>
                        <div className="inline">
                          <Button
                            variant="secondary"
                            onClick={() => setReceipt(s)}
                          >
                            Ticket
                          </Button>
                          {s.status === "COMPLETED" && (
                            <Button
                              variant="secondary"
                              onClick={() => setCancel(s)}
                            >
                              Annuler
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!rows.length && <Empty />}
            </>
          )}
        </Load>
      </section>
      {receipt && <Receipt sale={receipt} close={() => setReceipt(null)} />}{" "}
      {cancel && (
        <Modal title="Annuler la vente" close={() => setCancel(null)}>
          <form
            className="form"
            onSubmit={async (e) => {
              e.preventDefault();
              const reason = new FormData(e.currentTarget).get("reason");
              setBusy(true);
              try {
                await api("sales/" + cancel.id + "/cancel", "POST", { reason });
                await client.invalidateQueries();
                setCancel(null);
                notify(
                  "Vente compensée. Le remboursement reste à effectuer et contrôler manuellement.",
                );
              } catch (e: any) {
                notify(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <p className="info">
              Confirmez que les articles n’ont pas quitté l’officine ou qu’ils
              sont aptes à être réintégrés. Les quantités seront remises dans
              leurs lots d’origine. Aucun remboursement bancaire n’est exécuté.
            </p>
            <label>
              Motif
              <input name="reason" minLength={5} required />
            </label>
            <Button variant="destructive" disabled={busy}>
              Confirmer l’annulation et la réintégration
            </Button>
          </form>
        </Modal>
      )}
    </>
  );
}
function Team() {
  const q = useData("users");
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const notify = React.useContext(Notice);
  return (
    <>
      <Header
        title="Équipe & permissions"
        subtitle="Administrateur, pharmacien habilité, caissier et gestionnaire de stock."
      >
        <Button onClick={() => setAdding(true)}>
          <Plus size={17} /> Ajouter un employé
        </Button>
      </Header>
      <div className="info">
        Seul le rôle PHARMACIST peut valider une délivrance sur ordonnance.
        L’administrateur gère les comptes mais ne contourne pas ce contrôle.
      </div>
      <section className="card">
        <Load query={q}>
          {(rows) => (
            <table>
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>E-mail</th>
                  <th>Rôle</th>
                  <th>État</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((u: any) => (
                  <tr key={u.id}>
                    <td>{u.name}</td>
                    <td>{u.email}</td>
                    <td>
                      <Badge tone="blue">{u.role.name}</Badge>
                    </td>
                    <td>{u.active ? "Actif" : "Désactivé"}</td>
                    <td>
                      <Button
                        variant="secondary"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await api("users/" + u.id, "PUT", {
                              active: !u.active,
                            });
                            await client.invalidateQueries();
                          } catch (e: any) {
                            notify(e.message);
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        {u.active ? "Désactiver" : "Réactiver"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Load>
      </section>
      {adding && (
        <Modal title="Ajouter un employé" close={() => setAdding(false)}>
          <form
            className="form"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = Object.fromEntries(new FormData(e.currentTarget));
              setBusy(true);
              try {
                await api("users", "POST", f);
                await client.invalidateQueries();
                setAdding(false);
                notify("Compte créé");
              } catch (e: any) {
                notify(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              Nom
              <input name="name" required />
            </label>
            <label>
              E-mail
              <input name="email" type="email" required />
            </label>
            <label>
              Mot de passe initial
              <input
                name="password"
                type="password"
                minLength={12}
                required
                autoComplete="new-password"
              />
            </label>
            <label>
              Rôle
              <select name="role">
                <option>CASHIER</option>
                <option>STOCK</option>
                <option>PHARMACIST</option>
                <option>ADMIN</option>
              </select>
            </label>
            <Button disabled={busy}>Créer le compte</Button>
          </form>
        </Modal>
      )}
    </>
  );
}
function SettingsPage() {
  const q = useData("settings");
  const audit = useData("audit");
  const notify = React.useContext(Notice);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Header
        title="Paramètres de l’officine"
        subtitle="Informations affichées sur les reçus et journal d’audit."
      />
      <Load query={q}>
        {(d) => (
          <form
            className="card form"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = Object.fromEntries(new FormData(e.currentTarget));
              setBusy(true);
              try {
                await api("settings", "PUT", f);
                await client.invalidateQueries();
                notify("Paramètres enregistrés");
              } catch (e: any) {
                notify(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {[
              ["name", "Nom"],
              ["address", "Adresse"],
              ["phone", "Téléphone"],
            ].map(([k, l]) => (
              <label key={k}>
                {l}
                <input name={k} defaultValue={d[k]} required={k === "name"} />
              </label>
            ))}
            <p className="muted">
              Devise : MAD · Fuseau : Africa/Casablanca · Tickets imprimables
              via le système.
            </p>
            <Button disabled={busy}>Enregistrer</Button>
          </form>
        )}
      </Load>
      <section className="card spaced">
        <h2>Journal d’audit</h2>
        <Load query={audit}>
          {(rows) => (
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Action</th>
                  <th>Entité</th>
                  <th>Utilisateur</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a: any) => (
                  <tr key={a.id}>
                    <td>{date(a.createdAt)}</td>
                    <td>{a.action}</td>
                    <td className="mono">{a.entityId}</td>
                    <td className="mono">{a.userId}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Load>
      </section>
    </>
  );
}
function Sync() {
  const q = useQuery({
    queryKey: ["sync/status"],
    queryFn: () => api("sync/status"),
    refetchInterval: 5000,
  });
  const [busy, setBusy] = useState(false);
  const notify = React.useContext(Notice);
  return (
    <>
      <Header
        title="Synchronisation cloud"
        subtitle="Le serveur local conserve l’autorité sur les ventes et le stock."
      >
        <Button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const r = await api("sync/run", "POST");
              notify(
                r.error
                  ? "Cloud indisponible : " + r.error
                  : r.busy
                    ? "Synchronisation déjà en cours"
                    : `${r.sent} événement(s) transmis`,
              );
              await q.refetch();
            } catch (e: any) {
              notify(e.message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <RefreshCw size={17} /> Synchroniser maintenant
        </Button>
      </Header>
      <p className="info">
        Sans Internet, la caisse fonctionne tant que le serveur et le réseau
        locaux restent disponibles. Le cloud reçoit un journal immuable ; il ne
        remplace pas votre stock local.
      </p>
      <Load query={q}>
        {(d) => (
          <>
            <div className="stats">
              <Stat
                label="À transmettre"
                value={d.pending}
                icon={<RefreshCw />}
                hint="Conservés dans l’outbox locale"
              />
              <Stat
                label="Accusés reçus"
                value={d.acknowledged}
                icon={<Check />}
                hint="Réception cloud confirmée"
              />
              <Stat
                label="Dernier succès"
                value={
                  d.checkpoint?.lastSuccessAt
                    ? date(d.checkpoint.lastSuccessAt)
                    : "—"
                }
                icon={<Activity />}
                hint="Reprise automatique toutes les 15 s"
              />
            </div>
            <section className="card">
              <h2>Journal de transmission</h2>
              <table>
                <thead>
                  <tr>
                    <th>Événement</th>
                    <th>Date</th>
                    <th>Essais</th>
                    <th>État</th>
                    <th>Dernière erreur</th>
                  </tr>
                </thead>
                <tbody>
                  {d.events.map((e: any) => (
                    <tr key={e.id}>
                      <td>
                        {e.type}
                        <small className="mono">{e.id}</small>
                      </td>
                      <td>{date(e.createdAt)}</td>
                      <td>{e.attempts}</td>
                      <td>
                        <Badge tone={e.acknowledgedAt ? "green" : "amber"}>
                          {e.acknowledgedAt ? "Reçu" : "En attente"}
                        </Badge>
                      </td>
                      <td>{e.lastError || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!d.events.length && <Empty />}
            </section>
          </>
        )}
      </Load>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);
