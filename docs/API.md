# API REST

Base locale : `http://127.0.0.1:4310/api/v1`. Documentation OpenAPI générée : `/api/docs`. Les routes y sont présentes ; les schémas de corps détaillés restent dans les contrats Zod et les exemples ci-dessous.

Toutes les routes métier requièrent le cookie HttpOnly `pharmaos_session`. Les mutations requièrent `X-PharmaOS-Request: 1`. Les corps sont JSON. La pharmacie vient de la session, jamais du corps métier.

| Route | Usage / droit |
|---|---|
| POST auth/login | pharmacyId, email, password ; crée une session 8 h |
| GET auth/me ; POST auth/logout | Profil / révocation |
| GET products?q=&page=&active=&prescription= | 20 produits par page |
| GET products/barcode/:code | Recherche exacte |
| POST products ; PUT products/:id | Catalogue / `catalog` |
| GET categories | Liste des catégories seed |
| GET stock ; GET stock/movements | Lots et 200 derniers mouvements |
| POST stock/adjust | Inventaire / `stock` |
| POST sales | Vente / `sell` + pharmacien pour ordonnance |
| GET sales | 200 dernières ventes / `sell` |
| POST sales/:id/cancel | Compensation / `cancel` |
| GET / POST suppliers ; PUT suppliers/:id | Lecture / gestion `stock` |
| GET / POST orders ; POST orders/:id/receive | Achats / `stock` |
| GET dashboard?from=YYYY-MM-DD&to=YYYY-MM-DD | Rapport / `reports`, jours Africa/Casablanca |
| GET / POST users ; PUT users/:id | Gestion / `users` |
| GET / PUT settings | Lecture / modification `users` |
| GET audit | 100 dernières actions / `users` |
| GET sync/status ; POST sync/run | Statut / déclenchement `stock` |

Vente :

```json
{"idempotencyKey":"UUID","cashSessionId":"UUID_SESSION_OUVERTE","items":[{"productId":"UUID","quantity":2}],"method":"CASH","received":"100.00"}
```

Carte : `method: CARD`, `externalConfirmed: true`, montant reçu égal au total. Ordonnance : `prescriptionReference` interne sans identité patient, utilisateur `PHARMACIST` connecté. Les prix reçus du client ne sont jamais utilisés : ils sont relus en base.

Inventaire : `{"batchId":"UUID","quantity":12,"reason":"Comptage physique"}`.

Commande : `{"supplierId":"UUID","items":[{"productId":"UUID","quantity":10}]}`.

Réception : `{"idempotencyKey":"UUID","batches":[{"productId":"UUID","number":"LOT-FICTIF","quantity":10,"expiresAt":"2028-01-01T00:00:00.000Z"}]}`. Chaque livraison peut porter sur une partie des articles et quantités. La somme par produit ne doit pas dépasser le reliquat ; plusieurs lots sont acceptés. Une clé identique avec le même contenu et auteur renvoie la réception existante, même après livraison complète. GET orders inclut receipts.batches et les quantités livrées initiales (receivedQuantity). Voir PARTIAL_RECEIPTS.md.

## Cloud

Base démo : `http://127.0.0.1:4311/api/v1/sync`. En-têtes : `Authorization: Bearer <SYNC_TOKEN>`, `X-Pharmacy-ID: <PHARMACY_ID>`. Ces secrets ne doivent pas parvenir au frontend.

- `POST events` : `{events:[{id,pharmacyId,type,payload}]}` ; réponse `{acknowledged:[UUID...]}`.
- `GET changes?after=0` : événements et curseur opaque décimal `cursor`.
- `GET status` : nombre d’événements reçus pour la pharmacie configurée.

Types : SALE_COMPLETED, SALE_CANCELLED, STOCK_RECEIVED, STOCK_ADJUSTED. Le contenu est un instantané métier, sans données patients. Un UUID dont le contenu change renvoie 409 et n’est pas écrasé.

Erreurs locales : 400 validation, 401 session absente, 403 droit/CSRF/contrôle de délivrance, 404 objet hors périmètre ou absent, 409 stock/clé/référence en conflit, 429 tentatives de connexion, 500 erreur interne sans détails sensibles. Une réponse incertaine doit être répétée avec la même clé de vente.

## Sessions de caisse

- GET cash/registers : caisses de la pharmacie et session active ; droit sell.
- POST cash/registers : {name}, droit users.
- POST cash/sessions : {registerId, openingKey: UUID, openingAmount: chaîne MAD}, droit sell.
- GET cash/sessions?page=1 : historique, 20 entrées par page ; droit sell.
- GET cash/sessions/:id : détail et calcul courant, ou instantané figé si clôturée.
- POST cash/sessions/:id/close : {countedAmount: chaîne MAD, reason: chaîne} ; auteur de l’ouverture ou administrateur ; motif de cinq caractères minimum en cas d’écart.

Une nouvelle vente exige cashSessionId. Une répétition de vente historique déjà validée reste reconnue sans ce champ. Les clôtures n’exécutent aucun remboursement. Types cloud ajoutés : CASH_SESSION_OPENED, CASH_SESSION_CLOSED.

## Mouvements d’espèces

- `POST cash/sessions/:id/movements` : `{idempotencyKey: UUID, kind: "IN" | "OUT", amount: "50.00", reason: "Apport de monnaie"}`. Droit `sell`, auteur de l’ouverture ou administrateur. Montant strictement positif, au plus huit chiffres entiers et deux décimales ; motif nettoyé de 5 à 500 caractères.
- `GET cash/sessions/:id/movements?page=1` : `{items, total, page}`, 20 mouvements par page, plus récents en premier ; droit `sell` et isolation par pharmacie.

Une répétition avec la même clé et le même contenu normalisé renvoie le mouvement initial, y compris après clôture. Un autre contenu, une session fermée pour une nouvelle demande ou un retrait dépassant le solde attendu renvoie 409. Aucun endpoint d’édition/suppression. Les détails courants et clôturés incluent `cashIn` et `cashOut`. L’événement cloud `CASH_MOVEMENT_RECORDED` contient le mouvement et suit le protocole d’idempotence habituel.

## Retours et remboursements

- GET sales/:id/returns : vente, allocations, retours, règlements et refundDue restant ; droit cancel.
- POST sales/:id/returns : {idempotencyKey, reason, lines:[{allocationId,quantity}]} ; droit cancel, lot de la vente et quantité restante contrôlés.
- GET quarantine?page=1 : lignes en quarantaine, 20 par page, droit stock.
- POST quarantine/:id/resolve : {status: RESTOCKED ou DISPOSED, reason} ; rôle PHARMACIST et droit stock.
- POST sales/:id/refunds : {idempotencyKey, amount, method, reason, cashSessionId? , externalReference?, externalConfirmed?}. Droit cancel ; CASH exige une caisse ouverte autorisée et assez d’espèces ; CARD exige confirmation et référence externe, sans session espèces.
- GET /api/health : état minimal de la connexion PostgreSQL, sans authentification.

Les retours et règlements sont idempotents, isolés par pharmacie et transactionnels avec audit/outbox. Pas d’appel bancaire. Types cloud ajoutés : SALE_RETURNED, RETURN_RESOLVED, REFUND_SETTLED. Dashboard ajoute grossTotal et returnedTotal ; total, graphique et quantités nettes déduisent les retours des ventes sélectionnées.
