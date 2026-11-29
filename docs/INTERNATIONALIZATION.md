# Interface français / arabe

Le sélecteur de langue est disponible à la connexion et dans l’application. Le choix est conservé dans le navigateur. La navigation, les libellés des écrans et formulaires, les placeholders, les libellés accessibles et les messages usuels sont traduits à partir de `apps/admin-web/src/ar.json`.

Le mode arabe active `dir=rtl`, les formats de date/nombre arabes et une police adaptée. Les adresses e-mail et les nombres saisis restent orientés de gauche à droite. Les données métier saisies (produits, fournisseurs, motifs, noms de caisse) et les identifiants techniques ne sont pas traduits ni modifiés. Les messages techniques non catalogués sont présentés avec une erreur arabe adaptée au statut, sans détails internes.

Changer de langue ne réinitialise pas les composants : un panier en cours reste conservé. Ce comportement et les principaux écrans ont été vérifiés dans Edge, avec captures du tableau de bord et de la caisse. Les contrôles de date natifs peuvent conserver le format de l’environnement du navigateur. Une relecture linguistique professionnelle reste à faire avant utilisation réelle.
