# Sécurité du MVP

## Contrôles présents

- Mots de passe bcrypt coût 12 ; mot de passe seed aléatoire défini localement.
- Jeton de session aléatoire 256 bits, seul son SHA-256 est conservé en base, expiration huit heures, cookie HttpOnly/SameSite Strict.
- Révocation au logout et désactivation de compte.
- Contrôle RBAC backend, validation Zod stricte des mutations critiques, requêtes Prisma paramétrées.
- En-tête CSRF spécifique pour les mutations et liste CORS explicite.
- Limitation en mémoire des tentatives de connexion (10 par IP/pharmacie/e-mail, fenêtre 15 minutes).
- Isolation applicative par pharmacie, contrôles des références, tests d’accès interpharmacies.
- Transactions, verrous, idempotence, contraintes SQL, mouvements et audit des écritures métier.
- Secrets hors Git, aucun secret cloud dans le bundle frontend.
- Electron : sandbox, isolation de contexte, pas de Node dans le renderer, pas de popup ni navigation hors origine, permissions refusées par défaut.
- Serveurs en boucle locale par défaut. Écoute interne conteneur configurable ; seule la passerelle HTTPS est publiée par la configuration de déploiement.

## Avant tout usage réel

Faire réaliser une revue métier, réglementaire, sécurité et exploitation. Aucune conformité à la loi 17-04, à la loi 09-08, au dispositif des prix réglementés ou aux obligations fiscales n’est attestée. Aucun catalogue officiel, remboursement bancaire automatique, tarif officiel ou règle clinique n’est fourni.

Restent notamment : homologation des rôles professionnels, TLS et certificats LAN/cloud, gestion/rotation des secrets, réinitialisation et changement de mot de passe, MFA si retenue, durcissement OS et PostgreSQL, configuration des sauvegardes chiffrées hors machine, restauration et reprise d’activité, conservation/purge, surveillance, mises à jour signées et audit de dépendances. Le limiteur mémoire n’est pas un dispositif distribué. L’audit n’est pas encore scellé cryptographiquement ; les événements de connexion échouée ne sont pas persistés.

Le déploiement cloud actuel accepte une seule pharmacie configurée par instance et secret. Les tests vérifient le refus des autres pharmacies. Il ne s’agit pas d’un service SaaS multi-tenant prêt à héberger des clients.

Les sessions utilisent HTTP sans `Secure` uniquement sur loopback. Hors boucle locale, HTTPS et `COOKIE_SECURE=true` sont impératifs. Ne jamais désactiver la validation TLS d’Electron.

Ne partager que les fichiers versionnés : `.env`, `.runtime`, données PostgreSQL, dumps et mots de passe doivent rester privés. Les captures de cette livraison ne contiennent que des données fictives.

Une restriction d’ordonnance activée ne peut pas être retirée par modification du catalogue dans ce MVP. Les mots de passe sont limités à 72 octets pour éviter la troncature bcrypt.
