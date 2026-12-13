# Script de génération du contenu

Script Python qui demande à l'IA de produire les cartes et les mini-récits, thème par thème. Il tourne sur ton ordi, jamais dans l'app.

```bash
cd scripts/generate_content
python -m venv .venv
source .venv/bin/activate        # Windows : .venv\Scripts\activate
pip install -r requirements.txt
export ANTHROPIC_API_KEY=...      # ne jamais commiter cette clé
python generate.py --theme histoire
```

Les prompts vont dans `prompts/`, un fichier par thème. Le résultat atterrit dans `src/content/`, et tu le relis avant de commiter.

## Le modèle du contenu (`models.py`)

`models.py` décrit avec Pydantic la forme exacte des récits et des cartes (le jumeau de `src/types/content.ts`) et vérifie les règles décidées en #5, #10 et #11 : 3 à 5 passages, une notion en gras par passage, 150 à 250 mots, 3 distracteurs, id stables cohérents entre récit et cartes, etc. Le script validera tout avec lui avant d'écrire dans `src/content/`.

Pour lancer ses tests (depuis ce dossier, venv activé) :

```bash
python -m pytest
```
