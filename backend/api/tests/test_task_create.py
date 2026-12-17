import pytest
from django.contrib.auth.models import Permission, User
from django.contrib.contenttypes.models import ContentType
from rest_framework import status
from rest_framework.test import APIClient

from api.models import Task

TASKS_URL = "/api/tasks/"
TITLE_ERROR = "Title is required or invalid length."
FORBIDDEN_MESSAGE = "User does not have permission to create tasks."


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user(db):
    return User.objects.create_user(username="taskuser", password="test-password-123")


@pytest.fixture
def user_with_create_permission(user):
    content_type = ContentType.objects.get_for_model(Task)
    permission = Permission.objects.get(
        codename="add_task",
        content_type=content_type,
    )
    user.user_permissions.add(permission)
    return user


@pytest.fixture
def auth_client(api_client, user_with_create_permission):
    token_response = api_client.post(
        "/api/auth/token/",
        {"username": "taskuser", "password": "test-password-123"},
        format="json",
    )
    access = token_response.json()["access"]
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
    return api_client


def _valid_payload(**overrides):
    payload = {
        "title": "Plan sprint",
        "description": "Prepare backlog items",
        "status": "todo",
        "due_date": "2026-12-31",
    }
    payload.update(overrides)
    return payload


@pytest.mark.django_db
def test_create_task_success(auth_client, user_with_create_permission):
    response = auth_client.post(TASKS_URL, _valid_payload(), format="json")

    assert response.status_code == status.HTTP_201_CREATED
    body = response.json()
    assert body == {
        "id": body["id"],
        "title": "Plan sprint",
        "description": "Prepare backlog items",
        "status": "todo",
        "due_date": "2026-12-31",
    }
    assert isinstance(body["id"], int)

    task = Task.objects.get(pk=body["id"])
    assert task.owner_id == user_with_create_permission.pk
    assert task.title == "Plan sprint"


@pytest.mark.django_db
def test_create_task_without_due_date(auth_client):
    response = auth_client.post(
        TASKS_URL,
        _valid_payload(due_date=None),
        format="json",
    )

    assert response.status_code == status.HTTP_201_CREATED
    assert response.json()["due_date"] is None


@pytest.mark.django_db
def test_create_task_requires_authentication(api_client):
    response = api_client.post(TASKS_URL, _valid_payload(), format="json")

    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert "detail" in response.json()


@pytest.mark.django_db
def test_create_task_requires_create_permission(api_client, user):
    token_response = api_client.post(
        "/api/auth/token/",
        {"username": "taskuser", "password": "test-password-123"},
        format="json",
    )
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token_response.json()['access']}")

    response = api_client.post(TASKS_URL, _valid_payload(), format="json")

    assert response.status_code == status.HTTP_403_FORBIDDEN
    assert response.json()["detail"] == FORBIDDEN_MESSAGE


@pytest.mark.django_db
@pytest.mark.parametrize(
    "payload_override",
    [
        {"title": "ab"},
        {"title": ""},
        {"title": "x" * 121},
    ],
)
def test_create_task_rejects_invalid_title_length(auth_client, payload_override):
    response = auth_client.post(
        TASKS_URL,
        _valid_payload(**payload_override),
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json()["detail"] == TITLE_ERROR


@pytest.mark.django_db
def test_create_task_rejects_missing_title(auth_client):
    payload = _valid_payload()
    del payload["title"]

    response = auth_client.post(TASKS_URL, payload, format="json")

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json()["detail"] == TITLE_ERROR