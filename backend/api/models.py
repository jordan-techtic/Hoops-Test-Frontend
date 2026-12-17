from django.conf import settings
from django.core.validators import MaxLengthValidator, MinLengthValidator
from django.db import models


class Task(models.Model):
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="tasks",
    )
    title = models.CharField(
        max_length=120,
        validators=[MinLengthValidator(3)],
    )
    description = models.CharField(
        max_length=500,
        blank=True,
        default="",
        validators=[MaxLengthValidator(500)],
    )
    status = models.CharField(max_length=64)
    due_date = models.DateField(null=True, blank=True)

    class Meta:
        ordering = ["-id"]

    def __str__(self) -> str:
        return self.title