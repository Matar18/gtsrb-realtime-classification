from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from predictions.views import HealthView

urlpatterns = [
    path("api/v1/", include("predictions.urls")),
    path("actuator/health", HealthView.as_view(), name="health"),
    path("health/", HealthView.as_view(), name="health-alias"),
    # Documentation API — équivalent de springdoc-openapi (swagger-ui.html / v3/api-docs).
    path("v3/api-docs", SpectacularAPIView.as_view(), name="schema"),
    path("swagger-ui.html", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
]
