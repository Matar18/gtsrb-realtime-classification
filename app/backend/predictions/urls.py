from django.urls import path

from . import views

urlpatterns = [
    path("predictions/frame", views.PredictFrameView.as_view(), name="predict-frame"),
    path("predictions/stats", views.StatsView.as_view(), name="predictions-stats"),
    path("predictions", views.PredictionsView.as_view(), name="predictions"),
    path("classes", views.ClassesView.as_view(), name="classes-list"),
]
