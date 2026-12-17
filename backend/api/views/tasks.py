from rest_framework import status
from rest_framework.generics import ListCreateAPIView, RetrieveUpdateDestroyAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response

from api.exceptions import InvalidTaskInput, InvalidTaskStatus, InvalidTaskStatusChange
from api.models import Task
from api.permissions import CanChangeTaskStatus, CanCreateTask, CanDeleteTask, CanEditTask
from api.serializers.task import (
    TaskCreateSerializer,
    TaskListSerializer,
    TaskSerializer,
    TaskUpdateSerializer,
)
from api.task_status import is_valid_task_status, next_task_status

NO_TASKS_MESSAGE = "No tasks available."
STATUS_CHANGE_SUCCESS_MESSAGE = "Task status updated successfully."


def _is_status_only_patch(request: Request) -> bool:
    if not isinstance(request.data, dict):
        return False
    return set(request.data.keys()) == {"status"}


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


class TaskDetailView(RetrieveUpdateDestroyAPIView):
    queryset = Task.objects.all()
    http_method_names = ["get", "patch", "delete", "head", "options"]

    def get_permissions(self):
        if self.request.method == "PATCH":
            if _is_status_only_patch(self.request):
                return [CanChangeTaskStatus()]
            return [CanEditTask()]
        if self.request.method == "DELETE":
            return [CanDeleteTask()]
        return [IsAuthenticated()]

    def get_serializer_class(self):
        if self.request.method == "PATCH":
            return TaskUpdateSerializer
        return TaskSerializer

    def update(self, request: Request, *args, **kwargs) -> Response:
        instance = self.get_object()
        if _is_status_only_patch(request):
            return self._change_task_status(instance, request)

        serializer = self.get_serializer(instance, data=request.data, partial=False)
        if not serializer.is_valid():
            raise InvalidTaskInput()
        task = serializer.save()
        return Response(TaskSerializer(task).data, status=status.HTTP_200_OK)

    def _change_task_status(self, task: Task, request: Request) -> Response:
        requested_status = request.data.get("status", "")
        if not isinstance(requested_status, str) or not is_valid_task_status(requested_status):
            raise InvalidTaskStatusChange()

        expected_status = next_task_status(task.status)
        if expected_status is None or requested_status != expected_status:
            raise InvalidTaskStatusChange()

        task.status = expected_status
        task.save(update_fields=["status"])
        return Response(
            {"success": True, "message": STATUS_CHANGE_SUCCESS_MESSAGE},
            status=status.HTTP_200_OK,
        )