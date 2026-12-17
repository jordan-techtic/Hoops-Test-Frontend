from rest_framework import status
from rest_framework.exceptions import APIException
from rest_framework.response import Response
from rest_framework.views import exception_handler

TITLE_VALIDATION_MESSAGE = "Title is required or invalid length."
INVALID_INPUT_MESSAGE = "Invalid input data."
INVALID_STATUS_MESSAGE = "Invalid status filter."
INVALID_TASK_STATUS_CHANGE_MESSAGE = "Invalid status."


class InvalidTaskTitle(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = TITLE_VALIDATION_MESSAGE
    default_code = "invalid_title"


class InvalidTaskInput(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = INVALID_INPUT_MESSAGE
    default_code = "invalid_input"


class InvalidTaskStatus(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = INVALID_STATUS_MESSAGE
    default_code = "invalid_status"


class InvalidTaskStatusChange(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = INVALID_TASK_STATUS_CHANGE_MESSAGE
    default_code = "invalid_task_status"


def _error_code(exc: APIException) -> str:
    code = getattr(exc, "default_code", None)
    if code:
        return str(code)
    return "error"


def _error_detail(exc: APIException) -> str:
    detail = exc.detail
    if isinstance(detail, list):
        return " ".join(str(item) for item in detail)
    if isinstance(detail, dict):
        messages = []
        for field, errors in detail.items():
            if isinstance(errors, list):
                messages.append(f"{field}: {' '.join(str(e) for e in errors)}")
            else:
                messages.append(f"{field}: {errors}")
        return " ".join(messages)
    return str(detail)


def api_exception_handler(exc, context):
    response = exception_handler(exc, context)

    if response is not None:
        if isinstance(exc, APIException):
            response.data = {
                "detail": _error_detail(exc),
                "code": _error_code(exc),
            }
        elif isinstance(response.data, dict) and "detail" not in response.data:
            response.data = {
                "detail": str(response.data),
                "code": "error",
            }
        return response

    return Response(
        {"detail": "An unexpected error occurred.", "code": "server_error"},
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )