import uuid

from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True

    dependencies = []

    operations = [
        migrations.CreateModel(
            name="Prediction",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("class_id", models.IntegerField(db_column="class_id")),
                ("label", models.CharField(max_length=120)),
                ("confidence", models.FloatField()),
                ("reliable", models.BooleanField()),
                (
                    "source",
                    models.CharField(
                        choices=[("UPLOAD", "Upload"), ("WEBCAM", "Webcam")], max_length=16
                    ),
                ),
                ("inference_ms", models.FloatField(db_column="inference_ms")),
                ("round_trip_ms", models.FloatField(db_column="round_trip_ms")),
                (
                    "image_name",
                    models.CharField(
                        blank=True, db_column="image_name", max_length=255, null=True
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True, db_column="created_at")),
            ],
            options={
                "db_table": "predictions",
            },
        ),
        migrations.AddIndex(
            model_name="prediction",
            index=models.Index(fields=["-created_at"], name="idx_predictions_created_at"),
        ),
        migrations.AddIndex(
            model_name="prediction",
            index=models.Index(fields=["class_id"], name="idx_predictions_class_id"),
        ),
        migrations.AddConstraint(
            model_name="prediction",
            constraint=models.CheckConstraint(
                condition=models.Q(("class_id__gte", 0), ("class_id__lte", 42)),
                name="chk_predictions_class_id",
            ),
        ),
        migrations.AddConstraint(
            model_name="prediction",
            constraint=models.CheckConstraint(
                condition=models.Q(("confidence__gte", 0), ("confidence__lte", 1)),
                name="chk_predictions_confidence",
            ),
        ),
        migrations.AddConstraint(
            model_name="prediction",
            constraint=models.CheckConstraint(
                condition=models.Q(("source__in", ["UPLOAD", "WEBCAM"])),
                name="chk_predictions_source",
            ),
        ),
    ]
