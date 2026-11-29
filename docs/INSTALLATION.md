# Installation Windows

## Prérequis

Node.js 24, pnpm 11.25, Git facultatif. Le serveur doit rester disponible sur le réseau local. La procédure démontrée n’exige pas Docker ; `embedded-postgres` fournit de vrais binaires PostgreSQL, pas une imitation en mémoire.

## Installation neuve

Dans le dossier `pharmaos-maroc` :

```powershell
pnpm install --frozen-lockfile
node scripts/setup-env.mjs
pnpm db:generate
```

`setup-env` refuse d’écraser un `.env` existant. Il génère aléatoirement mot de passe PostgreSQL, secret de synchronisation et mot de passe du seed. Ne pas publier ce fichier.

Terminal A :

```powershell
pnpm db:local
```

Terminal B :

```powershell
node scripts/migrate-all.mjs
pnpm db:seed
pnpm build
```

Arrêter le terminal A proprement avec Ctrl+C, puis utiliser `DEMARRER.cmd` ou `pnpm start`. Ce lanceur démarre PostgreSQL, l’API locale et l’API cloud de démonstration. Laisser le terminal ouvert. Saisir **Q puis Entrée** pour arrêter proprement PostgreSQL et les processus lancés par cette commande. Pour PostgreSQL géré séparément, définir `PHARMAOS_EXTERNAL_DB=true`.

Ouvrir http://127.0.0.1:4310. Le client Electron peut ensuite être lancé avec `pnpm desktop`, ou avec l’exécutable construit dans `release/win-unpacked`. Electron ne remplace pas le serveur : lancer d’abord les services.

## Développement

`pnpm dev` lance Vite et les API via Turborepo. Les URL de base sont chargées depuis le `.env` racine ; préférer les commandes `start:local`, `start:cloud` depuis la racine si un outil ne conserve pas le bon répertoire de travail. Vite utilise `http://localhost:5173` et un proxy `/api` vers 4310.

## Docker alternatif

```powershell
docker compose --env-file .env -f infra/docker/compose.yaml up -d
```

Configurer `CLOUD_DATABASE_URL` sur le port 55433. Ne pas exécuter en même temps le PostgreSQL embarqué sur 55432. Les volumes nommés contiennent les données. La composition est fournie mais n’a pas été exécutée dans cette session (moteur Docker indisponible).

Le build Electron est présent, mais son lancement a été refusé par Windows Device Guard (code 4551) sur cette machine. Le test `pnpm test:desktop` documente ce contrôle distinctement des tests web. Ne pas contourner la politique : demander à l’IT de valider une distribution autorisée/signée.

## Ports et postes distants

- 55432 : PostgreSQL local ; accès boucle locale uniquement.
- 4310 : API et interface locale.
- 4311 : cloud simulé sur cette machine.
- 4410 / 4411 : tests isolés.

Les services écoutent volontairement sur `127.0.0.1`. Le déploiement LAN nécessite un reverse proxy HTTPS et une configuration contrôlée d’écoute, d’origine CORS et de cookies `COOKIE_SECURE=true`. Le client Electron refuse une URL HTTP hors localhost. Aucun mécanisme de confiance TLS contourné n’est fourni.

## Sauvegarde et restauration

`pnpm backup` produit une sauvegarde logique JSON et son empreinte SHA-256 dans `.runtime/backups/`. Elle capture les 30 tables applicatives dans une transaction RepeatableRead, avec décimaux et entiers longs préservés. Elle contient aussi les comptes et sessions : la traiter comme un secret. Le paquet PostgreSQL embarqué ne fournit pas pg_dump ; aucun dump natif n'est annoncé par ce script.

`node scripts/restore-check.mjs` restaure la dernière sauvegarde dans une **nouvelle base** au nom horodaté, applique les mêmes migrations, insère les tables dans l'ordre des dépendances, repositionne les séquences et compare toutes les lignes au fichier. Il refuse une version de schéma différente et ne touche jamais la base active. Une restauration complète de démonstration a été exécutée avec succès.

Pour une exploitation réelle, privilégier aussi les outils PostgreSQL officiels pg_dump/pg_restore ou une stratégie physique avec WAL, et tester les bascules. La sauvegarde logique actuelle tient en mémoire et est destinée au volume MVP ; elle n'inclut pas les rôles PostgreSQL, la configuration du serveur ni les secrets du fichier .env. Une copie sur le même disque ne protège pas d'une panne matérielle : prévoir une destination externe chiffrée, une rotation et des exercices de restauration. Aucun planning automatique n'est configuré.

## Dépannage

- Port occupé : fermer la précédente instance PharmaOS, ne pas tuer un PostgreSQL inconnu.
- Base indisponible : vérifier le terminal PostgreSQL et les URL du `.env`.
- Seed ignoré : c’est normal si l’officine existe ; il n’écrase pas les données.
- Cloud indisponible : consulter Synchronisation ; les ventes restent en outbox.
- Téléchargement Electron bloqué : vérifier accès GitHub. Les paquets npm seuls ne contiennent pas le binaire.
- SmartScreen : build local non signé, aucun certificat d’éditeur n’a été ajouté.

Pour une installation sans données de démonstration, HTTPS et sauvegardes chiffrées : voir [DEPLOYMENT.md](DEPLOYMENT.md). La configuration Compose est préparée, mais les conteneurs n’ont pas été lancés sur ce poste.
