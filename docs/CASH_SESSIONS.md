# Ouverture et clôture de caisse

Jalon commencé le 22 novembre et finalisé le 24 novembre 2026.

## Parcours utilisateur

1. Ouvrir **Sessions de caisse**. Un administrateur peut créer une caisse physique ; les employés autorisés à vendre peuvent ouvrir une session avec un fond initial en MAD.
2. Une seule session peut être ouverte par caisse. Cliquer sur **Utiliser cette caisse pour les ventes**, ou sélectionner la caisse dans le POS.
3. Chaque nouvelle vente est liée à la session ouverte. Le choix de caisse est verrouillé lorsqu’un panier contient des articles ou qu’un paiement attend confirmation.
4. Avant la clôture, terminer les encaissements sur les autres postes, compter les espèces réelles, saisir le montant et expliquer tout écart (au moins cinq caractères).
5. Confirmer la clôture. Le rapport conserve le fond initial, les ventes espèces et carte, le montant attendu, le comptage, l’écart, le motif, les horodatages et les identifiants des opérateurs. Il peut être consulté dans l’historique paginé et imprimé.

Le caissier ayant ouvert la session ou un administrateur peut la clôturer. Les autres employés peuvent vendre sur cette caisse partagée s’ils ont le droit de vente, mais ne peuvent pas la clôturer.

## Calcul des espèces

**Espèces attendues = fond initial + montants des ventes réglées en espèces.**

Le montant d’une vente est net de monnaie rendue : recevoir 100 MAD pour une vente de 12,50 MAD augmente les espèces attendues de 12,50 MAD. Les cartes ne sont pas ajoutées au tiroir.

**Écart = espèces comptées − espèces attendues.** Un écart négatif indique un manque. Exemple testé : fond 200 MAD + vente 12,50 MAD = 212,50 MAD attendus ; comptage 210 MAD ; écart −2,50 MAD.

Les annulations enregistrent un remboursement **dû**, sans prouver une sortie physique d’argent. Elles ne diminuent donc pas automatiquement les espèces attendues ; le total dû est affiché séparément. Les sorties, apports, remises en banque et règlements effectifs de remboursements ne disposent pas encore de mouvements de caisse dédiés. Toute différence réelle doit être justifiée ; ne pas utiliser ce module comme comptabilité complète.

## Cohérence et traçabilité

- Ouverture, vente et clôture partagent le verrou transactionnel par pharmacie.
- Une vente concurrente à la clôture est soit incluse dans le calcul final, soit refusée car la session est déjà fermée.
- La clé UUID d’ouverture permet de répéter la même demande sans doublon ; un contenu différent avec la même clé est refusé.
- Une clôture répétée avec le même comptage et motif renvoie la clôture existante. Un autre contenu est refusé ; aucune réécriture des montants clôturés n’est proposée.
- Une vente déjà validée peut être relue avec sa clé d’idempotence même après clôture, sans nouvelle déduction de stock.
- Un index PostgreSQL partiel garantit une seule session ouverte par caisse, même hors de l’API.
- L’audit et l’outbox enregistrent les ouvertures et clôtures. Les contrats cloud acceptent `CASH_SESSION_OPENED` et `CASH_SESSION_CLOSED`.

## Migration et limites

La migration `202611220001_cash_sessions` est additive. Les ventes antérieures restent sans session, sans rattachement historique inventé ; leurs tickets le signalent. Le seed neuf ouvre une session de démonstration avant ses trois ventes.

Le rapport est un document interne, pas une facture fiscale ni une clôture fiscale homologuée. Le rendu d’impression a été contrôlé dans Edge ; aucune imprimante physique n’a été testée. L’heure est affichée dans le fuseau `Africa/Casablanca`.
