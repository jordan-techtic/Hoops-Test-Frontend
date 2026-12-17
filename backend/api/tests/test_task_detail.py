import pytest
from django.contrib.auth.models import Permission, User
from django.contrib.contenttypes.models import ContentType
from rest_framework import status
from rest_framework.test import APIClient

from api.models import Task

INVALID_INPUT_MESSAGE = "Invalid input data."
EDIT_FORBIDDEN_MESSAGE = "User does not have permission to edit tasks."
DELETE_FORBIDDEN_MESSAGE = "User does not have permission to delete tasks."


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user(db):
    return User.objects.create_user(username="detailuser", password="test-password-123")


@pytest.fixture
def authenticated_client(api_client, user):
    token_response = api_client.post(
        "/api/auth/token/",
        {"username": "detailuser", "password": "test-password-123"},
        format="json",
    )
    access = token_response.json()["access"]
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
    return api_client


@pytest.fixture
def user_with_edit_permission(user):
    content_type = ContentType.objects.get_for_model(Task)
    permission = Permission.objects.get(
        codename="change_task",
        content_type=content_type,
    )
    user.user_permissions.add(permission)
    return user


@pytest.fixture
def edit_client(api_client, user_with_edit_permission):
    token_response = api_client.post(
        "/api/auth/token/",
        {"username": "detailuser", "password": "test-password-123"},
        format="json",
    )
    access = token_response.json()["access"]
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
    return api_client


@pytest.fixture
def user_with_delete_permission(user):
    content_type = ContentType.objects.get_for_model(Task)
    permission = Permission.objects.get(
        codename="delete_task",
        content_type=content_type,
    )
    user.user_permissions.add(permission)
    return user


@pytest.fixture
def delete_client(api_client, user_with_delete_permission):
    token_response = api_client.post(
        "/api/auth/token/",
        {"username": "detailuser", "password": "test-password-123"},
        format="json",
    )
    access = token_response.json()["access"]
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
    return api_client


@pytest.fixture
def task(user):
    return Task.objects.create(
        owner=user,
        title="Original task",
        description="Original description",
        status="todo",
        due_date="2026-06-15",
    )


def task_detail_url(task_id: int) -> str:
    return f"/api/tasks/{task_id}/"


def _valid_update_payload(**overrides):
    payload = {
        "title": "Updated task",
        "description": "Updated description",
        "status": "done",
        "due_date": "2026-12-01",
    }
    payload.update(overrides)
    return payload


@pytest.mark.django_db
def test_get_task_success(authenticated_client, task):
    response = authenticated_client.get(task_detail_url(task.pk))

    assert response.status_code == status.HTTP_200_OK
    assert response.json() == {
        "id": task.pk,
        "title": "Original task",
        "description": "Original description",
        "status": "todo",
        "due_date": "2026-06-15",
    }


@pytest.mark.django_db
def test_get_task_requires_authentication(api_client, task):
    response = api_client.get(task_detail_url(task.pk))

    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert "detail" in response.json()


@pytest.mark.django_db
def test_get_task_not_found(authenticated_client):
    response = authenticated_client.get(task_detail_url(99999))

    assert response.status_code == status.HTTP_404_NOT_FOUND


@pytest.mark.django_db
def test_patch_task_not_found(edit_client):
    response = edit_client.patch(
        task_detail_url(99999),
        _valid_update_payload(),
        format="json",
    )

    assert response.status_code == status.HTTP_404_NOT_FOUND


@pytest.mark.django_db
def test_patch_task_success(edit_client, task):
    response = edit_client.patch(
        task_detail_url(task.pk),
        _valid_update_payload(),
        format="json",
    )

    assert response.status_code == status.HTTP_200_OK
    body = response.json()
    assert body == {
        "id": task.pk,
        "title": "Updated task",
        "description": "Updated description",
        "status": "done",
        "due_date": "2026-12-01",
    }

    task.refresh_from_db()
    assert task.title == "Updated task"
    assert task.status == "done"


@pytest.mark.django_db
def test_patch_task_with_null_due_date(edit_client, task):
    response = edit_client.patch(
        task_detail_url(task.pk),
        _valid_update_payload(due_date=None),
        format="json",
    )

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["due_date"] is None
    task.refresh_from_db()
    assert task.due_date is None


@pytest.mark.django_db
def test_patch_task_requires_authentication(api_client, task):
    response = api_client.patch(
        task_detail_url(task.pk),
        _valid_update_payload(),
        format="json",
    )

    assert response.status_code == status.HTTP_401_UNAUTHORIZED


@pytest.mark.django_db
def test_patch_task_requires_edit_permission(authenticated_client, task):
    response = authenticated_client.patch(
        task_detail_url(task.pk),
        _valid_update_payload(),
        format="json",
    )

    assert response.status_code == status.HTTP_403_FORBIDDEN
    assert response.json()["detail"] == EDIT_FORBIDDEN_MESSAGE


@pytest.mark.django_db
@pytest.mark.parametrize(
    "payload_override",
    [
        {"title": "ab"},
        {"title": "x" * 101},
        {"description": "x" * 501},
        {"status": ""},
        {"due_date": "not-a-date"},
    ],
)
def test_patch_task_rejects_invalid_input(edit_client, task, payload_override):
    response = edit_client.patch(
        task_detail_url(task.pk),
        _valid_update_payload(**payload_override),
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json()["detail"] == INVALID_INPUT_MESSAGE


@pytest.mark.django_db
@pytest.mark.parametrize("missing_field", ["title", "description", "status", "due_date"])
def test_patch_task_rejects_missing_field(edit_client, task, missing_field):
    payload = _valid_update_payload()
    del payload[missing_field]

    response = edit_client.patch(task_detail_url(task.pk), payload, format="json")

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json()["detail"] == INVALID_INPUT_MESSAGE


@pytest.mark.django_db
def test_delete_task_success(delete_client, task):
    task_id = task.pk
    response = delete_client.delete(task_detail_url(task_id))

    assert response.status_code == status.HTTP_204_NO_CONTENT
    assert response.content == b""
    assert not Task.objects.filter(pk=task_id).exists()


@pytest.mark.django_db
def test_delete_task_not_found(delete_client):
    response = delete_client.delete(task_detail_url(99999))

    assert response.status_code == status.HTTP_404_NOT_FOUND


@pytest.mark.django_db
def test_delete_task_requires_delete_permission(authenticated_client, task):
    response = authenticated_client.delete(task_detail_url(task.pk))

    assert response.status_code == status.HTTP_403_FORBIDDEN
    assert response.json()["detail"] == DELETE_FORBIDDEN_MESSAGE
    assert Task.objects.filter(pk=task.pk).exists()


@pytest.mark.django_db
def test_delete_task_requires_authentication(api_client, task):
    response = api_client.delete(task_detail_url(task.pk))

    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert Task.objects.filter(pk=task.pk).exists()