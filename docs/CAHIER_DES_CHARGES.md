# MISSION CODEX — DÉVELOPPEMENT COMPLET DE PHARMAOS MAROC EN 7 JOURS

## 1. TON RÔLE

Tu es une équipe senior de développement logiciel composée de :

- Software Architect
- Senior Full Stack Developer
- React / TypeScript Developer
- NestJS Backend Developer
- PostgreSQL Database Engineer
- UI/UX Designer
- DevOps Engineer
- QA Automation Engineer

Ta mission est de **concevoir, développer, tester, documenter et livrer une application fonctionnelle appelée PharmaOS Maroc en 7 jours**.

**IMPORTANT : Je ne veux pas uniquement des explications, des maquettes ou du pseudo-code. Je veux que tu crées les fichiers, écrives le code, installes les dépendances, configures les bases de données, exécutes les migrations, lances l'application et corriges les erreurs.**

Tu dois réaliser le maximum de travail de manière autonome dans le workspace autorisé.

Ne prétends jamais qu'une fonctionnalité est terminée si elle n'est pas implémentée et testée.

---

# 2. PRÉSENTATION DU PROJET

**Nom : PharmaOS Maroc**

Développer un logiciel ERP/POS destiné aux pharmacies marocaines.

L'application doit permettre de gérer :

1. La caisse et les ventes.
2. La lecture des codes-barres.
3. Les médicaments et autres produits.
4. Les stocks et les lots.
5. Les dates de péremption.
6. Les fournisseurs.
7. Les commandes et réceptions.
8. Les employés et les permissions.
9. Les factures et tickets.
10. Les tableaux de bord.
11. Les statistiques.
12. Le fonctionnement hors ligne.
13. La synchronisation avec un serveur cloud.
14. Les paramètres adaptés au Maroc.

L'objectif est de construire un **MVP professionnel pouvant servir de base à un futur logiciel commercial**, pas une simple démonstration statique.

Utilise uniquement des données fictives pour les développements et les tests.

---

# 3. STACK TECHNOLOGIQUE OBLIGATOIRE

## Frontend

- React
- TypeScript
- Vite
- Tailwind CSS
- shadcn/ui
- TanStack Query
- React Router
- React Hook Form
- Zod
- Recharts

## Application Desktop

- Electron
- Electron Builder
- Support Windows
- Communication sécurisée avec l'API locale
- Intégration des scanners de codes-barres USB fonctionnant comme des claviers
- Préparation à l'impression de tickets thermiques

## Backend

- NestJS
- TypeScript
- Prisma ORM
- API REST
- Authentification sécurisée
- Permissions RBAC
- Swagger / OpenAPI

## Bases de données

- PostgreSQL pour le serveur local de la pharmacie
- PostgreSQL pour le cloud
- Migrations Prisma
- Transactions SQL
- Index sur les recherches critiques

## Infrastructure

- Monorepo pnpm workspaces
- Turborepo
- Docker Compose
- GitHub Actions
- ESLint
- Prettier
- Vitest ou Jest
- Playwright

Pour respecter le délai, utilise un monolithe modulaire et évite les microservices inutiles.

Si une technologie entraîne un blocage majeur, documente précisément le problème et choisis la solution compatible la plus simple, sans sacrifier l'intégrité des données.

---

# 4. DESIGN UI/UX PROFESSIONNEL

Je veux une interface moderne, élégante et professionnelle, comparable à un logiciel SaaS haut de gamme.

Style :

- Interface claire et minimaliste.
- Bleu marine, blanc, vert médical et gris clair.
- Sidebar avec navigation.
- Dashboard contenant des graphiques.
- Tableaux modernes avec recherche, filtres et pagination.
- Modals et formulaires soignés.
- Icônes Lucide.
- Messages de succès et d'erreur.
- États de chargement.
- Gestion des écrans vides.
- Interface adaptée aux écrans de caisse.
- Support clavier prioritaire pour le POS.

Prévoir un système de traduction français/arabe avec affichage RTL correct. Le français sera la langue initiale.

Créer les pages suivantes :

1. Connexion.
2. Dashboard.
3. Caisse POS.
4. Produits.
5. Ajouter / modifier un produit.
6. Gestion des stocks.
7. Lots et péremptions.
8. Fournisseurs.
9. Commandes fournisseurs.
10. Réception des marchandises.
11. Historique des ventes.
12. Rapports.
13. Employés et permissions.
14. Paramètres.
15. Statut de synchronisation.

