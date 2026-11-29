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

## Jalon choisi le 22 novembre — finalisation le 24 novembre

Ouverture/clôture des caisses, rattachement des ventes, comptage, écarts justifiés, historique, audit/outbox et tests de concurrence. Migration additive après sauvegarde ; contrôle navigateur et rapport imprimable.

## Jalon choisi le 25 novembre

Apports/retraits d’espèces justifiés, droits par session, historique paginé, audit/outbox, idempotence avec reprise réseau, montants intégrés à la clôture, tests de concurrence et restauration des sauvegardes.

## Jalon du 28 novembre

Réceptions partielles, suivi des reliquats, historique des livraisons, protection contre les doubles réceptions et traitement concurrent. Sauvegarde avant migrations et vérifications métier/navigateur.

## Finalisation du 29 novembre

Retours/quarantaine, règlements des remboursements, traduction de l’interface et préparation du déploiement. Tests réels locaux ; distinguer la préparation technique du lancement en production et des validations externes.
