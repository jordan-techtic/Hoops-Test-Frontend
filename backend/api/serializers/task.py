from rest_framework import serializers

from api.exceptions import InvalidTaskTitle
from api.models import Task


class TaskCreateSerializer(serializers.ModelSerializer):
    title = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    due_date = serializers.DateField(required=False, allow_null=True)

    class Meta:
        model = Task
        fields = ("title", "description", "status", "due_date")

    def validate(self, attrs):
        if "title" not in self.initial_data:
            raise InvalidTaskTitle()
        title = attrs.get("title")
        if title is None or len(title) < 3 or len(title) > 120:
            raise InvalidTaskTitle()
        return attrs

    def create(self, validated_data):
        validated_data["owner"] = self.context["request"].user
        return super().create(validated_data)


class TaskSerializer(serializers.ModelSerializer):
    due_date = serializers.DateField(format="%Y-%m-%d", required=False, allow_null=True)

    class Meta:
        model = Task
        fields = ("id", "title", "description", "status", "due_date")