# DIGI’PRO — publication GitHub Pages

Le site public est une version statique HTML/CSS/JavaScript du site vitrine. GitHub Pages ne peut pas exécuter Flask/Python : la version statique est donc publiée à partir de `index.html` et `assets/`.

URL attendue : https://archange22.github.io/Python/

Le workflow `.github/workflows/deploy-pages.yml` publie uniquement le site, sans exposer le contenu de `corbeille/`.

Après le premier déploiement, vérifier dans Settings → Pages que la source est réglée sur GitHub Actions si GitHub le demande. Le workflow peut ensuite publier automatiquement chaque mise à jour de `index.html` ou `assets/`.

Le bouton de contact utilise actuellement un lien e-mail de démonstration. Remplacer l’adresse dans `index.html` par une adresse professionnelle confirmée avant diffusion publique.