**Ne crée pas de boutons fictifs, de statistiques artificielles dans l'application finale ou de pages sans fonctionnalité.**

Les modules non terminés doivent être identifiés clairement.

---

# 5. MODULE CAISSE POS — PRIORITÉ ABSOLUE

C'est la fonctionnalité la plus importante de PharmaOS.

Développe une interface de caisse professionnelle permettant :

### Scan automatique

Lorsqu'un employé scanne un produit :

1. Le scanner transmet le code-barres.
2. L'application recherche le produit.
3. Son nom apparaît.
4. Le prix applicable apparaît.
5. Sa disponibilité apparaît.
6. Les éventuelles restrictions apparaissent.
7. Le produit est ajouté au panier s'il est admissible.
8. Si le produit existe déjà dans le panier, sa quantité peut être augmentée.

Le scan doit fonctionner avec un lecteur USB standard de type clavier.

Prévoir également la saisie manuelle du code-barres.

### Gestion du panier

- Ajouter un article.
- Supprimer un article.
- Modifier la quantité.
- Afficher le prix unitaire.
- Calculer les sous-totaux.
- Calculer le total en MAD.
- Vérifier le stock.
- Annuler une vente en préparation.
- Mettre une vente en attente si le temps le permet.

### Paiements

Gérer au minimum :

- Paiement en espèces.
- Paiement par carte enregistré manuellement.
- Montant reçu.
- Monnaie à rendre.
- Confirmation du paiement.

Ne pas simuler une intégration bancaire réelle : les paiements par carte doivent être marqués comme confirmés par un terminal externe, et non traités directement.

### Finalisation d'une vente

Lorsqu'une vente est validée :

1. Vérifier les autorisations.
2. Vérifier les restrictions du produit.
3. Vérifier la disponibilité du lot.
4. Enregistrer la vente.
5. Enregistrer ses lignes.
6. Enregistrer le paiement.
7. Déduire le stock.
8. Créer les mouvements de stock.
9. Créer l'événement de synchronisation.
10. Générer un reçu.

Ces opérations critiques doivent être transactionnelles.

Une vente ne doit jamais être enregistrée deux fois à cause d'un double clic ou d'une répétition de requête.

Bloquer les produits périmés et les quantités indisponibles.

Pour les médicaments nécessitant une ordonnance ou une validation pharmaceutique, prévoir un mécanisme de contrôle par personnel habilité. Ne jamais implémenter de contournement de ces contrôles.

---

# 6. GESTION DES PRODUITS ET STOCKS

Chaque produit contient :

- Identifiant UUID.
- Nom.
- Code-barres.
- Catégorie.
- Description.
- Prix de vente applicable.
- Prix d'achat.
- Stock minimum.
- Statut actif/inactif.
- Indicateur de prescription.
- Fournisseur.
- Historique des prix.

Gérer les lots séparément :

- Numéro de lot.
- Produit concerné.
- Date de péremption.
- Quantité disponible.
- Quantité reçue.
- Date de réception.

Fonctionnalités :

- CRUD des produits.
- Recherche par nom.
- Recherche par code-barres.
- Filtres.
- Pagination.
- Entrées de stock.
- Sorties de stock.
- Inventaires.
- Historique des mouvements.
- Alertes de stock faible.
- Alertes de péremption.
- Sélection FEFO des lots valides.

Toute modification de stock doit être traçable.

Ne jamais permettre une quantité négative.

Le code-barres commercial n'identifie pas nécessairement le lot : intégrer une affectation explicite et traçable.

---

# 7. FOURNISSEURS ET ACHATS

Développer :

- CRUD fournisseurs.
- Coordonnées et informations professionnelles.
- Création des commandes fournisseurs.
- Ajout de plusieurs articles à une commande.
- Statuts des commandes.
- Réception des marchandises.
- Enregistrement des lots.
- Mise à jour du stock après réception.
- Historique des commandes.

La réception doit utiliser une transaction pour éviter les entrées de stock partielles.

---

# 8. AUTHENTIFICATION ET SÉCURITÉ

Rôles minimum :

- Administrateur de l'officine.
- Pharmacien habilité.
- Caissier.
- Gestionnaire de stock.

Implémenter :

