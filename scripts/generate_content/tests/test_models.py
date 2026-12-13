"""Tests du modèle Pydantic du contenu.

On part de l'exemple de référence (1789, décision #10), le même fichier que
les tests TypeScript insèrent dans SQLite : s'il passe des deux côtés, Python
et TypeScript sont d'accord sur le format.
"""

from __future__ import annotations

import copy
import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from models import Card, ContentBundle, Story, StorySegment, count_words

FIXTURE = Path(__file__).resolve().parents[3] / "src" / "content" / "__fixtures__" / "exemple-1789.json"


@pytest.fixture
def data() -> dict:
    """Une copie fraîche de l'exemple, qu'on peut abîmer dans chaque test."""
    return json.loads(FIXTURE.read_text(encoding="utf-8"))


@pytest.fixture
def story(data: dict) -> dict:
    return data["stories"][0]


@pytest.fixture
def card(data: dict) -> dict:
    return data["cards"][0]


# --- l'exemple de référence ----------------------------------------------------


def test_exemple_de_reference_valide(data: dict) -> None:
    bundle = ContentBundle.model_validate(data)
    assert bundle.stories[0].title == "L'été où tout a basculé"
    assert bundle.cards[2].story_id == "histoire-001"
    assert [s.card_id for s in bundle.stories[0].segments] == [c.id for c in bundle.cards]


def test_aller_retour_json_identique(data: dict) -> None:
    """Valider puis réécrire ne change rien : le script n'abîme pas le JSON relu."""
    stories, cards = ContentBundle.model_validate(data).to_json_files()
    assert stories == data["stories"]
    assert cards == data["cards"]


def test_noms_python_ou_json(card: dict) -> None:
    """Le JSON parle camelCase (storyId), le code Python snake_case (story_id) : les deux marchent."""
    assert Card.model_validate(card).story_id == "histoire-001"
    by_name = Card(
        id=card["id"], story_id=card["storyId"], question="Q ?", answer="R", distractors=["a", "b", "c"]
    )
    assert by_name.model_dump(by_alias=True)["storyId"] == "histoire-001"


def test_compte_des_mots() -> None:
    assert count_words("la **Déclaration** de l'homme") == 4


# --- règles d'un récit (#10) -------------------------------------------------------


def test_theme_inconnu_refuse(story: dict) -> None:
    with pytest.raises(ValidationError, match="theme"):
        Story.model_validate({**story, "theme": "actu"})


@pytest.mark.parametrize("bad_id", ["histoire-1", "histoire-0001", "Histoire-001", "histoire-001-1"])
def test_format_id_recit(story: dict, bad_id: str) -> None:
    with pytest.raises(ValidationError):
        Story.model_validate({**story, "id": bad_id})


def test_id_et_theme_coherents(story: dict) -> None:
    with pytest.raises(ValidationError, match="thème"):
        Story.model_validate({**story, "theme": "geo"})


def test_order_commence_a_1(story: dict) -> None:
    with pytest.raises(ValidationError):
        Story.model_validate({**story, "order": 0})


def test_entre_3_et_5_passages(story: dict) -> None:
    with pytest.raises(ValidationError, match="at least 3"):
        Story.model_validate({**story, "segments": story["segments"][:2]})
    six = [{**story["segments"][0], "cardId": f"histoire-001-{i}"} for i in range(1, 7)]
    with pytest.raises(ValidationError, match="at most 5"):
        Story.model_validate({**story, "segments": six})


@pytest.mark.parametrize("text", ["Aucun gras ici.", "Deux **notions** en **gras**."])
def test_exactement_un_gras_par_passage(text: str) -> None:
    with pytest.raises(ValidationError, match="exactement une notion"):
        StorySegment.model_validate({"text": text, "cardId": "histoire-001-1"})


def test_deux_passages_meme_carte(story: dict) -> None:
    segments = copy.deepcopy(story["segments"])
    segments[1]["cardId"] = segments[0]["cardId"]
    with pytest.raises(ValidationError, match="même carte"):
        Story.model_validate({**story, "segments": segments})


def test_carte_d_un_autre_recit(story: dict) -> None:
    segments = copy.deepcopy(story["segments"])
    segments[0]["cardId"] = "histoire-002-1"
    with pytest.raises(ValidationError, match="n'appartient pas"):
        Story.model_validate({**story, "segments": segments})


