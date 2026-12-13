"""Fait trouver models.py aux tests, sans installer le dossier comme un paquet."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
