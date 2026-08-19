"""Contrôle d'accès entre services.

Le service n'est pas exposé publiquement : seul le backend Spring Boot
l'appelle. Une clé partagée suffit donc à empêcher un appel direct depuis
l'extérieur. Si aucune clé n'est configurée, le contrôle est désactivé — le
mode attendu en développement.
"""

from fastapi import Depends, HTTPException, status
from fastapi.security import APIKeyHeader

from app.core.config import Settings, get_settings

en_tete_cle = APIKeyHeader(name="X-API-Key", auto_error=False)


async def require_api_key(
    cle_fournie: str | None = Depends(en_tete_cle),
    settings: Settings = Depends(get_settings),
) -> None:
    """Vérifie la clé d'API lorsqu'une clé est configurée."""
    # « not » plutôt que « is None » : une chaîne vide vaut absence de clé. La
    # configuration normalise déjà '' en None, mais ce garde est la dernière
    # ligne avant un 401 systématique — il ne coûte rien de le rendre sûr par
    # lui-même.
    if not settings.api_key:
        return

    if cle_fournie != settings.api_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "invalid_api_key", "message": "Clé d'API absente ou invalide."},
        )
