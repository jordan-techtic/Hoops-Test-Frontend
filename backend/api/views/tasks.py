from rest_framework import status
from rest_framework.generics import CreateAPIView, RetrieveUpdateAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response

from api.exceptions import InvalidTaskInput
from api.models import Task
from api.permissions import CanCreateTask, CanEditTask
from api.serializers.task import TaskCreateSerializer, TaskSerializer, TaskUpdateSerializer


class TaskCreateView(CreateAPIView):
    permission_classes = [CanCreateTask]
    serializer_class = TaskCreateSerializer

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