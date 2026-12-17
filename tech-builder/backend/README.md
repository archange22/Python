# TECH BUILDER — Backend IA réel

Ce backend fournit :
- Génération d'images via ComfyUI (workflow Stable Diffusion standard).
- Analyse d'images via Ollama + modèle vision.
- Analyse de PDF, DOCX, TXT, Markdown, CSV, XLSX, Python, JavaScript, HTML, CSS et JSON via Ollama.
- Protection facultative/fortement recommandée par clé Bearer, limite de taille et CORS.

## Prérequis serveur

Un serveur Linux/PC/cloud avec Python 3.12+, ComfyUI et Ollama. Un téléphone Android seul ne suffit pas pour héberger confortablement ComfyUI et les modèles de génération : il peut utiliser le backend distant via HTTPS.

1. Installer les dépendances : `pip install -r requirements.txt`
2. Copier `.env.example` en `.env` et adapter les URLs, modèles et clé.
3. Installer dans ComfyUI un checkpoint compatible, puis renseigner exactement son nom dans `COMFYUI_CHECKPOINT`.
4. Dans Ollama, télécharger les modèles configurés, par exemple `ollama pull qwen2.5:3b` et `ollama pull llava:7b`.
5. Démarrer le backend : `uvicorn main:app --host 0.0.0.0 --port 8000`
6. Publier le backend derrière HTTPS (reverse proxy). Ne jamais exposer ComfyUI/Ollama directement à Internet.

## Vérification

- `GET /health`
- `GET /sunuxel/status`
- Documentation interactive : `/docs`

## Limites connues

- Le workflow image utilise les nœuds ComfyUI standards de Stable Diffusion. Un checkpoint différent ou des nœuds personnalisés peuvent nécessiter une adaptation.
- Les PDF scannés sans couche texte ne sont pas OCRisés dans cette version.
- Les fichiers sont traités en mémoire et ne sont pas conservés sur le serveur.
- La génération dépend fortement du GPU et de la mémoire disponibles.
- `/sunuxel/image/edit` n'est volontairement pas annoncé comme disponible : une vraie édition générative (inpainting/outpainting) nécessite un workflow dédié et un modèle adapté.
