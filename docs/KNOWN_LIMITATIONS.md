# Limites connues et périmètre non terminé

Cette livraison est un MVP de développement démontrable, pas le produit commercial complet décrit dans le cahier des charges.

- Aucune validation métier, réglementaire, fiscale, clinique ou de protection des données réalisée. Les prix et produits sont fictifs.
- Cloud démontré sur la machine locale : transport, journal immuable et reprise testés. Pas de déploiement externe, provisioning SaaS, projection de stock cloud, catalogue descendant ou restauration depuis le cloud.
- Arabe partiel : navigation et RTL présents, traduction intégrale et validation linguistique restantes.
- Réceptions partielles et reliquats intégrés ; pas d’annulation de commande, de retour fournisseur, de facture fournisseur ni de rapprochement comptable. L’API accepte plusieurs lots par article, le formulaire un seul par réception.
- Annulation complète de vente : remboursement dû enregistré, stock réintégré après confirmation humaine. Pas de retour partiel, quarantaine ni remboursement bancaire automatique.
- Tickets simples configurés via nom/adresse/téléphone. Pas de facture fiscale numérotée conforme, taxes détaillées, avoir légal, modèle de ticket personnalisable ou preuve d’impression matérielle.
- Ouverture/clôture, comptage, écarts et apports/retraits justifiés intégrés. Restent : règlements des remboursements, rapprochement bancaire, tiroir-caisse matériel, vente mise en attente et clôture fiscale homologuée.
- Code-barres de produit + FEFO : sélection automatique explicite et conservée. Pas de lecture GS1/lot encodé, pas de catalogue officiel.
- Recherche et pagination du catalogue disponibles. Stocks limités à 1 000 lots, historiques à 200 entrées ; pagination avancée et export CSV non implémentés.
- Catégories lues depuis le seed ; gestion autonome, import contrôlé et mises à jour tarifaires externes à développer.
- Rapports : ventes, chiffre d’affaires, produits, alertes et période. Pas de marges, comptabilité ou statistiques avancées.
- Gestion d’équipe : création, activation/désactivation, rôles fixes. Pas de changement/récupération de mot de passe ni éditeur fin des permissions.
- Contrôle d’ordonnance : rôle pharmacien + référence obligatoire ; vérification humaine de l’ordonnance et de l’habilitation hors logiciel.
- Mode local : serveur et LAN obligatoires. Pas de ventes autonomes sur un poste séparé du serveur local.
- Synchronisation : reprise toutes les 15 secondes, pas encore de backoff exponentiel ni écran de résolution des conflits. Un conflit bloque le lot jusqu’à investigation ; il n’est jamais écrasé.
- Les politiques multi-pharmacies sont appliquées par le backend, sans PostgreSQL RLS.
- Tests de concurrence ciblés réussis ; pas de test de charge, de panne électrique pendant commit ni d’audit de sécurité indépendant.
- Docker Compose et GitHub Actions fournis, non exécutés dans leurs environnements respectifs.
- Le client Windows nécessite un serveur démarré séparément ; installation serveur en service Windows et distribution signée restent à faire.

Les critères exécutés et ceux restant à confirmer sont recensés dans TESTING.md et PROGRESS.md.

Blocage observé sur cette machine : le lancement du build Electron est refusé par Windows Device Guard, code 4551. Le build existe ; son exécution n’est pas validée.
