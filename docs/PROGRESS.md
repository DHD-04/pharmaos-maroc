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
4. Retours/quarantaine, réceptions partielles, pagination des gros historiques.
5. Traduction arabe complète, import catalogue validé, projections cloud et gestion contrôlée des conflits.

Le plan sur sept jours n’a pas créé de tâche planifiée. Aucun travail entre sessions ni déploiement de production n’est annoncé.

## 24 novembre 2026 — Sessions de caisse finalisées

- Migration additive appliquée aux bases locale, cloud et test, après sauvegarde de l’état précédent (188 lignes).
- Ouverture avec fond initial, une session active par caisse, vente liée à la session, clôture par auteur ou administrateur, comptage et motif d’écart.
- Historique paginé, rapport de clôture figé et imprimable, audit et événements cloud. Les remboursements dus sont affichés séparément sans sortie d’espèces inventée.
- Fichiers : cash.ts, cash.controller.ts, CashSessions.tsx, cash.css, schéma/migration, validation, contrats sync, POS, seed, tests et documentation.
- Tests : 28 tests unitaires/intégration (dont six nouveaux scénarios de caisse), trois parcours navigateur. Compilation, lint et build vérifiés.
- Défaut détecté puis corrigé : le rapport disparaissait après clôture lors du rafraîchissement des caisses actives.
- Impression : navigation et historique retirés du flux imprimé ; capture contrôlée. Pas de test matériel.
- Sauvegarde/restauration du 22 novembre : 26 tables / 258 lignes comparées avec succès, sessions comprises. Métadonnées de sauvegarde corrigées pour refléter les migrations réellement appliquées.
- Restent notamment : mouvements d’espèces, règlements de remboursements, validation fiscale ; blocage Electron Device Guard inchangé, non retesté dans ce jalon.

## 25 novembre 2026 — Apports et retraits d’espèces

- Migration additive après sauvegarde de 294 lignes ; appliquée aux bases locale, cloud et test. Nouvelle table `CashMovement`, totaux `cashIn`/`cashOut` figés à la clôture.
- Apports/retraits avec motif obligatoire, auteur/date, permissions de session, historique paginé et rapport de clôture enrichi. Retrait supérieur au solde attendu refusé.
- Idempotence, audit et outbox transactionnels ; reprise de demande après réponse perdue conservée dans le navigateur. Pas de modification/suppression des mouvements ni de nouveau mouvement après clôture.
- Validation : 34 tests unitaires/intégration, quatre parcours Edge, TypeScript, lint et build réussis. Six nouveaux scénarios d’intégration et un parcours navigateur avec simulation de réponse perdue après validation serveur.
- Sauvegarde restaurée dans une base neuve : 27 tables / 343 lignes comparées intégralement. Captures du rapport, de l’historique et de l’impression dans `output/playwright/cash-movements-*.png`.
- Règlements des remboursements, rapprochement bancaire et validation fiscale restent hors périmètre. Blocage Electron inchangé, non retesté.

## 28 novembre 2026 — Réceptions partielles

- Sauvegarde préalable : 361 lignes. Deux migrations additives aux bases locale, cloud et test, sans réinitialisation.
- Livraisons partielles, quantités reçues/restantes, statut intermédiaire et historique par commande. Quantités livrées conservées indépendamment des ventes.
- Clé de requête obligatoire, reprise après réponse perdue, droits et isolation, refus des dépassements, audit/outbox transactionnels.
- Même lot permis sur plusieurs arrivages avec date cohérente ; chaque arrivée conserve sa propre référence et son mouvement.
- TypeScript, lint, trois builds, 37 tests métier/intégration et cinq tests Edge réussis. Capture de réception contrôlée.
- Sauvegarde restaurée : 27 tables / 487 lignes identiques. Guides et API actualisés.
- Restent notamment : retours fournisseur, annulations de commande, factures fournisseur et pagination des gros historiques. Blocage Electron inchangé.

## 29 novembre 2026 — Retours, remboursements, arabe et exploitation

- Retours partiels par allocation vendue, quarantaine séparée, décision pharmacien, refus des quantités excessives et de la remise en stock de lots périmés.
- Règlements espèces et confirmation carte externe, sorties de caisse atomiques, solde dû, idempotence et audit/outbox. Rapports révisés nets des retours avec brut/retours visibles.
- Traduction français/arabe des écrans et formulaires, RTL, formats locaux et conservation du panier au changement de langue. Données saisies préservées.
- Dockerfile/Compose/HTTPS préparés et configuration Compose validée. Initialisation vide testée sans écrasement. Moteur Docker Linux non disponible : aucun lancement conteneur ni déploiement réel déclaré.
- Sauvegarde AES-256-GCM et restauration testées : 30 tables / 598 lignes comparées. Mauvaise clé et altération refusées.
- 43 tests métier/intégration et 7 parcours navigateur ; compilation, lint et build. Guides retours, langues et déploiement ajoutés.
- Une exécution a été interrompue par la limite d’utilisation du contrôle automatique d’approbation ; reprise autorisée et tests relancés le 29 novembre.
- Restent les validations externes : hôte Docker/HTTPS LAN, scanner/imprimante, distribution Electron autorisée, revue métier/réglementaire/sécurité et relecture arabe. Les autres limites fonctionnelles sont conservées dans KNOWN_LIMITATIONS.md.
