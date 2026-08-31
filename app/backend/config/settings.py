"""
Configuration Django du backend GTSRB.

Équivalent fonctionnel de application.yml / application-dev.yml (Spring Boot) :
mêmes variables d'environnement, mêmes valeurs par défaut.
"""

import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent

# Charge app/backend/.env s'il existe (développement local uniquement).
# override=False par défaut : une variable déjà présente dans l'environnement
# (Docker, Render, CI) n'est jamais écrasée par le fichier .env.
load_dotenv(BASE_DIR / ".env")


def _env_bool(name: str, default: bool) -> bool:
    value = os.environ.get(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _env_list(name: str, default: list[str]) -> list[str]:
    value = os.environ.get(name)
    if not value:
        return default
    return [item.strip() for item in value.split(",") if item.strip()]


SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "dev-secret-key-not-for-production")
DEBUG = _env_bool("DJANGO_DEBUG", False)
ALLOWED_HOSTS = _env_list("DJANGO_ALLOWED_HOSTS", ["*"])

INSTALLED_APPS = [
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.staticfiles",
    "rest_framework",
    "corsheaders",
    "drf_spectacular",
    "predictions",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.security.SecurityMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {"context_processors": []},
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# ---------------------------------------------------------------- base de données
# DB_URL au format postgresql://utilisateur:motdepasse@hote:port/base
_db_url = os.environ.get("DB_URL", "postgresql://gtsrb:gtsrb@localhost:5432/gtsrb")


def _parse_db_url(url: str) -> dict:
    from urllib.parse import urlparse

    parsed = urlparse(url)
    return {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": (parsed.path or "/gtsrb").lstrip("/"),
        "USER": parsed.username or "gtsrb",
        "PASSWORD": parsed.password or "gtsrb",
        "HOST": parsed.hostname or "localhost",
        "PORT": str(parsed.port or 5432),
    }


DATABASES = {"default": _parse_db_url(_db_url)}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# Pas d'authentification/session : l'API est publique, comme côté Spring Boot.
AUTH_PASSWORD_VALIDATORS = []

LANGUAGE_CODE = "fr-fr"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"

# ---------------------------------------------------------------- CORS
# Équivalent de config/CorsConfig.java : GET, POST, OPTIONS uniquement, sur /api/**.
CORS_ALLOWED_ORIGINS = _env_list("CORS_ORIGINS", ["http://localhost:4200", "http://localhost:5173"])
CORS_ALLOW_METHODS = ["GET", "POST", "OPTIONS"]
CORS_ALLOW_HEADERS = [
    "accept",
    "accept-encoding",
    "authorization",
    "content-type",
    "dnt",
    "origin",
    "user-agent",
    "x-csrftoken",
    "x-requested-with",
]
CORS_URLS_REGEX = r"^/api/.*$"
CORS_ALLOW_CREDENTIALS = False

# ---------------------------------------------------------------- Django REST Framework
REST_FRAMEWORK = {
    "EXCEPTION_HANDLER": "predictions.exceptions.api_exception_handler",
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": [
        "rest_framework.parsers.JSONParser",
        "rest_framework.parsers.MultiPartParser",
        "rest_framework.parsers.FormParser",
    ],
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    # API entièrement publique/anonyme, comme côté Spring Boot : pas
    # d'authentification, pas de session — évite aussi toute dépendance à
    # django.contrib.auth (non installé, voir INSTALLED_APPS ci-dessus).
    "DEFAULT_AUTHENTICATION_CLASSES": [],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.AllowAny"],
}

SPECTACULAR_SETTINGS = {
    "TITLE": "API de reconnaissance de panneaux",
    "DESCRIPTION": "Backend GTSRB — historique, statistiques et relais vers le service de prédiction.",
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
}

# ---------------------------------------------------------------- limites d'upload
# Équivalent de spring.servlet.multipart.max-file-size: 5MB / max-request-size: 6MB.
MAX_UPLOAD_BYTES = 5 * 1024 * 1024
DATA_UPLOAD_MAX_MEMORY_SIZE = 6 * 1024 * 1024
FILE_UPLOAD_MAX_MEMORY_SIZE = 6 * 1024 * 1024

# ---------------------------------------------------------------- service de prédiction (FastAPI)
PREDICTION_API_URL = os.environ.get("PREDICTION_API_URL", "http://localhost:8000")
PREDICTION_API_KEY = os.environ.get("PREDICTION_API_KEY", "")
# Équivalent Feign : connect-timeout 2000ms, read-timeout 10000ms.
PREDICTION_API_CONNECT_TIMEOUT = 2.0
PREDICTION_API_READ_TIMEOUT = 10.0

# ---------------------------------------------------------------- coupe-circuit (Resilience4j → maison)
CIRCUIT_BREAKER_SLIDING_WINDOW_SIZE = 20
CIRCUIT_BREAKER_FAILURE_RATE_THRESHOLD = 0.60
CIRCUIT_BREAKER_WAIT_DURATION_OPEN_STATE = 15.0
CIRCUIT_BREAKER_PERMITTED_CALLS_HALF_OPEN = 3

# Ne jamais exposer de trace ni de message d'exception brut (équivalent
# server.error.include-message/include-stacktrace: never).
if DEBUG:
    pass  # en dev, Django affiche ses propres pages d'erreur détaillées — normal.
