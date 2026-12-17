from rest_framework import status
from rest_framework.generics import ListCreateAPIView, RetrieveUpdateAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response

from api.exceptions import InvalidTaskInput, InvalidTaskStatus
from api.models import Task
from api.permissions import CanCreateTask, CanEditTask
from api.serializers.task import (
    TaskCreateSerializer,
    TaskListSerializer,
    TaskSerializer,
    TaskUpdateSerializer,
)

NO_TASKS_MESSAGE = "No tasks available."


class TaskListCreateView(ListCreateAPIView):
    queryset = Task.objects.all()

    def get_permissions(self):
        if self.request.method == "POST":
            return [CanCreateTask()]
        return [IsAuthenticated()]

    def get_serializer_class(self):
        if self.request.method == "POST":
            return TaskCreateSerializer
        return TaskListSerializer

    def list(self, request: Request, *args, **kwargs) -> Response:
        queryset = self.get_queryset().order_by("-created_at")
        status_param = request.query_params.get("status")
        if status_param is not None:
            if not status_param or len(status_param) > 64:
                raise InvalidTaskStatus()
            queryset = queryset.filter(status=status_param)

        if not queryset.exists():
            return Response(
                {"message": NO_TASKS_MESSAGE},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

    def create(self, request: Request, *args, **kwargs) -> Response:
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        task = serializer.save()
        output = TaskSerializer(task)
        return Response(output.data, status=status.HTTP_201_CREATED)


class TaskDetailView(RetrieveUpdateAPIView):
    queryset = Task.objects.all()
    http_method_names = ["get", "patch", "head", "options"]

    def get_permissions(self):
        if self.request.method == "PATCH":
            return [CanEditTask()]
        return [IsAuthenticated()]

    def get_serializer_class(self):
        if self.request.method == "PATCH":
            return TaskUpdateSerializer
        return TaskSerializer

    def update(self, request: Request, *args, **kwargs) -> Response:
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=False)
        if not serializer.is_valid():
            raise InvalidTaskInput()
        task = serializer.save()
        return Response(TaskSerializer(task).data, status=status.HTTP_200_OK)