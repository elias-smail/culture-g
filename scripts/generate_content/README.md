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
