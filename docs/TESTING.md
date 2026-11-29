# Résultats de validation

Exécutés les 21–29 novembre 2026 sur Windows, Node 24.14.1 et PostgreSQL 18.1. **43 tests métier/intégration réussis, 7 tests navigateur réussis. Le test Electron reste bloqué par la politique Windows Device Guard (code 4551).**

## Commandes réellement exécutées

| Vérification | Résultat observé |
|---|---|
| Installation pnpm | Dépendances installées ; lockfile versionné |
| Prisma validate / generate | Schéma valide, client 6.19 généré |
| Migrations locale + cloud + test | Appliquées avec succès |
| Seed | 4 comptes, 10 produits, 21 lots, 3 ventes via service métier |
| `pnpm typecheck` | Réussi |
| `pnpm lint` | Réussi, aucune erreur |
| `pnpm build` | 3 builds réussis : web, API locale, API cloud |
| `pnpm test` | 6 tests unitaires + 37 tests d’intégration réussis |
| Playwright `pos.spec.ts` | 7 tests Edge réussis |
| `pnpm desktop:build` | Exécutable Windows produit dans release/win-unpacked |
| Playwright `desktop.spec.ts` | Échec de lancement : Device Guard, code 4551 |
| Sauvegarde / restauration logique | 30 tables, 598 lignes comparées intégralement après déchiffrement (29 novembre) |
| Lanceur intégré | PostgreSQL et les deux API démarrés avec succès |

Le binaire officiel Electron a été contrôlé avec son SHA-256 fourni dans le paquet Electron avant extraction. La construction ne prouve pas le lancement : le blocage Device Guard est explicitement conservé dans le bilan.

## Couverture des exigences critiques

| Exigence | Preuve automatisée |
|---|---|
| Authentification | Accès anonyme refusé, mauvais mot de passe refusé, session créée puis révoquée |
| Permissions | Caissier refusé pour employés/annulation, gestionnaire refusé pour vente, CSRF refusé |
| Code-barres | Recherche exacte et refus dans une autre pharmacie ; scan clavier répété E2E |
| Montants | 0,10 + 0,20 = 0,30 ; prix × quantité et monnaie vérifiés |
| Stock | Refus de pénurie, contrainte SQL contre quantité négative |
| Péremption | Vente refusée si seul lot expiré ; quantité inchangée |
| Atomicité | Vente/paiement/allocations/mouvement/outbox ; échec multiarticle sans écriture partielle |
| Concurrence | Deux requêtes distinctes pour la dernière unité : une vente et un refus |
| Réception | Livraisons partielles, reliquat, réception répétée idempotente sans doublon |
| Annulation | Mouvement compensateur unique, vente conservée, remboursement dû unique |
| Idempotence vente | Deux requêtes simultanées identiques, une seule déduction ; corps différent refusé |
| Idempotence cloud | UUID répété sans duplication ; contenu modifié refusé |
| Coupure | Service cloud arrêté, vente locale validée et événement conservé |
| Reprise | Cloud relancé, événement transmis puis acquitté une seule fois |
| Isolation | Recherche/vente/inventaire interpharmacies refusés ; réception cloud hors pharmacie refusée |
| Ordonnance | Pharmacien obligatoire, référence requise, administrateur refusé ; retrait du drapeau interdit |

Les fixtures d’intégration créent des pharmacies UUID dans `pharmaos_test`. Elles ne réinitialisent ni ne détruisent la base utilisateur. Les tests E2E ajoutent des ventes et produits fictifs au seed local ; ces enregistrements expliquent les variations des captures et du dashboard.

## Tests navigateur

1. Connexion, scan `DEMO0001` deux fois, quantité 2, encaissement 100 MAD, reçu 25 MAD avec lot, navigation entre modules, RTL.
2. Création d’un produit, recherche, modification du prix et vérification de sa persistance.

Captures : `output/playwright/login.png`, `dashboard.png`, `pos.png`, `receipt.png`. L’impression a été préparée et le reçu rendu ; aucun scanner USB physique ni imprimante thermique n’a été branché pour cette validation.

## Incidents et corrections

