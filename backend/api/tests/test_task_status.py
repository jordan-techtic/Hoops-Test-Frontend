import pytest
from django.contrib.auth.models import Permission, User
from django.contrib.contenttypes.models import ContentType
from rest_framework import status
from rest_framework.test import APIClient

from api.models import Task
from api.task_status import next_task_status

STATUS_CHANGE_SUCCESS_MESSAGE = "Task status updated successfully."
STATUS_CHANGE_FORBIDDEN_MESSAGE = "User does not have permission to change task status."
INVALID_STATUS_MESSAGE = "Invalid status."


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user(db):
    return User.objects.create_user(username="statususer", password="test-password-123")


@pytest.fixture
def authenticated_client(api_client, user):
    token_response = api_client.post(
        "/api/auth/token/",
        {"username": "statususer", "password": "test-password-123"},
        format="json",
    )
    access = token_response.json()["access"]
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
    return api_client


@pytest.fixture
def user_with_change_permission(user):
    content_type = ContentType.objects.get_for_model(Task)
    permission = Permission.objects.get(
        codename="change_task",
        content_type=content_type,
    )
    user.user_permissions.add(permission)
    return user


@pytest.fixture
def status_change_client(api_client, user_with_change_permission):
    token_response = api_client.post(
        "/api/auth/token/",
        {"username": "statususer", "password": "test-password-123"},
        format="json",
    )
    access = token_response.json()["access"]
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
    return api_client


@pytest.fixture
def task(user):
    return Task.objects.create(
        owner=user,
        title="Status task",
        description="Description",
        status="todo",
        due_date="2026-06-15",
    )


def task_detail_url(task_id: int) -> str:
    return f"/api/tasks/{task_id}/"


@pytest.mark.parametrize(
    ("current", "expected"),
    [
        ("todo", "in_progress"),
        ("in_progress", "done"),
        ("done", "todo"),
    ],
)
def test_next_task_status_cycles(current, expected):
    assert next_task_status(current) == expected


def test_next_task_status_returns_none_for_unknown_status():
    assert next_task_status("archived") is None


@pytest.mark.django_db
def test_change_task_status_success(status_change_client, task):
    response = status_change_client.patch(
        task_detail_url(task.pk),
        {"status": "in_progress"},
        format="json",
    )

    assert response.status_code == status.HTTP_200_OK
    assert response.json() == {
        "success": True,
        "message": STATUS_CHANGE_SUCCESS_MESSAGE,
    }

    task.refresh_from_db()
    assert task.status == "in_progress"


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("start_status", "requested_status", "expected_status"),
    [
        ("in_progress", "done", "done"),
        ("done", "todo", "todo"),
    ],
)
def test_change_task_status_advances_sequence(
    status_change_client,
    task,
    start_status,
    requested_status,
    expected_status,
):
    task.status = start_status
    task.save(update_fields=["status"])

    response = status_change_client.patch(
        task_detail_url(task.pk),
        {"status": requested_status},
        format="json",
    )

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["success"] is True

    task.refresh_from_db()
    assert task.status == expected_status


@pytest.mark.django_db
def test_change_task_status_reflected_in_task_list(status_change_client, task):
    status_change_client.patch(
        task_detail_url(task.pk),
        {"status": "in_progress"},
        format="json",
    )

    response = status_change_client.get("/api/tasks/")

    assert response.status_code == status.HTTP_200_OK
    body = response.json()
    assert len(body) == 1
    assert body[0]["status"] == "in_progress"


@pytest.mark.django_db
def test_change_task_status_not_found(status_change_client):
    response = status_change_client.patch(
        task_detail_url(99999),
        {"status": "in_progress"},
        format="json",
    )

    assert response.status_code == status.HTTP_404_NOT_FOUND


@pytest.mark.django_db
def test_change_task_status_requires_authentication(api_client, task):
    response = api_client.patch(
        task_detail_url(task.pk),
        {"status": "in_progress"},
        format="json",
    )

    assert response.status_code == status.HTTP_401_UNAUTHORIZED


@pytest.mark.django_db
def test_change_task_status_requires_permission(authenticated_client, task):
    response = authenticated_client.patch(
        task_detail_url(task.pk),
        {"status": "in_progress"},
        format="json",
    )

    assert response.status_code == status.HTTP_403_FORBIDDEN
    assert response.json()["detail"] == STATUS_CHANGE_FORBIDDEN_MESSAGE


@pytest.mark.django_db
@pytest.mark.parametrize(
    "payload",
    [
        {"status": ""},
        {"status": "archived"},
        {"status": "done"},
    ],
)
def test_change_task_status_rejects_invalid_status(status_change_client, task, payload):
    response = status_change_client.patch(
        task_detail_url(task.pk),
        payload,
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json()["detail"] == INVALID_STATUS_MESSAGE