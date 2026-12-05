# SUN V1 — modèle entraîné

Ce dossier ne contient pas de poids non entraînés. Après l'entraînement Colab, l'évaluation et l'export ONNX int8, placer ici :
- sun-int8.onnx
- sun-model.json
- tokenizer.json
- index.json
- evaluation.json

Le champ `file` de `sun-model.json` doit correspondre exactement au nom du fichier ONNX. Ne publie pas un modèle qui n'a pas passé les tests ONNX et les essais sur Android.