"""Journalisation structurée, en JSON pour être exploitable par un agrégateur."""

import json
import logging
import sys
from datetime import datetime, timezone


class JsonFormatter(logging.Formatter):
    """Formate chaque enregistrement en une ligne JSON."""

    def format(self, record: logging.LogRecord) -> str:
        charge = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }

        # Champs additionnels passés via logger.info(..., extra={"contexte": {...}})
        contexte = getattr(record, "contexte", None)
        if contexte:
            charge["contexte"] = contexte

        if record.exc_info:
            charge["exception"] = self.formatException(record.exc_info)

        return json.dumps(charge, ensure_ascii=False)


def configure_logging(level: str = "INFO") -> None:
    """Installe le formateur JSON sur la sortie standard."""
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(JsonFormatter())

    racine = logging.getLogger()
    racine.handlers = [handler]
    racine.setLevel(level.upper())

    # Uvicorn installe ses propres handlers : on les fait passer par le nôtre.
    for nom in ("uvicorn", "uvicorn.access", "uvicorn.error"):
        journal = logging.getLogger(nom)
        journal.handlers = []
        journal.propagate = True
