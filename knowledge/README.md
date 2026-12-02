# Entretien du corpus documentaire Sun

- Ajouter des fiches Markdown pédagogiques rédigées ou synthétisées avec attribution et licences.
- Séparer les nouvelles notions des cours existants pour éviter les collisions de recherche.
- Utiliser des titres de section `##` et des paragraphes explicatifs complets.
- Ajouter chaque chemin à `sun-brain.js`, au tableau de documents des tests et au cache statique `sw.js`.
- Ajouter un test de non-régression qui vérifie la bonne fiche retournée.
- Ne jamais entraîner le modèle sur des conversations privées, noms, identifiants ou secrets.
- Le moteur actuel indexe le Markdown ; les PDF binaires nécessitent une extraction textuelle contrôlée avant intégration.
- Vérifier les sources et licences avant toute redistribution.


## Sécurité des imports PDF

Les aperçus d'extraction sont placés dans `knowledge/staging/`, dossier local ignoré par Git. Une validation manuelle (`--approve`) ne publie pas le document. L'ajout au catalogue partagé et au site public exige aussi `--publish-public`. Cette option ne doit être utilisée que pour un document dont la redistribution est explicitement autorisée. Les documents personnels ne doivent pas être copiés dans le dépôt public.

Les PDF scannés sans couche texte ne sont pas indexés. La détection automatique de marqueurs sensibles est une précaution supplémentaire, pas une garantie d'absence de données personnelles.


## Contrôles de cohérence du registre

Le navigateur et le Service Worker appliquent les mêmes garde-fous structurels aux imports publiables : les licences génériques ou placeholders, les domaines de démonstration, les dates calendaires impossibles et les états d'extraction autres que l'extraction PDF textuelle actuellement prise en charge sont refusés. Ces contrôles empêchent les métadonnées manifestement incomplètes d'entrer dans l'index ou le cache ; ils ne remplacent jamais la vérification humaine de la licence et du droit de redistribution.


## Import local Markdown et TXT

Sun Brain peut préparer des fichiers .md, .markdown et .txt sélectionnés explicitement dans l'interface. La préparation est limitée à 5 fichiers, 512 Kio par fichier et 2 Mio par sélection. L'encodage accepté est UTF-8 strict ; les fichiers vides, binaires, trop volumineux, illisibles ou contenant des marqueurs possibles d'e-mail, de téléphone, de secret ou de transcription de conversation sont refusés.

Les passages restent en mémoire vive pendant la session. Ils ne sont pas écrits dans knowledge/catalog.json, dans localStorage ou dans le cache du Service Worker, et ne sont pas envoyés au réseau. L'indexation exige une confirmation humaine après examen de chaque aperçu. Cette détection automatique est une précaution, pas une garantie d'absence de données personnelles : l'utilisateur doit contrôler le contenu et les droits d'utilisation. Un rechargement de la page retire les documents temporaires.

Cet import local ne vaut pas approbation pour publication. Un document destiné au corpus partagé doit suivre une procédure distincte de provenance, de licence et de validation.


## Import local HTML

L'import local accepte aussi les fichiers .html et .htm (limites identiques à Markdown/TXT). L'extraction utilise un tokenizer JavaScript sans DOMParser, sans chargement de ressources et sans requête réseau. Les scripts, styles, modèles, SVG, médias intégrés, formulaires, iframes, commentaires et éléments portant hidden, aria-hidden=true ou un style inline display:none/visibility:hidden sont exclus ; les titres et blocs de texte sont conservés autant que possible.

Les marqueurs structurels courants d'exports de conversation et les transcriptions visibles sont refusés. Cette détection reste heuristique : elle ne garantit pas qu'un HTML ne contient aucune donnée privée. Les fichiers HTML doivent être sélectionnés explicitement, examinés avant indexation et ne doivent jamais provenir d'un export de conversations. L'index reste temporaire en mémoire et n'est pas publié dans le registre documentaire.
