# SUN V1 — Transformer causal

Le Transformer causal de SUN V1 devient le seul moteur génératif de l'application. L'ancien MLP et l'ancien RNN sont désactivés dans le chemin de réponse. Le module de calcul vérifié et le RAG sont conservés comme outils du Transformer.

**Aucun poids entraîné n'est présent ici pour l'instant.** Il faut exécuter le notebook d'entraînement, évaluer les réponses inédites, exporter en ONNX int8 et installer les fichiers dans `model/`. Tant que ce n'est pas fait, l'application indique explicitement que le Transformer n'est pas prêt ; elle ne réactive pas le MLP/RNN.

Le code source Python et le notebook d'entraînement sont fournis dans le paquet SUN V1 livré séparément dans cette conversation.