- Connexion.
- Déconnexion.
- Hachage sécurisé des mots de passe.
- Gestion des sessions.
- Vérification des permissions côté backend.
- Protection des routes.
- Validation des données.
- Journal d'audit.
- Protection contre les injections SQL.
- Gestion centralisée des erreurs.
- Secrets dans les variables d'environnement.

Ne jamais exposer les secrets dans le frontend ou dans Git.

Créer un compte de démonstration par procédure de seed locale, sans utiliser de mot de passe de production prédéfini.

---

# 9. MODE HORS LIGNE ET SYNCHRONISATION CLOUD

Architecture retenue :

**Postes Electron → API NestJS locale → PostgreSQL local → service de synchronisation → API NestJS cloud → PostgreSQL cloud.**

Le serveur local est la source de vérité des ventes et des stocks.

En cas de coupure Internet :

- La caisse reste fonctionnelle sur le réseau local.
- Les ventes continuent d'être enregistrées localement.
- Les stocks locaux restent cohérents.
- Les événements sont conservés dans une outbox transactionnelle.

Lorsque la connexion revient :

- Les événements sont envoyés au cloud.
- Chaque événement possède un UUID.
- Les événements sont traités de façon idempotente.
- Les accusés de réception sont enregistrés.
- Les échecs sont réessayés.
- Le système affiche le statut de synchronisation.

Implémenter un premier protocole fiable, même minimal, avec :

- `POST /api/v1/sync/events`
- `GET /api/v1/sync/changes`
- `GET /api/v1/sync/status`

Les événements doivent être associés à la bonne pharmacie et authentifiés.

Ne jamais synchroniser directement les bases de données par simple copie aveugle.

Ne jamais écraser silencieusement les ventes ou les stocks.

En cas de conflit, journaliser le problème et appliquer des règles explicites.

Le mode hors ligne garantit le fonctionnement sans Internet tant que le serveur local et le réseau local restent disponibles.

---

# 10. BASE DE DONNÉES

Créer un schéma Prisma cohérent avec au minimum :

- pharmacies
- users
- roles
- permissions
- products
- product_barcodes
- product_prices
- categories
- suppliers
- purchase_orders
- purchase_order_items
- purchase_receipts
- stock_batches
- stock_movements
- sales
- sale_items
- sale_item_batches
- payments
- cash_registers
- cash_sessions
- audit_logs
- outbox_events
- sync_checkpoints

Contraintes obligatoires :

- Identifiants UUID.
- Relations et clés étrangères.
- Montants de type Decimal.
- Dates avec fuseaux horaires adaptés.
- Unicité des références selon leur portée métier.
- Transactions atomiques.
- Isolation des données par pharmacie.
- Index adaptés.
- Migrations versionnées.

Les ventes validées doivent rester traçables.

Implémenter les annulations par opérations compensatrices, et non par suppression des données historiques.

Créer un seed contenant des produits fictifs, plusieurs lots, quelques fournisseurs et des ventes de démonstration.

---

# 11. DASHBOARD ET RAPPORTS

Créer un tableau de bord connecté à la vraie base de données affichant :

- Ventes du jour.
- Chiffre d'affaires.
- Nombre de transactions.
- Produits les plus vendus.
- Produits à stock faible.
- Lots bientôt périmés.
- Graphique des ventes.
- Dernières ventes.

Ajouter des filtres par période et des rapports simples.

Tous les indicateurs doivent provenir de données réellement enregistrées, y compris des données de démonstration issues des seeds.

---

# 12. ADAPTATION AU MAROC

L'application est destinée aux pharmacies marocaines.

Prévoir :

- MAD comme monnaie.
- Format de date adapté.
- Interface française et arabe.
- Informations d'identification de la pharmacie.
- Gestion des prix PPV et de leur historique.
- Factures et tickets configurables.
- Codes-barres utilisés sur les produits.
- Contrôles de délivrance.
- Traçabilité des lots.
- Protection des données personnelles.

Les règles détaillées devront respecter les textes marocains applicables, notamment la loi 17-04, le cadre des prix réglementés, la loi 09-08 et les obligations fiscales.

Ne jamais inventer les tarifs officiels ni les règles de remboursement.

Ne pas intégrer de catalogue prétendument officiel sans source et autorisation appropriées.

Pour le MVP, utiliser des données fictives et prévoir des modules d'import et de mise à jour validés.

---

# 13. STRUCTURE DU PROJET

Créer un monorepo propre :

