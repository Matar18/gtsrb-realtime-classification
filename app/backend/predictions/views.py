"""
Vues — équivalent de web/controller/PredictionController.java et
web/controller/TrafficSignClassController.java.
"""

from __future__ import annotations

from django.conf import settings
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .exceptions import ImageTooLargeError, MissingFileError, UnsupportedMediaTypeError
from .pagination import SpringStylePageNumberPagination
from .serializers import (
    FrameRequestSerializer,
    PredictionModelSerializer,
    PredictionSerializer,
    StatsSerializer,
    TrafficSignClassSerializer,
)


class PredictionsView(APIView):
    """`/api/v1/predictions` — GET = historique paginé, POST = téléversement.

    Équivalent de PredictionController.history() (GET) et
    PredictionController.predict() (POST) : même chemin, verbes différents,
    exactement comme côté Spring Boot (`@GetMapping`/`@PostMapping` sur le
    même `@RequestMapping`).
    """

    pagination_class = SpringStylePageNumberPagination

    def get(self, request):
        class_id_param = request.query_params.get("classId")
        class_id = None
        if class_id_param not in (None, ""):
            try:
                class_id = int(class_id_param)
            except ValueError:
                class_id = None

        queryset = services.get_history_queryset(class_id)

        sort_param = request.query_params.get("sort", "createdAt,desc")
        direction = "desc"
        if "," in sort_param:
            direction = sort_param.split(",", 1)[1].strip().lower()
        ordering = "-created_at" if direction != "asc" else "created_at"
        queryset = queryset.order_by(ordering)

        paginator = self.pagination_class()
        page = paginator.paginate_queryset(queryset, request, view=self)
        serializer = PredictionModelSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)

    def post(self, request):
        if not (request.content_type or "").startswith("multipart/form-data"):
            raise UnsupportedMediaTypeError()

        uploaded = request.FILES.get("file")
        if uploaded is None:
            raise MissingFileError()

        if uploaded.size > settings.MAX_UPLOAD_BYTES:
            raise ImageTooLargeError()

        file_bytes = uploaded.read()
        response = services.predict_upload(
            file_bytes=file_bytes,
            filename=uploaded.name,
            content_type=uploaded.content_type or "application/octet-stream",
        )
        serializer = PredictionSerializer(response)
        return Response(serializer.data, status=200)


class PredictFrameView(APIView):
    """POST /api/v1/predictions/frame — équivalent de PredictionController.predictFrame()."""

    def post(self, request):
        payload_serializer = FrameRequestSerializer(data=request.data)
        payload_serializer.is_valid(raise_exception=True)

        response = services.predict_frame(payload_serializer.validated_data["image"])
        serializer = PredictionSerializer(response)
        return Response(serializer.data, status=200)


class StatsView(APIView):
    """GET /api/v1/predictions/stats — équivalent de PredictionController.stats()."""

    def get(self, request):
        stats = services.get_stats()
        serializer = StatsSerializer(stats)
        return Response(serializer.data, status=200)


class ClassesView(APIView):
    """GET /api/v1/classes — équivalent de TrafficSignClassController.listClasses()."""

    def get(self, request):
        classes = services.get_classes()
        serializer = TrafficSignClassSerializer(classes, many=True)
        return Response(serializer.data, status=200)


class HealthView(APIView):
    """Endpoint de supervision — équivalent fonctionnel de /actuator/health."""

    def get(self, request):
        return Response({"status": "UP", "timestamp": timezone.now().isoformat()}, status=200)
