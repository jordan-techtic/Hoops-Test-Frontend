from rest_framework.permissions import BasePermission


class CanCreateTask(BasePermission):
    message = "User does not have permission to create tasks."

    def has_permission(self, request, view) -> bool:
        user = request.user
        if not user or not user.is_authenticated:
            return False
        return user.has_perm("api.add_task")


class CanEditTask(BasePermission):
    message = "User does not have permission to edit tasks."

    def has_permission(self, request, view) -> bool:
        user = request.user
        if not user or not user.is_authenticated:
            return False
        return user.has_perm("api.change_task")


class CanChangeTaskStatus(BasePermission):
    message = "User does not have permission to change task status."

    def has_permission(self, request, view) -> bool:
        user = request.user
        if not user or not user.is_authenticated:
            return False
        return user.has_perm("api.change_task")


class CanDeleteTask(BasePermission):
    message = "User does not have permission to delete tasks."

    def has_permission(self, request, view) -> bool:
        user = request.user
        if not user or not user.is_authenticated:
            return False
        return user.has_perm("api.delete_task")