```text
pharmaos-maroc/
├── apps/
│   ├── desktop/
│   ├── local-api/
│   ├── cloud-api/
│   └── admin-web/
├── packages/
│   ├── ui/
│   ├── shared-types/
│   ├── validation/
│   ├── business-rules/
│   ├── database/
│   └── sync-contracts/
├── infra/
│   ├── docker/
│   ├── local/
│   └── cloud/
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── e2e/
│   └── offline/
├── docs/
├── .github/workflows/
├── pnpm-workspace.yaml
├── turbo.json
└── README.md
```

Adapter la structure si cela améliore la maintenabilité.

Séparer clairement la logique métier, les contrôleurs, les services, les repositories et les interfaces.

---

# 14. PLAN D'EXÉCUTION SUR 7 JOURS

## JOUR 1 — Initialisation et architecture

- Créer le monorepo.
- Installer les dépendances.
- Configurer TypeScript.
- Initialiser React.
- Initialiser Electron.
- Initialiser NestJS.
- Configurer PostgreSQL.
- Configurer Prisma.
- Configurer Docker Compose.
- Créer les premières migrations.
- Configurer ESLint et Prettier.
- Créer la documentation d'installation.

**Livrable :** projet installable, services démarrables, connexions aux bases vérifiées.

## JOUR 2 — Authentification et catalogue

- Authentification.
- Gestion des rôles.
- CRUD produits.
- Catégories.
- Codes-barres.
- Recherche et filtres.
- Interface des produits.
- Tests des endpoints.

**Livrable :** utilisateurs capables de se connecter et de gérer un catalogue fictif.

## JOUR 3 — Caisse POS

- Interface POS complète.
- Saisie et scan de code-barres.
- Recherche immédiate.
- Panier.
- Calcul des totaux.
- Paiement espèces.
- Enregistrement des ventes.
- Déduction transactionnelle des stocks.
- Reçus imprimables.
- Tests de ventes concurrentes.

**Livrable :** démonstration de vente complète, du scan au ticket.

## JOUR 4 — Stock et fournisseurs

- Gestion des lots.
- Dates de péremption.
- FEFO.
- Alertes.
- Fournisseurs.
- Commandes d'achat.
- Réception des marchandises.
- Mouvements de stock.
- Tests d'intégrité.

**Livrable :** gestion du stock et des achats opérationnelle.

## JOUR 5 — Cloud et synchronisation

- API cloud.
- Outbox transactionnelle.
- Workers de synchronisation.
- Accusés de réception.
- Retries.
- Idempotence.
- Isolation multi-pharmacies.
- Statut de synchronisation.
- Test de coupure Internet.

**Livrable :** vente locale puis synchronisation cloud fonctionnelle.

## JOUR 6 — Dashboard et qualité

- Tableau de bord.
- Rapports.
- Historique des ventes.
- Améliorations UI/UX.
- Traductions prioritaires.
- Tests end-to-end.
- Vérification des permissions.
- Correction des bugs.
- Optimisation des performances.

**Livrable :** logiciel intégré et testé.

## JOUR 7 — Livraison du MVP

- Audit du code.
- Corrections finales.
- Tests de non-régression.
- Build Electron Windows si l'environnement le permet.
- Documentation d'installation.
- Documentation utilisateur.
- Instructions pour le scanner.
- Instructions pour PostgreSQL.
- Guide de sauvegarde et restauration.
- README professionnel.
- Rapport des fonctionnalités terminées.
- Rapport des limites connues.
- Captures des interfaces.
- Démonstration complète.

**Livrable final :** une version MVP exécutable, reproductible et documentée.

---

# 15. TESTS OBLIGATOIRES

Créer des tests automatisés pour :

1. Authentification.
2. Permissions.
3. Recherche par code-barres.
4. Calcul des totaux.
5. Vérification du stock.
6. Blocage des lots expirés.
7. Vente transactionnelle.
8. Concurrence entre deux caisses.
9. Réception fournisseur.
10. Annulation traçable.
11. Idempotence des ventes.
12. Idempotence des événements de synchronisation.
13. Coupure Internet.
14. Reprise de synchronisation.
15. Isolation des pharmacies.

Exécuter réellement les tests et produire les résultats.

Ne pas affirmer qu'un test a réussi s'il n'a pas été lancé.

---

# 16. RÈGLES DE TRAVAIL CODEX

Je veux que tu réalises le projet, pas que tu me fournisses seulement un tutoriel.

