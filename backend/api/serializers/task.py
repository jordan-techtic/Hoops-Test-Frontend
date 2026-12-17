from django.utils import timezone
from rest_framework import serializers

from api.exceptions import InvalidTaskInput, InvalidTaskTitle
from api.models import UPDATE_TITLE_MAX_LENGTH, Task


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


class TaskListSerializer(serializers.ModelSerializer):
    due_date = serializers.DateField(format="%Y-%m-%d", required=False, allow_null=True)
    is_overdue = serializers.SerializerMethodField()

    class Meta:
        model = Task
        fields = ("id", "title", "status", "due_date", "is_overdue")

    def get_is_overdue(self, obj: Task) -> bool:
        if obj.due_date is None:
            return False
        return obj.due_date < timezone.now().date()


class TaskSerializer(serializers.ModelSerializer):
    due_date = serializers.DateField(format="%Y-%m-%d", required=False, allow_null=True)

    class Meta:
        model = Task
        fields = ("id", "title", "description", "status", "due_date")


class TaskUpdateSerializer(serializers.ModelSerializer):
    title = serializers.CharField()
    description = serializers.CharField(allow_blank=True)
    status = serializers.CharField()
    due_date = serializers.DateField(allow_null=True)

    class Meta:
        model = Task
        fields = ("title", "description", "status", "due_date")

    def validate(self, attrs):
        required_fields = ("title", "description", "status", "due_date")
        for field in required_fields:
            if field not in self.initial_data:
                raise InvalidTaskInput()

        title = attrs.get("title", "")
        if len(title) < 3 or len(title) > UPDATE_TITLE_MAX_LENGTH:
            raise InvalidTaskInput()

        description = attrs.get("description", "")
        if len(description) > 500:
            raise InvalidTaskInput()

        status = attrs.get("status", "")
        if not status or len(status) > 64:
            raise InvalidTaskInput()

        return attrs

    def update(self, instance, validated_data):
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.clean_for_update()
        instance.save()
        return instance