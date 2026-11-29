# Guide de démonstration

1. Démarrer les services et se connecter avec un compte seed. Les données et prix sont entièrement fictifs.
2. Ouvrir une session dans **Sessions de caisse**, saisir le fond initial et choisir **Utiliser cette caisse pour les ventes**. Dans Caisse, placer le curseur dans « Scanner ou saisir le code-barres ». Scanner `DEMO0001`, ou saisir ce code puis Entrée. Le scanner USB doit fonctionner en mode clavier, avec suffixe Entrée, dans la disposition clavier du poste.
3. Scanner à nouveau augmente la quantité. Le panier limite les quantités au stock disponible connu ; le serveur refait le contrôle définitif au paiement.
4. Choisir Espèces, saisir le montant reçu et confirmer. Le ticket affiche les lots affectés et la monnaie.
5. Pour Carte, effectuer réellement l’opération sur un TPE externe, cocher la confirmation et saisir le montant exact. PharmaOS ne communique avec aucune banque.
6. Le ticket est imprimable via la boîte de dialogue du système. Sélectionner l’imprimante et une largeur 80 mm. Le matériel thermique, la coupe automatique et le tiroir-caisse ne sont pas validés.

## Contrôle des délivrances

Le produit `DEMO0006` nécessite une ordonnance. Les comptes administrateur et caisse ne peuvent pas le vendre. Un pharmacien doit se connecter dans sa propre session et enregistrer la référence interne du contrôle. Le logiciel ne vérifie pas automatiquement une ordonnance clinique, l’identité professionnelle ou la validité d’un document ; la responsabilité de ce contrôle reste humaine. Ne saisir aucune donnée patient dans cette démonstration.

## Stock et achats

- Produits : créer/modifier, désactiver, choisir catégorie et fournisseur ; la modification de prix ajoute une entrée à l’historique.
- Commandes : sélectionner fournisseur et plusieurs produits. Une commande enregistrée peut être réceptionnée en une ou plusieurs livraisons avec numéros de lots et limites de délivrance.
- Stock : l’inventaire saisit une quantité absolue et un motif. Le mouvement enregistre la différence et l’utilisateur.
- Péremptions : les lots échus sont visibles mais ne peuvent pas être vendus.
- Historique : consulter et réimprimer un ticket ; annuler avec un rôle habilité et un motif. Confirmer au préalable que les articles sont aptes à réintégrer le stock. Le remboursement monétaire doit être réalisé et contrôlé séparément.

## Réseau

Le réseau Internet peut être coupé ; conserver le serveur local et le LAN. Les événements en attente restent dans la base. Le worker réessaie toutes les 15 secondes et les accusés s’affichent dans Synchronisation. Ne pas recréer manuellement une vente après une réponse incertaine : utiliser « Vérifier / réessayer la vente » ou consulter l’historique.

## Équipe et langues

L’administrateur crée et désactive les comptes. La désactivation révoque les sessions. Les droits sont vérifiés par le backend même si une route est ouverte directement. Le sélecteur français/arabe traduit les écrans et formulaires et change le sens de lecture. Le panier est conservé lors du changement ; les données métier restent dans leur langue d’origine.

Pour le comptage, les écarts, les droits de clôture et les remboursements dus, voir [le guide des sessions de caisse](CASH_SESSIONS.md).

## Livraisons en plusieurs fois

Dans Commandes & réceptions, saisir les quantités effectivement livrées. Le tableau conserve le reçu et le restant ; les réceptions précédentes restent consultables. Voir [le guide des réceptions partielles](PARTIAL_RECEIPTS.md).

## Retours et remboursements

Depuis Historique des ventes, ouvrir Retours / remboursements. Les retours vont en quarantaine ; le pharmacien les traite depuis Quarantaine. Les règlements espèces sont liés à une caisse ouverte, les cartes à une confirmation externe. Voir [RETURNS_REFUNDS.md](RETURNS_REFUNDS.md). Le sélecteur français/arabe est disponible à la connexion et dans l’application.