def test_longueur_du_recit(story: dict) -> None:
    # L'exemple fait 158 mots : on le rallonge au-delà de 250, puis on le raccourcit sous 150.
    with pytest.raises(ValidationError, match="récit de .* mots"):
        Story.model_validate({**story, "outro": "mot " * 150})
    with pytest.raises(ValidationError, match="récit de .* mots"):
        Story.model_validate({**story, "outro": "Fin."})


@pytest.mark.parametrize("title", ["Révolution", "Un titre beaucoup trop long pour un récit"])
def test_titre_de_2_a_6_mots(story: dict, title: str) -> None:
    with pytest.raises(ValidationError, match="titre"):
        Story.model_validate({**story, "title": title})


def test_champ_inconnu_refuse(story: dict) -> None:
    """Une faute de frappe (« segment » au lieu de « segments ») doit sauter aux yeux."""
    with pytest.raises(ValidationError, match="extra"):
        Story.model_validate({**story, "body": "ancien format"})


def test_texte_vide_refuse(story: dict) -> None:
    with pytest.raises(ValidationError):
        Story.model_validate({**story, "outro": "   "})


# --- règles d'une carte (#5, #11) ---------------------------------------------------


def test_exactement_3_distracteurs(card: dict) -> None:
    with pytest.raises(ValidationError):
        Card.model_validate({**card, "distractors": ["a", "b"]})
    with pytest.raises(ValidationError):
        Card.model_validate({**card, "distractors": ["a", "b", "c", "d"]})


def test_distracteurs_distincts_de_la_reponse(card: dict) -> None:
    with pytest.raises(ValidationError, match="distincts"):
        Card.model_validate({**card, "distractors": ["les états généraux", "b", "c"]})
    with pytest.raises(ValidationError, match="distincts"):
        Card.model_validate({**card, "distractors": ["a", "a", "c"]})


def test_id_carte_coherent_avec_son_recit(card: dict) -> None:
    with pytest.raises(ValidationError, match="ne correspond pas"):
        Card.model_validate({**card, "id": "histoire-002-1"})


def test_retired_par_defaut_faux(card: dict) -> None:
    assert Card.model_validate(card).retired is False
    assert Card.model_validate({**card, "retired": True}).retired is True


# --- règles qui croisent récits et cartes -------------------------------------------


def test_id_en_double(data: dict) -> None:
    data["cards"].append(copy.deepcopy(data["cards"][0]))
    with pytest.raises(ValidationError, match="en double"):
        ContentBundle.model_validate(data)


def test_meme_order_dans_un_theme(data: dict) -> None:
    other = copy.deepcopy(data["stories"][0])
    other["id"] = "histoire-002"
    for i, seg in enumerate(other["segments"], start=1):
        seg["cardId"] = f"histoire-002-{i}"
    data["stories"].append(other)
    data["cards"] += [{**c, "id": c["id"].replace("-001-", "-002-"), "storyId": "histoire-002"} for c in data["cards"]]
    with pytest.raises(ValidationError, match="même order"):
        ContentBundle.model_validate(data)
    other["order"] = 2
    ContentBundle.model_validate(data)  # avec un order différent, ça passe


def test_carte_vers_recit_inconnu(data: dict) -> None:
    data["stories"] = []
    with pytest.raises(ValidationError, match="récit inconnu"):
        ContentBundle.model_validate(data)


def test_passage_vers_carte_inconnue(data: dict) -> None:
    data["cards"].pop()
    with pytest.raises(ValidationError, match="carte inconnue"):
        ContentBundle.model_validate(data)


def test_carte_active_sans_passage(data: dict) -> None:
    data["cards"].append({**data["cards"][0], "id": "histoire-001-5"})
    with pytest.raises(ValidationError, match="aucun passage"):
        ContentBundle.model_validate(data)
    data["cards"][-1]["retired"] = True
    ContentBundle.model_validate(data)  # retirée, elle a le droit de ne plus avoir de passage


# --- le contenu réellement embarqué dans l'app -----------------------------------

CONTENT_DIR = FIXTURE.parents[1]


def test_contenu_embarque_valide() -> None:
    """stories.json + cards.json (ce que l'app recopie dans SQLite) respectent toutes les règles."""
    data = {
        "stories": json.loads((CONTENT_DIR / "stories.json").read_text(encoding="utf-8")),
        "cards": json.loads((CONTENT_DIR / "cards.json").read_text(encoding="utf-8")),
    }
    bundle = ContentBundle.model_validate(data)
    assert bundle.stories, "le contenu embarqué ne doit pas être vide"
