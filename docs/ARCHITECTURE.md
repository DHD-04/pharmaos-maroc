# Architecture

```
Electron / navigateur
    → HTTP boucle locale (HTTPS requis pour un poste distant)
    → NestJS local :4310
    → PostgreSQL local / pharmaos_local
        → transaction métier + outbox
        → worker toutes les 15 secondes
        → NestJS cloud de démonstration :4311
        → PostgreSQL / pharmaos_cloud / InboxEvent
```

## Autorité et cohérence

Le serveur local est l’unique autorité des ventes et du stock. Aucun stockage de ventes en localStorage, aucune écriture directe des clients dans PostgreSQL. Une coupure Internet n’affecte pas les transactions locales. Une panne du serveur local ou du LAN bloque la caisse et doit être traitée par l’exploitation.

Chaque mutation métier de stock commence par `SELECT ... FOR UPDATE` sur la pharmacie dans une transaction Prisma. Toutes les caisses de la même pharmacie sont donc sérialisées. Les pharmacies distinctes restent indépendantes. Ce choix privilégie une preuve simple de cohérence ; il limite le débit d’une officine et devra être mesuré sous charge avant généralisation.

La finalisation vérifie les droits, les restrictions et le stock, recalcule les montants côté serveur, affecte les lots FEFO, enregistre la vente et le paiement, déduit les quantités, puis écrit mouvements, audit et outbox avant le commit. Une exception annule l’ensemble. Une contrainte SQL interdit les stocks négatifs.

Les clés de vente sont uniques par pharmacie. Le hash du corps validé empêche de réutiliser une même clé avec une autre demande. Le frontend garde la demande en sessionStorage en cas de réponse incertaine ; il verrouille le panier jusqu’à la répétition idempotente. L’historique permet aussi de vérifier une vente après fermeture du navigateur.

## Synchronisation

Le worker transmet des lots de 100 événements. Le secret serveur est lié à une pharmacie configurée. Le cloud contrôle l’identifiant pharmacie et le hash du contenu. Un UUID répété identique est accepté sans duplication ; un contenu différent renvoie 409. Le local n’acquitte qu’après avoir reçu tous les UUID attendus. Une réponse perdue entraîne une répétition sûre.

Le cloud fournit un journal immuable, pas une seconde autorité d’inventaire. Les changements se lisent par curseur monotone `sequence`. Aucun écrasement local ni fusion silencieuse n’est implémenté. Pas encore de projection commerciale cloud ni de synchronisation descendante du catalogue. Les conflits restent en attente avec leur erreur visible ; pas de saut automatique des événements conflictuels.

## Frontières des modules

- `apps/admin-web` : interface React, routes, requêtes, formulaires, graphiques.
- `apps/local-api/src/service.ts` : transactions métier ; `auth.ts` : sessions et droits ; `sync.ts` : transport.
- `apps/cloud-api` : réception et lecture du journal cloud.
- `packages/database` : schéma, migrations et seed.
- `packages/business-rules` : calcul monétaire et FEFO purs.
- `packages/validation` : validation Zod ; `sync-contracts` : contrat de transport.
- `packages/ui` : bouton local suivant le modèle shadcn/ui (Radix, CVA, classes).

Le monolithe modulaire est intentionnel. L’interface et les contrôleurs restent concentrés dans peu de fichiers ; leur découpage par domaine est une amélioration de maintenabilité à prévoir.

## Références techniques

- [Prisma : transactions et niveaux d’isolation](https://www.prisma.io/docs/orm/v6/prisma-client/queries/transactions)
- [Electron : isolation de contexte](https://www.electronjs.org/docs/latest/tutorial/context-isolation)
- [Electron : recommandations de sécurité](https://www.electronjs.org/docs/latest/tutorial/security)

Versions exactes reproductibles : `pnpm-lock.yaml`. Prisma 6.19 est conservé explicitement ; pas de migration automatique vers une version majeure.
