from datetime import timedelta

import pytest
from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from api.models import Task
from api.views.tasks import NO_TASKS_MESSAGE

TASKS_URL = "/api/tasks/"
INVALID_STATUS_MESSAGE = "Invalid status filter."


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user(db):
    return User.objects.create_user(username="listuser", password="test-password-123")


@pytest.fixture
def authenticated_client(api_client, user):
    token_response = api_client.post(
        "/api/auth/token/",
        {"username": "listuser", "password": "test-password-123"},
        format="json",
    )
    access = token_response.json()["access"]
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
    return api_client


@pytest.fixture
def task_factory(user):
    def _create_task(**kwargs):
        defaults = {
            "owner": user,
            "title": "Sample task",
            "description": "",
            "status": "todo",
            "due_date": None,
        }
        defaults.update(kwargs)
        return Task.objects.create(**defaults)

    return _create_task


@pytest.mark.django_db
def test_list_tasks_sorted_newest_first(authenticated_client, task_factory):
    older = task_factory(title="Older task", status="todo")
    newer = task_factory(title="Newer task", status="done")

    Task.objects.filter(pk=older.pk).update(
        created_at=timezone.now() - timedelta(days=2),
    )
    Task.objects.filter(pk=newer.pk).update(
        created_at=timezone.now() - timedelta(days=1),
    )

    response = authenticated_client.get(TASKS_URL)

    assert response.status_code == status.HTTP_200_OK
    body = response.json()
    assert len(body) == 2
    assert body[0]["id"] == newer.pk
    assert body[1]["id"] == older.pk


@pytest.mark.django_db
def test_list_tasks_filter_by_status(authenticated_client, task_factory):
    task_factory(title="Todo task", status="todo")
    done_task = task_factory(title="Done task", status="done")

    response = authenticated_client.get(TASKS_URL, {"status": "done"})

    assert response.status_code == status.HTTP_200_OK
    body = response.json()
    assert len(body) == 1
    assert body[0]["id"] == done_task.pk
    assert body[0]["status"] == "done"


@pytest.mark.django_db
def test_list_tasks_marks_overdue(authenticated_client, task_factory):
    overdue_task = task_factory(
        title="Late task",
        status="todo",
        due_date=timezone.now().date() - timedelta(days=1),
    )
    task_factory(
        title="Future task",
        status="todo",
        due_date=timezone.now().date() + timedelta(days=1),
    )

    response = authenticated_client.get(TASKS_URL)

    assert response.status_code == status.HTTP_200_OK
    body = response.json()
    overdue_item = next(item for item in body if item["id"] == overdue_task.pk)
    future_item = next(item for item in body if item["id"] != overdue_task.pk)

    assert overdue_item["is_overdue"] is True
    assert future_item["is_overdue"] is False


@pytest.mark.django_db
def test_list_tasks_returns_message_when_empty(authenticated_client):
    response = authenticated_client.get(TASKS_URL)

    assert response.status_code == status.HTTP_404_NOT_FOUND
    assert response.json() == {"message": NO_TASKS_MESSAGE}


@pytest.mark.django_db
def test_list_tasks_returns_message_when_filter_matches_nothing(
    authenticated_client,
    task_factory,
):
    task_factory(title="Todo task", status="todo")

    response = authenticated_client.get(TASKS_URL, {"status": "done"})

    assert response.status_code == status.HTTP_404_NOT_FOUND
    assert response.json() == {"message": NO_TASKS_MESSAGE}


@pytest.mark.django_db
def test_list_tasks_requires_authentication(api_client):
    response = api_client.get(TASKS_URL)

    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert "detail" in response.json()


@pytest.mark.django_db
@pytest.mark.parametrize("status_value", ["", "x" * 65])
def test_list_tasks_rejects_invalid_status_filter(authenticated_client, status_value):
    response = authenticated_client.get(TASKS_URL, {"status": status_value})

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json()["detail"] == INVALID_STATUS_MESSAGE