"""Modèle du contenu de Culture G, côté Python (Pydantic).

C'est le jumeau de src/types/content.ts : même forme de JSON, mêmes noms de
champs (en camelCase dans le JSON, en snake_case dans le code Python). Le
script de génération s'en servira pour :
  1. décrire à l'IA le JSON attendu (sortie structurée, décision #9) ;
  2. refuser tout ce qui ne respecte pas les règles AVANT d'écrire dans
     src/content/ (format d'un récit #10, distracteurs #5, id stables #11).

Pydantic, en deux mots : on déclare une classe avec des champs typés, et
`Story.model_validate(donnees)` vérifie les types ET les règles qu'on ajoute
(validateurs). Si quelque chose cloche, il lève une ValidationError qui dit
exactement quel champ pose problème.
"""

from __future__ import annotations

import re
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator
from pydantic.alias_generators import to_camel

Theme = Literal["histoire", "geo", "sciences", "arts"]
THEMES: tuple[Theme, ...] = ("histoire", "geo", "sciences", "arts")

STORY_ID_PATTERN = r"^(histoire|geo|sciences|arts)-\d{3}$"
CARD_ID_PATTERN = r"^(histoire|geo|sciences|arts)-\d{3}-\d+$"

MIN_SEGMENTS, MAX_SEGMENTS = 3, 5
MIN_WORDS, MAX_WORDS = 150, 250
MIN_TITLE_WORDS, MAX_TITLE_WORDS = 2, 6
DISTRACTOR_COUNT = 3

# Texte non vide, espaces de début et de fin retirés.
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
StoryId = Annotated[str, StringConstraints(pattern=STORY_ID_PATTERN)]
CardId = Annotated[str, StringConstraints(pattern=CARD_ID_PATTERN)]

BOLD = re.compile(r"\*\*(.+?)\*\*")


def count_words(text: str) -> int:
    """Nombre de mots, en ignorant les ** du gras. « l'arbitraire » compte pour un."""
    return len(text.replace("**", "").split())


class ContentModel(BaseModel):
    """Base commune : camelCase dans le JSON, champ inconnu = erreur."""

    model_config = ConfigDict(
        alias_generator=to_camel,  # story_id <-> "storyId"
        populate_by_name=True,  # on peut aussi construire avec story_id=...
        extra="forbid",  # une faute de frappe dans un nom de champ ne passe pas
        frozen=True,  # objets non modifiables une fois validés
    )


class StorySegment(ContentModel):
    """Un passage : une notion en **gras**, testée par la carte card_id."""

    text: Text
    card_id: CardId

    @model_validator(mode="after")
    def exactly_one_bold(self) -> StorySegment:
        bold = BOLD.findall(self.text)
        if len(bold) != 1:
            raise ValueError(
                f"un passage doit avoir exactement une notion en **gras** (trouvé {len(bold)})"
            )
        return self


class Story(ContentModel):
    """Un mini-récit (#10)."""

    id: StoryId
    theme: Theme
    order: int = Field(ge=1)
    title: Text
    segments: list[StorySegment] = Field(min_length=MIN_SEGMENTS, max_length=MAX_SEGMENTS)
    outro: Text
    retired: bool = False

    @model_validator(mode="after")
    def check_rules(self) -> Story:
        if not self.id.startswith(f"{self.theme}-"):
            raise ValueError(f"l'id {self.id} ne commence pas par le thème {self.theme}")

        title_words = count_words(self.title)
        if not MIN_TITLE_WORDS <= title_words <= MAX_TITLE_WORDS:
            raise ValueError(
                f"titre de {title_words} mots (attendu {MIN_TITLE_WORDS} à {MAX_TITLE_WORDS})"
            )

        card_ids = [s.card_id for s in self.segments]
        if len(set(card_ids)) != len(card_ids):
            raise ValueError("deux passages pointent vers la même carte")
        for card_id in card_ids:
            if not card_id.startswith(f"{self.id}-"):
                raise ValueError(f"la carte {card_id} n'appartient pas au récit {self.id}")

        words = sum(count_words(s.text) for s in self.segments) + count_words(self.outro)
        if not MIN_WORDS <= words <= MAX_WORDS:
            raise ValueError(f"récit de {words} mots (attendu {MIN_WORDS} à {MAX_WORDS})")
        return self


class Card(ContentModel):
    """Une carte de révision, rattachée au récit qui l'introduit."""

    id: CardId
    story_id: StoryId
    question: Text
    answer: Text
    distractors: list[Text] = Field(min_length=DISTRACTOR_COUNT, max_length=DISTRACTOR_COUNT)
    explanation: Text | None = None
    retired: bool = False

    @model_validator(mode="after")
    def check_rules(self) -> Card:
        if not self.id.startswith(f"{self.story_id}-"):
            raise ValueError(f"l'id {self.id} ne correspond pas au récit {self.story_id}")

        # Comparaison sans tenir compte des majuscules : « Le 14 juillet » == « le 14 juillet ».
        options = [self.answer.casefold(), *(d.casefold() for d in self.distractors)]
        if len(set(options)) != len(options):
            raise ValueError("les distracteurs doivent être distincts entre eux et de la réponse")
        return self


class ContentBundle(ContentModel):
    """Tout le contenu d'un coup (= stories.json + cards.json) : règles qui croisent récits et cartes."""

    stories: list[Story]
    cards: list[Card]

    @model_validator(mode="after")
    def check_links(self) -> ContentBundle:
        story_ids = [s.id for s in self.stories]
        card_ids = [c.id for c in self.cards]
        for kind, ids in (("récit", story_ids), ("carte", card_ids)):
            duplicates = sorted({i for i in ids if ids.count(i) > 1})
            if duplicates:
                raise ValueError(f"id de {kind} en double : {', '.join(duplicates)}")

        orders = [(s.theme, s.order) for s in self.stories]
        if len(set(orders)) != len(orders):
            raise ValueError("deux récits d'un même thème ont le même order")

        cards_by_id = {c.id: c for c in self.cards}
        stories_by_id = {s.id: s for s in self.stories}

        for card in self.cards:
            if card.story_id not in stories_by_id:
                raise ValueError(f"la carte {card.id} pointe vers un récit inconnu ({card.story_id})")

        for story in self.stories:
            for segment in story.segments:
                if segment.card_id not in cards_by_id:
                    raise ValueError(
                        f"le récit {story.id} pointe vers une carte inconnue ({segment.card_id})"
                    )
            # Une carte active doit être présentée par un passage de son récit,
            # sinon elle ne serait jamais introduite (#4 : nouvelles cartes via un récit).
            in_segments = {s.card_id for s in story.segments}
            for card in self.cards:
                if card.story_id == story.id and not card.retired and card.id not in in_segments:
                    raise ValueError(f"la carte {card.id} n'apparaît dans aucun passage de {story.id}")
        return self

    def to_json_files(self) -> tuple[list[dict], list[dict]]:
        """Contenu prêt à écrire dans stories.json et cards.json (camelCase, sans les champs vides)."""
        dump = {"by_alias": True, "exclude_defaults": True, "exclude_none": True}
        return (
            [s.model_dump(**dump) for s in self.stories],
            [c.model_dump(**dump) for c in self.cards],
        )
