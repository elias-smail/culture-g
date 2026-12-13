# Génération du contenu par IA (ticket #9)

> Recherche du 13 décembre 2026. Question du ticket : quelle API d'IA utiliser pour générer
> ~200 cartes et ~40 mini-récits depuis un script Python lancé en lot, pour quel coût, et
> comment obtenir un JSON garanti conforme à nos types `Card` et `Story` ?

## TL;DR

- **Recommandation : API Claude (Anthropic), modèle `claude-opus-5-5`, via la Batch API**,
  avec sortie structurée (`output_config.format` en JSON Schema, généré depuis un modèle
  Pydantic) puis validation Pydantic côté Python.
- **Coût estimé : ~1,80 $ par génération complète** (40 récits + 200 cartes) en Batch,
  ~3,50 $ sans Batch. Même en comptant 5 passes (réglage du prompt, régénérations), on reste
  **sous 10–20 $**. Sonnet 5.5 divise par deux, Haiku 5.5 par ~40, mais à ce volume le prix
  n'est pas le critère : la justesse factuelle l'est (le contenu est relu, mais moins il y a
  d'erreurs, moins la relecture coûte).
- **JSON garanti** : la sortie structurée de Claude utilise du décodage contraint (le JSON
  respecte le schéma), sauf en cas de `stop_reason` `refusal` ou `max_tokens`. Certaines
  contraintes (longueurs, 3 à 5 cartes par récit) ne sont **pas** imposées par l'API : il
  faut les vérifier en Python avec Pydantic.
- **Alternative examinée : OpenAI** (`gpt-6.2-sol`, même ordre de prix que Sonnet 5.5,
  sortie structurée + `.parse()` Pydantic dans son SDK, Batch à -50 %). Elle conviendrait
  aussi, mais ses prix n'ont pas pu être vérifiés sur une source officielle (voir
  « Limites »).

## 1. Contexte et contraintes

Types cibles (branche `setup/squelette-expo`, `src/types/content.ts`) :

```ts
type Theme = 'histoire' | 'geo' | 'sciences' | 'arts';
interface Card  { id: string; theme: Theme; question: string; answer: string;
                  explanation?: string; storyId?: string; }
interface Story { id: string; theme: Theme; title: string; body: string; cardIds: string[]; }
// Un récit (1-2 min) relie 3 à 5 notions, donc 3 à 5 cartes.
```

Besoin : un script Python exécuté ponctuellement sur un ordinateur personnel, en français,
4 thèmes, ~200 cartes et ~40 récits, relus ensuite par un humain. Pas de contrainte de
latence : c'est un traitement par lots.

État du dépôt sur `main` : le squelette `scripts/generate_content/` existe déjà.
`requirements.txt` contient `anthropic`, et `generate.py` fixe `MODEL = "claude-sonnet-5-5"`,
prend `--theme`, `--cards 50` et `--stories 10` par thème, et prévoit en TODO
« appeler l'API par lots, demander du JSON structuré, valider (ids uniques, champs requis,
3-5 cartes par récit) ». Cette recherche confirme cette direction et précise comment la
mettre en œuvre (voir § 5 pour le choix Sonnet ou Opus).

## 2. Comparaison des API

### Prix par million de tokens (MTok)

| Modèle | Entrée | Sortie | Entrée Batch | Sortie Batch | Source |
|---|---|---|---|---|---|
| Claude Opus 5.5 (`claude-opus-5-5`) | 4 $ | 20 $ | 2 $ | 10 $ | officielle [1] |
| Claude Sonnet 5.5 (`claude-sonnet-5-5`) | 2 $ | 10 $ | 1 $ | 5 $ | officielle [1] |
| Claude Haiku 5.5 (`claude-haiku-5-5`, prompt ≤ 100k tokens) | 0,10 $ | 0,50 $ | 0,05 $ | 0,25 $ | officielle [1] |
| OpenAI `gpt-6.2-sol` | 2 $ | 10 $ | 1 $ | 5 $ | **non officielle** [6] |
| OpenAI `gpt-6-luna` | 0,10 $ | 0,50 $ | 0,05 $ | 0,25 $ | **non officielle** [6] |

- Anthropic : la Batch API applique **-50 % sur l'entrée et la sortie** [1][3]. La plupart
  des lots finissent en moins d'une heure, 24 h maximum ; résultats disponibles 29 jours [3].
- La table de prix communautaire LiteLLM [6] donne pour les modèles Claude exactement les
  mêmes prix que la page officielle d'Anthropic, ce qui rend plausibles ses chiffres OpenAI,
  sans les garantir.

### Sortie structurée et validation Python