Tu dois :

1. Examiner le workspace.
2. Créer un plan dans `docs/IMPLEMENTATION_PLAN.md`.
3. Créer les fichiers réels.
4. Écrire le code fonctionnel.
5. Installer les dépendances.
6. Lancer les commandes nécessaires.
7. Vérifier les connexions.
8. Exécuter les migrations.
9. Tester les fonctionnalités.
10. Corriger les erreurs détectées.
11. Documenter les résultats.
12. Effectuer des commits Git clairs et réguliers si le dépôt est autorisé.
13. Mettre à jour le suivi d'avancement après chaque jalon.

Ne modifie aucun autre repository.

Ne supprime pas de fichiers existants sans justification.

Ne déploie pas automatiquement en production.

N'utilise aucune donnée réelle de patients ou de pharmacies sans autorisation.

Lorsque tu rencontres un problème, analyse les logs, corrige la cause et relance les tests.

Si une fonctionnalité est trop importante pour le délai, donne la priorité dans cet ordre :

1. Intégrité des données et sécurité.
2. Caisse et scanner.
3. Stock et lots.
4. Fonctionnement local hors ligne.
5. Synchronisation fiable.
6. Authentification.
7. Fournisseurs.
8. Dashboard.
9. Rapports avancés.
10. Fonctionnalités secondaires.

Réduis le périmètre plutôt que de livrer un faux système complet.

---

# 17. FICHIERS DE SUIVI

Créer et maintenir :

- `README.md`
- `docs/ARCHITECTURE.md`
- `docs/CAHIER_DES_CHARGES.md`
- `docs/DATABASE.md`
- `docs/API.md`
- `docs/INSTALLATION.md`
- `docs/TESTING.md`
- `docs/SECURITY.md`
- `docs/IMPLEMENTATION_PLAN.md`
- `docs/PROGRESS.md`
- `docs/KNOWN_LIMITATIONS.md`

Dans `PROGRESS.md`, indiquer :

- Date du jalon.
- Fonctionnalités implémentées.
- Fichiers modifiés.
- Tests exécutés.
- Résultats.
- Erreurs restantes.
- Prochaines priorités.

Attention : le plan sur sept jours n'autorise pas à prétendre que tu peux travailler entre les sessions sans système d'exécution ou de planification effectivement configuré. À chaque session, poursuis les travaux accessibles et produis un état réel.

---

# 18. CRITÈRES DE VALIDATION FINALE

Le MVP est considéré comme techniquement démontrable uniquement si :

- Le projet démarre.
- La base PostgreSQL fonctionne.
- L'utilisateur peut se connecter.
- Les permissions sont vérifiées.
- Les produits sont gérés.
- La recherche par code-barres fonctionne.
- La caisse calcule correctement les montants.
- Une vente est enregistrée.
- Le stock est correctement déduit.
- Les lots périmés sont bloqués.
- Les tickets peuvent être générés.
- Les réceptions mettent le stock à jour.
- Les données restent disponibles sans Internet.
- La synchronisation reprend après une coupure.
- Les événements répétés ne dupliquent pas les ventes.
- Les tests critiques passent.

Si un critère n'est pas satisfait, signale-le explicitement.

Un MVP réussi n'est pas automatiquement autorisé à être utilisé en production dans une pharmacie : une validation métier, réglementaire et de sécurité est encore nécessaire.

---

# 19. INSTRUCTION FINALE

**COMMENCE IMMÉDIATEMENT LE DÉVELOPPEMENT DE PHARMAOS MAROC.**

Ne te limite pas à la planification.

Commence par analyser l'environnement et créer le monorepo, puis développe les composants en respectant les priorités.

Prends des décisions techniques raisonnables de manière autonome.

Produis du code propre, maintenable, testable et professionnel.

Je veux à la fin :

- Le code source complet du MVP.
- Une application desktop Electron.
- Une caisse POS fonctionnelle.
- Une API backend fonctionnelle.
- Une base de données PostgreSQL.
- Un module de gestion des stocks.
- Une synchronisation cloud démontrable.
- Des tests automatisés.
- Une documentation complète.
- Un guide pour installer et lancer le logiciel.
- Un rapport honnête des fonctionnalités finalisées et de celles restant à développer.

**PHARMAOS MAROC — OBJECTIF : MVP PROFESSIONNEL EN 7 JOURS.**