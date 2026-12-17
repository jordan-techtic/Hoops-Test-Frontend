import pytest


@pytest.fixture(autouse=True)
def _django_db_mark(request):
    if request.node.get_closest_marker("django_db"):
        return
    fixturenames = set(getattr(request.node, "fixturenames", ()))
    if "db" in fixturenames or "django_db_setup" in fixturenames:
        request.node.add_marker(pytest.mark.django_db)