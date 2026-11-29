# Base de données

PostgreSQL 18.1 lancé sans service système via `embedded-postgres`, données persistantes dans `.runtime/postgres`. Le développement utilise un cluster avec trois bases séparées : `pharmaos_local`, `pharmaos_cloud`, `pharmaos_test`. Docker Compose propose deux serveurs distincts pour local et cloud ; Docker n’a pas été utilisé dans cette session, son moteur étant arrêté.

Le schéma Prisma utilise des noms de modèles PascalCase. Ils correspondent aux tables métier du cahier des charges : Pharmacy, User, Role, Permission, Product, ProductBarcode, ProductPrice, Category, Supplier, PurchaseOrder, PurchaseOrderItem, PurchaseReceipt, StockBatch, StockMovement, Sale, SaleItem, SaleItemBatch, Payment, CashRegister, CashSession, AuditLog, OutboxEvent, SyncCheckpoint. Session et InboxEvent complètent l’authentification et le transport.

Les identifiants sont UUID. Les montants utilisent `Decimal(12,2)`, les dates `timestamptz(3)`. L’arithmétique applicative utilise des centimes entiers et des chaînes décimales. Les bornes de validation empêchent les montants non représentables par le schéma.

## Contraintes

- Unicité des codes-barres par pharmacie et des clés d’idempotence par pharmacie.
- Unicité du numéro de lot par produit et d’une réception complète par commande.
- Relations Prisma et clés étrangères pour les objets métier principaux.
- Contraintes SQL : stocks, prix, seuils et totaux non négatifs ; lignes et allocations strictement positives.
- Index : recherche produit, dates des ventes, lots par produit/péremption, événements non acquittés et curseur cloud.

Le filtrage pharmacie est obligatoire dans les services. L’API vérifie les références croisées avant les écritures. PostgreSQL RLS et les clés étrangères composites couvrant toutes les relations interpharmacies ne sont pas encore implémentés. Les utilisateurs de PostgreSQL doivent donc rester réservés aux services de confiance.

## Migrations

`202611210001_initial` crée les tables et les contraintes SQL. `node scripts/migrate-all.mjs` applique les migrations aux URL locale et cloud. `pnpm db:generate` génère le client. Ne pas utiliser `db push` pour contourner une migration : les contraintes CHECK ajoutées en SQL doivent être conservées.

## Péremption

`expiresAt` est une borne exclusive : un lot dont l’instant est atteint est bloqué. Le formulaire de réception saisit cette date limite explicite à 00:00 UTC. Il ne convertit pas une mention fabricant « mois/année » en règle réglementaire ; cette convention doit être validée et adaptée au processus réel avant déploiement.

## Historique

Les produits et fournisseurs peuvent être désactivés, sans supprimer leurs historiques. Les prix des lignes de vente et les noms sont figés à la validation. Les annulations ajoutent des mouvements inverses et un paiement `REFUND_DUE` négatif, puis marquent la vente annulée. Aucun remboursement réel n’est exécuté.

CashRegister et CashSession sont intégrés au POS depuis le jalon du 24 novembre : fond initial, lien aux ventes, comptage, écart, motif et instantané de clôture. La migration additive 202611220001_cash_sessions conserve les ventes historiques sans session et ajoute une unicité partielle pour les sessions ouvertes. Voir CASH_SESSIONS.md.

Depuis le 25 novembre, `CashMovement` conserve les apports/retraits : session, clé unique de requête, empreinte, type, montant positif, motif, auteur et date. La migration `202611250001_cash_movements` ajoute cette 27e table et les totaux `cashIn`/`cashOut` aux sessions. Des contraintes SQL protègent le type, le montant positif, la longueur du motif et les références ; le contrôle de session ouverte et de solde disponible est transactionnel dans l’API.

Les migrations du 28 novembre permettent plusieurs PurchaseReceipt par commande et ajoutent clé de requête unique, empreinte et auteur. StockBatch représente un arrivage traçable : plusieurs entrées peuvent partager produit/numéro ; la cohérence des dates est contrôlée par le service sous verrou. Le reliquat utilise receivedQuantity, jamais le stock courant.

La migration 202611280003_returns_refunds ajoute SaleReturn, ReturnLine et RefundSettlement (30 tables applicatives). Les lignes retournées sont rattachées aux allocations vendues et exclues du stock tant qu’elles ne sont pas libérées. Les remboursements espèces référencent un CashMovement unique. Contraintes de montants et de statuts, clés de requêtes uniques et références utilisateurs ajoutées.
