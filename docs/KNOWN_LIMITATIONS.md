# Limites connues et périmètre non terminé

Cette livraison est un MVP de développement démontrable, pas le produit commercial complet décrit dans le cahier des charges.

- Aucune validation métier, réglementaire, fiscale, clinique ou de protection des données réalisée. Les prix et produits sont fictifs.
- Cloud démontré sur la machine locale : transport, journal immuable et reprise testés. Pas de déploiement externe, provisioning SaaS, projection de stock cloud, catalogue descendant ou restauration depuis le cloud.
- Interface français/arabe et RTL implémentés et testés ; noms métier et codes techniques conservés. Relecture linguistique professionnelle restante.
- Réceptions partielles et reliquats intégrés ; pas d’annulation de commande, de retour fournisseur, de facture fournisseur ni de rapprochement comptable. L’API accepte plusieurs lots par article, le formulaire un seul par réception.
- Retours partiels, quarantaine, décision pharmacien et règlements de remboursements intégrés. Pas de libération partielle d’une ligne, de retour fournisseur ni de remboursement bancaire automatique ; la carte est une confirmation externe.
- Tickets simples configurés via nom/adresse/téléphone. Pas de facture fiscale numérotée conforme, taxes détaillées, avoir légal, modèle de ticket personnalisable ou preuve d’impression matérielle.
- Ouverture/clôture, comptage, écarts et apports/retraits justifiés intégrés. Restent : rapprochement bancaire, tiroir-caisse matériel, vente mise en attente et clôture fiscale homologuée.
- Code-barres de produit + FEFO : sélection automatique explicite et conservée. Pas de lecture GS1/lot encodé, pas de catalogue officiel.
- Recherche et pagination du catalogue disponibles. Stocks limités à 1 000 lots, historiques à 200 entrées ; pagination avancée et export CSV non implémentés.
- Catégories lues depuis le seed ; gestion autonome, import contrôlé et mises à jour tarifaires externes à développer.
- Rapports : ventes nettes des retours enregistrés, brut/retours séparés, produits, alertes et période. Vue révisée des ventes de la période, pas un journal des flux comptables. Pas de marges ni de comptabilité.
- Gestion d’équipe : création, activation/désactivation, rôles fixes. Pas de changement/récupération de mot de passe ni éditeur fin des permissions.
- Contrôle d’ordonnance : rôle pharmacien + référence obligatoire ; vérification humaine de l’ordonnance et de l’habilitation hors logiciel.
- Mode local : serveur et LAN obligatoires. Pas de ventes autonomes sur un poste séparé du serveur local.
- Synchronisation : reprise toutes les 15 secondes, pas encore de backoff exponentiel ni écran de résolution des conflits. Un conflit bloque le lot jusqu’à investigation ; il n’est jamais écrasé.
- Les politiques multi-pharmacies sont appliquées par le backend, sans PostgreSQL RLS.
- Tests de concurrence ciblés réussis ; pas de test de charge, de panne électrique pendant commit ni d’audit de sécurité indépendant.
- Dockerfile, Compose applicatif, passerelle HTTPS et bootstrap fournis. Compose validé syntaxiquement ; moteur Docker indisponible, image et services non exécutés. GitHub Actions non exécuté dans son environnement.
- Déploiement conteneur préparé avec redémarrage, contrôle de santé et sauvegardes chiffrées ; installation cible, certificats LAN, stockage externe, planification et supervision restent à configurer. Service Windows natif et distribution signée non fournis.

Les critères exécutés et ceux restant à confirmer sont recensés dans TESTING.md et PROGRESS.md.

Blocage observé sur cette machine : le lancement du build Electron est refusé par Windows Device Guard, code 4551. Le build existe ; son exécution n’est pas validée.
