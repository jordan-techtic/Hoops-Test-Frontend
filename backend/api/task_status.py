TASK_STATUS_SEQUENCE = ("todo", "in_progress", "done")


def next_task_status(current: str) -> str | None:
    try:
        index = TASK_STATUS_SEQUENCE.index(current)
    except ValueError:
        return None
    return TASK_STATUS_SEQUENCE[(index + 1) % len(TASK_STATUS_SEQUENCE)]


def is_valid_task_status(value: str) -> bool:
    return bool(value) and value in TASK_STATUS_SEQUENCE