| | Claude (Anthropic) | OpenAI |
|---|---|---|
| Mécanisme | `output_config.format` = `{"type": "json_schema", "schema": ...}` ; décodage contraint, « always valid, no JSON parsing errors » [2] | Structured Outputs (`text_format` / `response_format`) [7] |
| Helper Pydantic | `client.messages.parse(..., output_format=MonModele)` → `response.parsed_output` validé [2] | `client.responses.parse(..., text_format=MonModele)` → `output_parsed` ; JSON invalide → erreur de validation [7] |
| Avec la Batch API | Oui (`output_config` passe dans les `params` de chaque requête du lot ; seuls `stream`, `speed`, `fallbacks`, `max_tokens: 0` sont refusés) [3]. Le helper `parse()` ne s'applique pas aux lots : on valide soi-même avec `Modele.model_validate_json()` | Oui d'après la table LiteLLM (prix « batches ») [6], non vérifié sur la doc officielle |
| SDK Python | `anthropic` 2.20.0 (10/12/2026), Python ≥ 3.10 [4] | `openai` 3.68.0 (12/12/2026), Python ≥ 3.10 [5] |

Limites du JSON Schema côté Claude [2], importantes pour nos types :

- Non supportés : `minLength`/`maxLength`, `minimum`/`maximum`, contraintes de tableau
  au-delà de `minItems` 0 ou 1, schémas récursifs, `oneOf`. **Donc « 3 à 5 cartes par
  récit » ne peut pas être imposé par l'API.** Le SDK Python déplace ces contraintes dans
  la description du champ et, avec `parse()`, les vérifie au retour [2] ; en mode Batch il
  faut appeler Pydantic soi-même.
- `additionalProperties` doit valoir `false` (Pydantic + `transform_schema()` le gèrent) [2].
- Les valeurs d'`enum` peuvent revenir avec une casse différente (« Histoire » au lieu de
  « histoire ») : comparer sans tenir compte de la casse [2]. Plus simple : ne pas demander le
  thème au modèle, le script le connaît déjà.
- Les champs requis sortent avant les optionnels [2] ; max 24 paramètres optionnels [2].
- Cas où la sortie peut ne pas respecter le schéma : `stop_reason == "refusal"` ou
  `"max_tokens"` [2] → toujours vérifier `stop_reason` avant de parser.
- Première requête avec un nouveau schéma : latence de compilation, puis cache 24 h [2].

## 3. Conception recommandée

**Une requête = un récit + ses cartes.** 40 requêtes (10 par thème), chacune renvoyant un
récit et 5 cartes → 40 récits, 200 cartes, et le lien `storyId`/`cardIds` est cohérent par
construction.

**Le modèle ne génère pas les identifiants ni le thème.** Le script les attribue (ex.
`histoire-012`, `histoire-012-c3`) puis construit les objets `Card`/`Story`. Cela évite
les doublons d'id et les incohérences de liens, et réduit le schéma.

**Éviter les doublons de notions** : passer dans le prompt de chaque requête la notion
centrale à traiter (une liste de 40 sujets établie à l'avance, éventuellement générée par
une première requête), plutôt que laisser 40 appels indépendants choisir le même sujet.

