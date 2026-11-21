# Plan d'implémentation

Début : 21 novembre 2026. Les sept jours décrivent des jalons, pas une exécution autonome entre sessions.

1. Monorepo, PostgreSQL local et cloud, Prisma, migrations, démarrage reproductible.
2. Sessions révocables, rôles, catalogue et recherche par code-barres.
3. POS : montants exacts, FEFO, transactions sérialisables, idempotence, reçu.
4. Stock traçable, fournisseurs, commandes et réceptions atomiques.
5. Outbox, transport authentifié, inbox cloud idempotente, reprise.
6. Interface intégrée, indicateurs issus de la base, tests d'intégration et navigateur.
7. Electron, documentation, rapport de validation et limites.

Priorité : intégrité et contrôles backend avant confort d'interface. Aucune donnée réelle. Pas de déploiement de production. Vérifier réellement chaque résultat annoncé.
