# PharmaOS Maroc

MVP local ERP / POS pour une officine fictive. React, NestJS, PostgreSQL, Prisma et client Electron Windows. **Version de développement : aucune validation réglementaire ni autorisation d’usage réel.**

## Démarrer sur cette machine

Les dépendances, la configuration privée, les migrations et le seed ont été préparés dans ce dossier. Double-cliquer sur `DEMARRER.cmd`, puis ouvrir http://127.0.0.1:4310. Ne pas lancer deux instances simultanément.

Compte administrateur : `admin@demo.pharmaos.test`. Identifiant officine : `00000000-0000-4000-8000-000000000001`. Le mot de passe aléatoire est la valeur `SEED_PASSWORD` du fichier local `.env` (non versionné). Les comptes `pharmacien@demo.pharmaos.test`, `caisse@demo.pharmaos.test` et `stock@demo.pharmaos.test` utilisent ce même mot de passe **uniquement dans ce seed fictif**.

**Windows :** le client Electron a été construit, mais son lancement sur ce poste est refusé par Device Guard (code 4551). L’interface web locale a été testée avec succès. Ne pas désactiver cette politique ; faire valider la distribution par l’IT.

Pour une installation neuve, suivre [INSTALLATION](docs/INSTALLATION.md). Pour le parcours de vente, consulter [USER_GUIDE](docs/USER_GUIDE.md).

## Fonctions implémentées

- Sessions révocables, mots de passe bcrypt, permissions backend et audit des mutations.
- Catalogue avec recherche nom/code-barres, filtre, pagination, édition, désactivation et historique des prix.
- Sessions de caisse : ouverture, fond initial, apports/retraits justifiés, historique des mouvements, comptage, écarts, clôture et rapport imprimable ([guide](docs/CASH_SESSIONS.md)).
- POS : scanner clavier, panier, espèces, carte enregistrée après confirmation du TPE externe, reçu imprimable.
- Vente transactionnelle : lots FEFO, péremption, contrôle d’ordonnance, paiement, mouvements, audit, outbox.
- Idempotence des ventes ; verrou PostgreSQL par officine contre la survente concurrente.
- Inventaire tracé, fournisseurs, commandes multiarticles et réceptions partielles atomiques avec suivi des reliquats.
- Annulation compensatrice : historique préservé, stock réintégré, règlement du remboursement tracé en espèces ou confirmé sur terminal externe.
- Tableau de bord et rapport par période calculés depuis les ventes enregistrées.
- Outbox locale et journal cloud authentifié/idempotent, accusés et reprise après indisponibilité.
- Client Electron isolé ; interface servie par l’API locale.

L’API cloud est démontrée **sur une seconde base locale**. Aucun serveur externe n’a été déployé. L’interface français/arabe et le sens RTL sont disponibles ; les données métier saisies conservent leur langue.

## Commandes

```powershell
pnpm install --frozen-lockfile
pnpm db:generate
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm start
# Dans un autre terminal, services déjà démarrés :
pnpm test:e2e
pnpm desktop
pnpm backup
```

`pnpm test` utilise exclusivement la base `pharmaos_test`, avec deux API sur les ports 4410 et 4411. Les tests navigateur utilisent le seed de démonstration et ajoutent des données fictives dans `pharmaos_local`.

## Documentation

- [Architecture](docs/ARCHITECTURE.md), [base de données](docs/DATABASE.md), [API](docs/API.md)
- [Installation et exploitation locale](docs/INSTALLATION.md), [guide utilisateur](docs/USER_GUIDE.md)
- [Tests exécutés](docs/TESTING.md), [sécurité](docs/SECURITY.md)
- [Avancement](docs/PROGRESS.md), [limites connues](docs/KNOWN_LIMITATIONS.md)
- [Cahier des charges original](docs/CAHIER_DES_CHARGES.md), [plan](docs/IMPLEMENTATION_PLAN.md)

Captures réelles : `output/playwright/`. Sources dans `apps/` et `packages/`. Les secrets, les données PostgreSQL, les dépendances et les builds sont exclus de Git.

Réceptions partielles et suivi des reliquats : [guide](docs/PARTIAL_RECEIPTS.md).

Retours/quarantaine et remboursements : [guide](docs/RETURNS_REFUNDS.md). Interface [français/arabe](docs/INTERNATIONALIZATION.md). [Préparation du déploiement](docs/DEPLOYMENT.md), sauvegardes chiffrées et installation vide. Ces ajouts ne constituent pas une homologation métier ou une mise en production.