Esquisse (non exécutée, aucune clé d'API disponible pendant la recherche) :

```python
import json, anthropic
from pydantic import BaseModel, Field
from anthropic.types.message_create_params import MessageCreateParamsNonStreaming
from anthropic.types.messages.batch_create_params import Request

class CarteBrouillon(BaseModel):
    question: str
    answer: str
    explanation: str = Field(description="Une ou deux phrases de contexte.")

class RecitBrouillon(BaseModel):
    title: str
    body: str = Field(description="Récit de 1 à 2 minutes de lecture, en français.")
    cards: list[CarteBrouillon] = Field(min_length=3, max_length=5)  # vérifié par Pydantic, pas par l'API

schema = anthropic.transform_schema(RecitBrouillon)  # schéma compatible API [2]
client = anthropic.Anthropic()

batch = client.messages.batches.create(requests=[
    Request(custom_id=f"{theme}-{i:03d}", params=MessageCreateParamsNonStreaming(
        model="claude-opus-5-5",
        max_tokens=16000,
        output_config={"effort": "medium", "format": {"type": "json_schema", "schema": schema}},
        system="Tu écris du contenu de culture générale en français, exact et vérifiable…",
        messages=[{"role": "user", "content": f"Thème : {theme}. Notion centrale : {sujet}. "
                   "Écris un mini-récit qui relie 5 notions, et une carte par notion."}],
    ))
    for theme, i, sujet in plan  # plan = 40 sujets préparés à l'avance
])

# … attendre processing_status == "ended", puis :
for r in client.messages.batches.results(batch.id):  # ordre quelconque : indexer par custom_id
    if r.result.type != "succeeded":
        continue  # à relancer
    msg = r.result.message
    if msg.stop_reason != "end_turn":  # refusal / max_tokens → schéma non garanti
        continue
    texte = next(b.text for b in msg.content if b.type == "text")
    recit = RecitBrouillon.model_validate_json(texte)  # lève si 3-5 cartes non respecté
```

Points propres à Opus 5.5 (doc du SDK et migration) : la réflexion (« thinking ») ne peut
pas être désactivée, elle est facturée comme des tokens de sortie, et `effort` vaut
`medium` par défaut ; `effort: "low"` réduit le coût si la qualité tient. Pas de
`temperature` ni de pré-remplissage de réponse.

Flux de travail conseillé : régler le prompt sur 2–3 récits avec l'API standard
(`client.messages.parse`, réponse immédiate), puis lancer les 40 en Batch.

## 4. Estimation chiffrée du coût

Hypothèses (estimées, non mesurées) par requête :

- Entrée ≈ **2 000 tokens** (consignes système, exemple, schéma injecté par l'API, sujet).
- Sortie ≈ **4 000 tokens** : ≈ 1 500 tokens de JSON visible (récit de 250–350 mots +
  5 cartes) + ≈ 2 500 tokens de réflexion à effort `medium`.
- 40 requêtes → **80 000 tokens d'entrée, 160 000 tokens de sortie** par génération complète.

| Modèle | Standard | Batch (-50 %) |
|---|---|---|
| Claude Opus 5.5 | 0,32 + 3,20 = **3,52 $** | **1,76 $** |
| Claude Sonnet 5.5 | 0,16 + 1,60 = **1,76 $** | **0,88 $** |
| Claude Haiku 5.5 | 0,008 + 0,08 = **0,09 $** | **0,04 $** |
| OpenAI `gpt-6.2-sol` (prix non vérifiés) | ≈ 1,76 $ | ≈ 0,88 $ |

Avec ~5 passes (réglage du prompt, régénération des cartes refusées à la relecture), le
budget total reste **inférieur à ~10 $ en Batch sur Opus 5.5** (≈ 18 $ au pire sans Batch).
Même si la réflexion consommait le double de tokens, on resterait sous 20 $. Une passe
optionnelle de « relecture par IA » (vérifier chaque carte) doublerait environ le coût.

Pour mesurer au lieu d'estimer : `client.messages.count_tokens(...)` sur un vrai prompt,
et `response.usage` sur les premières réponses.

## 5. Recommandation

1. **Claude Opus 5.5 + Batch API + sortie structurée + Pydantic.** Le coût (quelques
   dollars) est négligeable ; on choisit le modèle le plus fiable pour limiter les erreurs
   factuelles à corriger pendant la relecture. Si l'étudiant veut réduire encore,
   Sonnet 5.5 est le repli naturel (moitié prix) ; Haiku 5.5 est quasi gratuit, mais à
   évaluer sur un échantillon avant de lui confier des faits historiques et scientifiques.
   Le squelette actuel (`MODEL = "claude-sonnet-5-5"`) est donc un choix défendable ; passer à
   `claude-opus-5-5` ne change qu'une constante et ~1 $ par génération. Le mieux : générer
   2–3 récits avec chacun et comparer à la relecture.
   Côté dépendances : épingler `anthropic>=2.20` et ajouter `pydantic` explicitement dans
   `requirements.txt`.
2. Le script attribue `id`, `theme`, `storyId` et `cardIds` ; le modèle ne produit que le
   texte.
3. Toujours vérifier `stop_reason`, valider avec Pydantic et relancer les requêtes en échec.
4. Garder la relecture humaine : la sortie structurée garantit la **forme**, pas la
   **justesse** du contenu.

Authentification sur l'ordinateur de l'étudiant : `ant auth login` (connexion par
navigateur à la Claude Console), ou à défaut une variable `ANTHROPIC_API_KEY`.

## 6. Limites de cette recherche

- **Prix OpenAI non vérifiés** sur une source officielle : `openai.com`,
  `platform.openai.com` et `developers.openai.com` étaient bloqués par le proxy réseau.
  Les chiffres viennent de la table communautaire LiteLLM [6] (source secondaire).
- **Google Gemini non évalué** : `ai.google.dev` était bloqué ; seule la version du SDK
  `google-genai` (3.9.0 sur PyPI) a été vue.
- La doc OpenAI sur Structured Outputs n'a pas pu être lue ; seule la doc des helpers du SDK
  Python (GitHub) l'a été [7].
- Aucun appel réel n'a été fait (pas de clé) : nombres de tokens et coûts sont des
  estimations ; la tokenisation du français et la longueur de la réflexion à effort
  `medium` restent à mesurer sur 2–3 requêtes.

## Sources

1. Anthropic, *Pricing* — https://platform.claude.com/docs/en/about-claude/pricing (consulté le 13/12/2026 : tableaux « Model pricing » et « Batch processing »).
2. Anthropic, *Structured outputs* — https://platform.claude.com/docs/en/build-with-claude/structured-outputs (sections Usage/Python, JSON Schema limitations, Invalid outputs, Schema complexity limits, Grammar compilation and caching).
3. Anthropic, *Batch processing* — https://platform.claude.com/docs/en/build-with-claude/batch-processing (délais, 29 jours, -50 %, fonctionnalités compatibles).
4. PyPI, `anthropic` — https://pypi.org/project/anthropic/ (2.20.0) ; source de `transform_schema` : https://github.com/anthropics/anthropic-sdk-python/blob/main/src/anthropic/lib/_parse/_transform.py
5. PyPI, `openai` — https://pypi.org/project/openai/ (3.68.0) ; README : https://github.com/openai/openai-python
6. LiteLLM, `model_prices_and_context_window.json` — https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json (**source secondaire**).
7. OpenAI, `helpers.md` du SDK Python — https://github.com/openai/openai-python/blob/main/helpers.md
