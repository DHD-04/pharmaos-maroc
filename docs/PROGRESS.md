# Avancement réel

## 21 novembre 2026 — Socle et transactions

- Workspace vide examiné ; dépôt Git isolé créé dans `outputs/pharmaos-maroc`.
- Cahier des charges conservé ; plan d’implémentation écrit.
- Monorepo pnpm/Turborepo, React/Vite, NestJS local et cloud, Prisma/PostgreSQL, Electron, outils QA et CI.
- 26 tables applicatives, contraintes SQL, migration versionnée et seed fictif.
- Authentification, rôles, catalogue, caisse, FEFO, inventaire, commandes, réceptions, annulations, outbox et journal cloud.
- Interface reliée à la base : dashboard, POS, produits, lots, péremptions, fournisseurs, commandes, ventes, rapports, équipe, paramètres et synchronisation.
- Fichiers principaux : `apps/`, `packages/`, `infra/docker/`, `tests/`, configuration racine.
- Tests : 21 premiers tests unitaires/intégration réussis ; 2 parcours navigateur réussis.
- Commit initial : `0bd97d8`, « feat: implement transactional pharmacy MVP and critical integration tests ».

## 21–22 novembre 2026 — Durcissement et livraison du périmètre MVP

- Retrait d’une restriction d’ordonnance interdit ; test supplémentaire réussi. Limite bcrypt de 72 octets explicite.
- Configuration racine chargée quel que soit le sous-projet ; dépendances partagées prises en compte dans le cache de build.
- Lisibilité de l’interface améliorée ; navigation adaptée aux permissions.
- Seed, migration et démarrage vérifiés. Lanceur Windows et scripts d’exploitation ajoutés.
- Sauvegarde logique transactionnelle et restauration dans une base neuve : 26 tables / 143 lignes identiques au fichier.
- Binaire Electron téléchargé, SHA-256 vérifié ; build Windows créé. **Lancement bloqué par Device Guard, code 4551.**
- TypeScript et ESLint réussis ; builds frontend et deux backend réussis ; **22 tests métier + 2 tests navigateur réussis**.
- Documentation : architecture, schéma, API, installation, guide utilisateur, sécurité, tests et limites.
- Captures visuellement contrôlées dans `output/playwright/`.

## État des critères de démonstration

| Critère | État |
|---|---|
| Démarrage web/API/PostgreSQL | Vérifié |
| Connexion et permissions backend | Vérifiées |
| Gestion produit et code-barres | Vérifiées |
| Calcul, vente, stock et blocage périmés | Vérifiés |
| Ticket généré | Vérifié ; impression matérielle non testée |
| Réception et traçabilité | Vérifiées |
| Vente sans cloud, reprise et idempotence | Vérifiées en simulation locale |
| Tests critiques | Réussis |
| Application Electron construite | Oui |
| Application Electron lancée avec succès | **Non : politique Windows Device Guard** |
| Conformité / usage en pharmacie réelle | **Non validé** |

## Prochaines priorités

1. Faire valider le client Windows sur un poste autorisé et définir une distribution signée avec l’IT.
2. Revue métier/réglementaire/sécurité, contrôle d’habilitation et spécification des tickets/factures.
3. Installation serveur durable, TLS LAN, sauvegardes externalisées, supervision et reprise d’activité.
4. Clôtures de caisse, retours/quarantaine, réceptions partielles, pagination des gros historiques.
5. Traduction arabe complète, import catalogue validé, projections cloud et gestion contrôlée des conflits.

Le plan sur sept jours n’a pas créé de tâche planifiée. Aucun travail entre sessions ni déploiement de production n’est annoncé.
