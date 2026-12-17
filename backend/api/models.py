from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MaxLengthValidator, MinLengthValidator
from django.db import models

UPDATE_TITLE_MAX_LENGTH = 100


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
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def clean_for_update(self) -> None:
        errors: dict[str, str] = {}
        if len(self.title) < 3 or len(self.title) > UPDATE_TITLE_MAX_LENGTH:
            errors["title"] = "Invalid title length."
        if len(self.description) > 500:
            errors["description"] = "Description is too long."
        if not self.status or len(self.status) > 64:
            errors["status"] = "Invalid status."
        if errors:
            raise ValidationError(errors)

    def __str__(self) -> str:
        return self.title