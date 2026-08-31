"""
Pagination — reproduit le contrat Page<T> consommé par le front (voir
core/models/prediction.model.ts) : content, totalElements, totalPages,
number (page courante, 0-indexée), size, first, last.

Paramètres de requête acceptés, comme côté Spring Data : `page` (0-indexé,
défaut 0), `size` (défaut 20), `sort` (ex. "createdAt,desc" — seule la
direction est utilisée ici, le tri se fait toujours sur created_at).
"""

from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response


class SpringStylePageNumberPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "size"
    page_query_param = "page"
    max_page_size = 200

    def get_page_number(self, request, paginator):
        # Spring Data est 0-indexé ; DRF PageNumberPagination est 1-indexé.
        page_number = request.query_params.get(self.page_query_param, 0)
        try:
            page_number = int(page_number)
        except (TypeError, ValueError):
            page_number = 0
        return max(page_number, 0) + 1

    def paginate_queryset(self, queryset, request, view=None):
        self._zero_indexed_number = max(
            int(request.query_params.get(self.page_query_param, 0) or 0), 0
        )
        return super().paginate_queryset(queryset, request, view)

    def get_paginated_response(self, data):
        paginator = self.page.paginator
        return Response(
            {
                "content": data,
                "totalElements": paginator.count,
                "totalPages": paginator.num_pages,
                "number": self._zero_indexed_number,
                "size": self.get_page_size(self.request),
                "first": not self.page.has_previous(),
                "last": not self.page.has_next(),
            }
        )
