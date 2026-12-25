# SUNUXEL — Backend IA

Ce backend fournit :
- Conversation SUNUXEL via l'API OpenAI Responses.
- Analyse d'images via OpenAI Vision lorsque l'en-tête `X-OpenAI-API-Key` est fourni, avec Ollama en solution de secours.
- Analyse de PDF, DOCX, TXT, Markdown, CSV, XLSX, Python, JavaScript, HTML, CSS et JSON via OpenAI lorsque la clé est fournie, avec Ollama en solution de secours.
- Génération d'images via ComfyUI / Stable Diffusion.
- Protection optionnelle des routes par clé Bearer `SUNUXEL_API_KEY`.

## Déploiement

Prérequis : serveur Python 3.12+ avec accès sortant HTTPS à `api.openai.com`. Pour conserver la génération d'images locale, il faut aussi ComfyUI et un checkpoint compatible. Ollama reste facultatif si OpenAI est utilisé.

1. Installer : `pip install -r requirements.txt`.
2. Copier `.env.example` vers `.env` et configurer `SUNUXEL_API_KEY`, `ALLOWED_ORIGINS` et les moteurs locaux éventuels.
3. Démarrer : `uvicorn main:app --host 0.0.0.0 --port 8000`.
4. Publier derrière HTTPS. Ne jamais exposer ComfyUI ou Ollama directement sur Internet.
5. Dans SUNUXEL, ouvrir Assistant → Paramètres, saisir l'URL HTTPS du backend et la clé OpenAI, puis tester la connexion.

La clé OpenAI de l'utilisateur est transmise au backend par l'en-tête `X-OpenAI-API-Key`. Elle n'est pas inscrite dans le dépôt ni dans les variables d'environnement du serveur. L'interface la conserve seulement dans `sessionStorage` pour la session en cours. Le backend ne doit jamais journaliser cet en-tête.

## Routes

- `GET /health` : santé du backend.
- `GET /sunuxel/status` : disponibilité des moteurs locaux.
- `POST /openai/test?model=gpt-6.2-sol` : vérifie la clé et le modèle.
- `POST /openai/chat` : conversation texte.
- `POST /sunuxel/image/analyze` : analyse d'image par OpenAI Vision ou Ollama.
- `POST /files/analyze` : analyse documentaire par OpenAI ou Ollama.
- `POST /sunuxel/image/generate` : génération locale via ComfyUI.

## Limites connues

- L'API OpenAI est facturée selon le modèle et les usages du compte API. Définir des limites de dépense côté compte avant utilisation.
- Les PDF scannés sans couche texte nécessitent encore un module OCR.
- Les fichiers sont traités en mémoire et ne sont pas conservés par le backend.
- La génération d'images dépend du GPU et du checkpoint ComfyUI.
- La retouche générative `/sunuxel/image/edit` n'est pas implémentée.
- L'authentification actuelle par clé Bearer est adaptée à un prototype privé. Une application publique multi-utilisateurs devra ajouter comptes, quotas, limitation de débit et gestion de secrets côté serveur.
- Les tests GitHub vérifient la syntaxe Python/JavaScript, pas la disponibilité d'un serveur OpenAI ni une vraie génération.
