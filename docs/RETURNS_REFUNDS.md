# Retours, quarantaine et remboursements

Dans **Historique des ventes**, choisir **Retours / remboursements**. Cette action est réservée aux utilisateurs ayant le droit `cancel` : administrateur et pharmacien dans les rôles fournis.

## Retour partiel

Identifier les lots réellement rapportés, saisir les quantités et un motif de cinq caractères minimum. La quantité cumulée ne peut dépasser celle vendue pour chaque lot. Le montant est calculé avec le prix original de la vente. Le retour crée un remboursement dû et place les articles en quarantaine : aucune quantité n’est remise immédiatement en stock vendable.

Une vente comprenant déjà un retour ne peut plus être annulée globalement ; utiliser les retours pour les quantités restantes. Une vente déjà annulée n’accepte pas de retour supplémentaire. L’annulation historique reste un parcours distinct, avec confirmation humaine de réintégration ; pour des articles rapportés par un client, utiliser le retour en quarantaine.

## Traitement de la quarantaine

Ouvrir **Quarantaine**. Le pharmacien décide de remettre toute la ligne en stock après contrôle, ou d’enregistrer son élimination après traitement physique. Un motif est obligatoire. Les administrateurs et gestionnaires de stock peuvent consulter mais ne prennent pas cette décision. Les lots périmés ne peuvent être remis en stock. La décision est définitive ; sa répétition identique ne produit pas une deuxième entrée de stock.

Le logiciel trace la décision ; il ne remplace pas l’examen du produit, les procédures de conservation ou les circuits d’élimination. La libération partielle d’une ligne et les retours fournisseur ne sont pas implémentés.

## Règlement du remboursement

La fiche de vente affiche le montant restant dû, les retours et les remboursements effectués. Un règlement peut être partiel, sans dépasser le solde dû.

- **Espèces** : sélectionner une caisse ouverte appartenant à l’opérateur, ou une caisse de la pharmacie si l’opérateur est administrateur. Le montant doit être disponible. Le règlement crée atomiquement une sortie d’espèces et réduit le solde dû ; il apparaît dans les retraits et dans le calcul de clôture. Ne pas saisir un retrait manuel supplémentaire pour le même règlement.
- **Carte** : enregistrer uniquement un remboursement déjà réalisé sur le terminal externe, avec sa référence et une confirmation. Le logiciel ne contacte aucune banque et ne déclenche aucun paiement.

Après une réponse réseau incertaine, rouvrir la fiche et utiliser **Réessayer la demande** dans le même navigateur. La clé conservée empêche le double retour ou double remboursement. Les demandes indépendantes depuis un autre navigateur ne partagent pas cette clé.

## Rapports et traçabilité

Le chiffre d’affaires et le graphique portent sur les ventes non annulées de la période sélectionnée, diminuées de leurs retours enregistrés, même si le retour est postérieur à la période. Les montants bruts et les retours déduits sont affichés séparément. Il s’agit d’une vue révisée des ventes de la période, pas d’un journal comptable des flux à leur date de règlement. Le classement des produits déduit les quantités retournées.

Les clôtures déjà figées ne sont pas réécrites. Un remboursement ultérieur sort de la session actuellement ouverte. L’audit et les événements `SALE_RETURNED`, `RETURN_RESOLVED`, `REFUND_SETTLED` sont créés dans les transactions correspondantes ; une sortie espèces produit aussi `CASH_MOVEMENT_RECORDED`.

La migration `202611280003_returns_refunds` ajoute `SaleReturn`, `ReturnLine` et `RefundSettlement`. Elle conserve les anciennes annulations et remboursements dus sans inventer de règlements historiques.
