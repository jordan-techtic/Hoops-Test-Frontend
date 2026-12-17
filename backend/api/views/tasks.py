from rest_framework import status
from rest_framework.generics import CreateAPIView
from rest_framework.request import Request
from rest_framework.response import Response

from api.permissions import CanCreateTask
from api.serializers.task import TaskCreateSerializer, TaskSerializer


class TaskCreateView(CreateAPIView):
    permission_classes = [CanCreateTask]
    serializer_class = TaskCreateSerializer

    def create(self, request: Request, *args, **kwargs) -> Response:
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        task = serializer.save()
        output = TaskSerializer(task)
        return Response(output.data, status=status.HTTP_201_CREATED)