# Préparation du déploiement

Les parcours locaux sont testés. La configuration `infra/docker/production.yaml` passe `docker compose config --quiet`. Le moteur Docker Desktop Linux n’était pas disponible sur ce poste : l’image, les conteneurs, le HTTPS et le redémarrage du serveur restent à tester sur l’hôte cible. Aucun déploiement de production n’est déclaré.

## Configuration privée

Depuis la racine du projet :

```powershell
node scripts/setup-deployment.mjs
```

Ce script crée `.runtime/deployment.env` avec de nouveaux secrets et refuse tout écrasement. Modifier le nom de pharmacie, l’adresse e-mail administrateur, le nom DNS local et l’adresse IP de l’hôte. Remplacer `BACKUP_HOST_DIR` par un chemin absolu sur un stockage externe accessible en écriture par l’utilisateur du conteneur. Le chemin proposé n’est pas une sauvegarde externalisée.

Conserver séparément `BACKUP_ENCRYPTION_KEY` et les identifiants initiaux dans un gestionnaire de secrets. Ne pas transmettre ce fichier ni le copier dans une image. Les valeurs du fichier `.env` de démonstration ne sont pas utilisées par ce déploiement.

## Installation sur un hôte avec Docker opérationnel

```powershell
docker compose --env-file .runtime/deployment.env -f infra/docker/production.yaml config --quiet
docker compose --env-file .runtime/deployment.env -f infra/docker/production.yaml build
docker compose --env-file .runtime/deployment.env -f infra/docker/production.yaml up -d postgres-local postgres-cloud
docker compose --env-file .runtime/deployment.env -f infra/docker/production.yaml run --rm migrate
docker compose --env-file .runtime/deployment.env -f infra/docker/production.yaml run --rm bootstrap
docker compose --env-file .runtime/deployment.env -f infra/docker/production.yaml up -d local-api cloud-api gateway
```

`bootstrap` crée une pharmacie vide, un administrateur et une caisse, sans produits ni ventes de démonstration. Il refuse une pharmacie existante sans modifier ses données. Ce comportement a été vérifié dans la base de test locale. Ne pas lancer le seed de démonstration sur l’installation réelle.

Les volumes PostgreSQL persistent et les services utilisent `restart: unless-stopped`. Seule la passerelle publie un port HTTPS ; PostgreSQL et les API restent dans le réseau Docker. La simulation cloud reste sur le même hôte et n’est pas une sauvegarde hors site ni un SaaS.

## HTTPS et accès LAN

Configurer DNS et `LAN_IP` pour l’hôte choisi. Caddy utilise une autorité locale (`tls internal`). L’administrateur du réseau doit installer sa racine de confiance sur les postes autorisés, ou adapter Caddy pour un certificat déjà approuvé. Ne pas ignorer les erreurs de certificat. `COOKIE_SECURE=true` et l’origine HTTPS sont imposés dans Compose. Aucun port de base de données n’est publié.

Le code écoute sur loopback par défaut. `LISTEN_HOST=0.0.0.0` n’est activé que dans les conteneurs de cette configuration. `/api/health` vérifie la connexion à la base et ne retourne que `ok` ou `unavailable`.

## Sauvegarde chiffrée et exercice de restauration

```powershell
docker compose --env-file .runtime/deployment.env -f infra/docker/production.yaml run --rm backup
docker compose --env-file .runtime/deployment.env -f infra/docker/production.yaml run --rm backup node scripts/restore-check.mjs
```

Les sauvegardes utilisent AES-256-GCM lorsque `BACKUP_ENCRYPTION_KEY` est défini. Une mauvaise clé ou un contenu altéré est refusé. Le fichier `.sha256` permet aussi de contrôler l’intégrité du fichier stocké. Sans clé, le mode local historique reste un JSON non chiffré. Le script de restauration vérifie toutes les lignes dans une **nouvelle base de contrôle** et ne remplace pas la base active.

Un cycle complet chiffré a été vérifié localement : 30 tables / 598 lignes comparées. Le test ne prouve ni le stockage externe, ni une bascule vers un autre serveur. Prévoir une planification et une rétention sur l’hôte administré ; aucune tâche système n’est installée par ces scripts. Les bases de contrôle de restauration sont conservées pour inspection.

## Réception avant ouverture réelle

Sur l’hôte cible, vérifier démarrage après redémarrage, accès LAN HTTPS, restauration sur un autre hôte, scanner, imprimante, droits des utilisateurs, logs et supervision. Faire valider les règles métier et les documents par les responsables compétents. Le client Electron reste bloqué par Device Guard sur le poste de développement ; fournir une distribution autorisée/signée avec l’IT, sans contourner la politique Windows.

Les factures fiscales, le rapprochement bancaire, la validation réglementaire et une distribution Windows signée ne sont pas fournis par cette configuration. Le compte PostgreSQL du conteneur permet la création des bases de contrôle ; séparer les droits d’exploitation, de migration et de sauvegarde fait partie du durcissement de l’installation cible.
