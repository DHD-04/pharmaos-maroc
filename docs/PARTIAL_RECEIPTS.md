# Réceptions partielles — 28 novembre 2026

Dans **Commandes & réceptions**, créer une commande puis choisir **Réceptionner**. Le tableau indique, pour chaque article, les quantités commandées, reçues et restantes. Saisir uniquement les quantités de la livraison présente ; laisser 0 pour les articles absents. Renseigner le numéro de lot et la date limite pour chaque article livré, puis **Valider cette livraison**.

La commande passe de « Commandée » à « Partiellement réceptionnée », puis à « Réceptionnée » lorsque tous les articles sont livrés. **Consulter** permet de retrouver les réceptions terminées, avec lots, quantités d’origine, dates et auteur. Une vente ou un ajustement de stock ne modifie pas les quantités déjà livrées.

Une livraison ne peut dépasser le reliquat. Les lots périmés et produits hors commande sont refusés, sans écriture partielle. Plusieurs arrivages du même numéro de lot sont permis avec la même date limite ; chaque arrivage conserve son entrée de stock et sa référence de réception. Une autre date pour un numéro existant est refusée. Le formulaire propose un lot par article et par réception ; l’API accepte plusieurs lots.

Si la réponse réseau est perdue, la demande est conservée dans ce navigateur. Rouvrir la commande et choisir **Réessayer la réception** : la même demande ne crée pas de stock en double, même si la commande est déjà entièrement réceptionnée. Ne pas ressaisir cette livraison depuis un autre navigateur. Les nouvelles réceptions exigent une clé UUID unique ; une clé réutilisée avec un contenu ou un auteur différent est refusée.

Le droit `stock` est requis. L’isolation par pharmacie, le contrôle du reliquat, la création des lots, les mouvements de stock, le statut de commande, l’audit et l’événement de synchronisation sont traités dans une transaction sous le verrou de la pharmacie.

Les migrations `202611280001_partial_receipts` et `202611280002_receipt_lot_segments` préservent les réceptions historiques. Elles permettent plusieurs réceptions par commande et plusieurs entrées de stock pour un même lot. Les anciens auteurs et clés non enregistrés restent nuls.

Limites : pas d’annulation de commande, de retour fournisseur, de facture fournisseur ni de rapprochement comptable. Les listes globales restent limitées à 200 commandes. Démonstration avec données fictives, sans validation métier de production.
