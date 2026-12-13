"""Génère les cartes et les mini-récits de Culture G avec l'IA.

Usage prévu :
    python generate.py --theme histoire --cards 50 --stories 10

Le script écrit dans src/content/ des fichiers JSON au format des types
TypeScript de src/types/content.ts. Rien n'est utilisé tel quel : tu relis
et corriges avant de commiter.

Ce fichier n'est qu'un squelette : la génération arrive dans une PR dédiée.
"""

from __future__ import annotations

import argparse
from pathlib import Path

THEMES = ("histoire", "geo", "sciences", "arts")
CONTENT_DIR = Path(__file__).resolve().parents[2] / "src" / "content"
MODEL = "claude-sonnet-5-5"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--theme", choices=THEMES, required=True)
    parser.add_argument("--cards", type=int, default=50, help="nombre de cartes")
    parser.add_argument("--stories", type=int, default=10, help="nombre de récits")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    # TODO (PR contenu) :
    #   1. charger le prompt de prompts/ pour le thème
    #   2. appeler l'API par lots, demander du JSON structuré
    #   3. valider (ids uniques, champs requis, 3-5 cartes par récit)
    #   4. écrire dans CONTENT_DIR
    raise SystemExit(f"Pas encore implémenté (thème demandé : {args.theme}).")


if __name__ == "__main__":
    main()