- Docker indisponible : PostgreSQL embarqué natif utilisé, avec données persistantes.
- Restrictions réseau : installations effectuées via exécution autorisée ; téléchargement Electron repris et vérifié.
- Scripts de build pnpm initialement bloqués : liste explicite de scripts autorisés.
- Mauvais type de rôle TypeScript : corrigé, compilation relancée.
- Script initial de sauvegarde annonçant un succès après absence de pg_dump : défaut détecté lors du test de restauration, remplacé par une sauvegarde logique réellement écrite et restaurée.
- Longue interruption d’exécution : un test navigateur a expiré après plusieurs heures ; relance ciblée réussie, ce passage interrompu n’est pas compté comme succès.
- Electron empaqueté : lancement refusé par Device Guard ; aucune modification de la politique de sécurité.

## Limites de preuve

La configuration de déploiement Docker Compose a passé la validation syntaxique ; ses services et GitHub Actions n’ont pas été exécutés dans leur environnement cible. Pas de test de charge, de panne électrique, de WAN réel, de matériel POS ni d’audit indépendant. L’absence d’accès au cloud est simulée en arrêtant son service, sans désactiver le réseau de l’utilisateur. Le build Vite signale un bundle principal d’environ 1 015 kB avant gzip ; découpage à améliorer. Prisma signale la dépréciation de sa configuration package.json pour une future migration majeure.

## Extension caisse — 24 novembre

Six scénarios d’intégration ajoutés : ouverture idempotente/unicité SQL, droits et isolation, vente sans session/après clôture et répétition, séparation cartes/monnaie/remboursements dus, justification et clôture immuable, concurrence vente/clôture.

Un parcours E2E supplémentaire ouvre à 200 MAD, vend à 12,50 MAD, refuse un comptage à 210 MAD sans motif, accepte ensuite l’écart justifié de −2,50 MAD et vérifie le blocage de la nouvelle vente. Le rapport reste consultable et le mode impression masque navigation/historique. Captures : cash-close.png et cash-close-print.png.

Initialisation vérifiée dans une pharmacie fictive isolée de la base de test : trois ventes de démonstration, une session ouverte et les trois ventes correctement rattachées à cette session.

## Mouvements d’espèces — 25 novembre

Six scénarios d’intégration supplémentaires : calcul décimal et clôture figée, répétitions/conflits/audit/livraison cloud unique, permissions/isolation/validation SQL, retraits concurrents sans solde négatif, concurrence mouvement/clôture, historique paginé sans doublons.

Le quatrième parcours navigateur ouvre à 200 MAD, apporte 50 MAD et simule une réponse perdue après validation serveur. Après rechargement et nouvelle tentative, un seul mouvement existe. Un retrait de 300 MAD est refusé ; un retrait de 20 MAD est accepté. La clôture à 230 MAD conserve les deux totaux et masque le formulaire. Le rapport imprimé inclut les totaux et exclut l’historique paginé. Captures : `cash-movements-report.png`, `cash-movements-history.png`, `cash-movements-print.png`.

## Réceptions partielles — 28 novembre

37 tests unitaires/intégration et 5 parcours navigateur réussis. Trois nouveaux scénarios couvrent les livraisons successives malgré les ventes, plusieurs articles, le même lot reçu plusieurs fois, les dates incompatibles, les requêtes concurrentes, le dépassement du reliquat, les permissions et les refus atomiques. Le parcours Edge simule une réponse perdue après réception, recharge puis répète sans doublon et solde la commande en deuxième livraison. Capture contrôlée : `output/playwright/partial-receipts.png`.

Le test navigateur FEFO a été corrigé : le lot de démonstration initial étant épuisé, il vérifie désormais les allocations attendues d’après le stock disponible, au lieu d’un numéro figé. Sauvegarde/restauration après migration : 27 tables, 487 lignes comparées dans une base neuve.

## Finalisation du 29 novembre

Cinq scénarios d’intégration supplémentaires couvrent retours en quarantaine, quantités et demandes concurrentes, droits du pharmacien, lots périmés, règlements espèces/carte, plafonnement au dû, clôture concurrente et rapport net de retours. Un test unitaire vérifie chiffrement, mauvaise clé et altération. Deux parcours Edge ajoutés : retour/remboursement avec réponse perdue puis décision pharmacien ; arabe/RTL et panier conservé. Total : 43 tests métier/intégration et 7 tests navigateur réussis.

Initialisation vide et refus d’écrasement testés sur une pharmacie isolée. Configuration Docker Compose validée sans afficher les secrets. Moteur Docker indisponible ; conteneurs/HTTPS non exécutés. Restauration chiffrée vérifiée : 30 tables / 598 lignes. Captures inspectées : returns-refund.png, quarantine.png, arabic-dashboard.png, arabic-cash.png.
