import os

os.environ.setdefault("DB_URL", "postgresql://gtsrb:gtsrb@localhost:5432/test_gtsrb")
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
