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

**Espèces attendues = fond initial + ventes réglées en espèces + apports − retraits.**

Le montant d’une vente est net de monnaie rendue : recevoir 100 MAD pour une vente de 12,50 MAD augmente les espèces attendues de 12,50 MAD. Les cartes ne sont pas ajoutées au tiroir.

**Écart = espèces comptées − espèces attendues.** Un écart négatif indique un manque. Exemple testé : fond 200 MAD + vente 12,50 MAD = 212,50 MAD attendus ; comptage 210 MAD ; écart −2,50 MAD.

Les annulations enregistrent un remboursement **dû**, sans prouver une sortie physique d’argent. Elles ne diminuent donc pas automatiquement les espèces attendues ; le total dû est affiché séparément. Les apports/retraits manuels ne soldent pas ces remboursements et ne remplacent pas une comptabilité complète.

## Apports et retraits — 25 novembre 2026

Dans une session ouverte, utiliser **Mouvements d’espèces** : choisir apport ou retrait, saisir un montant positif en MAD et un motif de 5 à 500 caractères, puis enregistrer. L’employé ayant ouvert la session ou un administrateur peut le faire. Les autres employés ayant le droit de vente peuvent consulter l’historique.

Un retrait supérieur aux espèces attendues est refusé. Exemple : fond de 200 MAD, apport de 50 MAD et retrait de 20 MAD donnent 230 MAD attendus, hors ventes. Les totaux des apports et retraits figurent dans le rapport imprimable. L’historique affiche la date, le type, le montant, le motif et l’identifiant de l’auteur, avec 20 mouvements par page.

En cas de réponse réseau incertaine, le formulaire conserve la demande dans ce navigateur et propose **Réessayer le mouvement**, même après rechargement. Ne pas enregistrer la même opération depuis un autre navigateur : les demandes indépendantes ont des clés différentes. Une erreur de validation permet de corriger le formulaire. Après clôture, aucun nouveau mouvement n’est accepté ; seule la répétition d’une demande déjà validée peut renvoyer son résultat.

Les mouvements ne peuvent pas être modifiés ou supprimés par l’API. Une correction éventuelle se fait par un nouveau mouvement opposé, justifié, pendant que la session est ouverte. Le rapprochement bancaire reste absent. Pour un remboursement, utiliser le parcours dédié dans Historique des ventes : il crée lui-même la sortie de caisse et réduit le solde dû, sans double retrait. Voir RETURNS_REFUNDS.md.

La migration additive `202611250001_cash_movements` crée `CashMovement` et ajoute les totaux d’apport/retrait aux sessions. Les rapports antérieurs conservent leurs montants et des totaux de mouvement nuls. Les apports, retraits, ventes et clôtures utilisent le même verrou transactionnel ; audit et événement `CASH_MOVEMENT_RECORDED` sont enregistrés dans la même transaction.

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
