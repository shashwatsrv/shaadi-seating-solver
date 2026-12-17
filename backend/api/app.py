import base64
import json
import os
import re
import secrets
import time
from decimal import Decimal

import boto3

from validate import validate_event

dynamodb = boto3.resource("dynamodb")
table = dynamodb.Table(os.environ["TABLE_NAME"])
sfn = boto3.client("stepfunctions")
STATE_MACHINE_ARN = os.environ["STATE_MACHINE_ARN"]

# The event ID is the only access control on this public, no-login API, so it
# must be unguessable: 128 random bits as 32 hex characters.
EVENT_ID_RE = re.compile(r"^[0-9a-f]{32}$")
RUN_ID_RE = re.compile(r"^[0-9a-f]{16}$")

MAX_RUNNING_SOLVES = 3  # stay well under the account's Lambda concurrency of 10
RUN_TIMEOUT_SECONDS = 120  # a run still "running" after this is reported as failed
EMPTY_FLOOR = {"tables": [], "doors": [], "heaters": []}


def _plain(value):
    """DynamoDB returns numbers as Decimal; turn them back into int or float."""
    if isinstance(value, list):
        return [_plain(v) for v in value]
    if isinstance(value, dict):
        return {k: _plain(v) for k, v in value.items()}
    if isinstance(value, Decimal):
        return int(value) if value == value.to_integral_value() else float(value)
    return value


def _response(status_code, body):
    return {
        "statusCode": status_code,
        "headers": {"Content-Type": "application/json"},
        "body": json.dumps(_plain(body)),
    }


def _error(status_code, message, details=None):
    body = {"error": message}
    if details:
        body["details"] = details
    return _response(status_code, body)


def _body(event):
    raw = event.get("body") or "{}"
    try:
        if event.get("isBase64Encoded"):
            raw = base64.b64decode(raw).decode("utf-8")
        return json.loads(raw)
    except (ValueError, UnicodeDecodeError):
        return None


def _meta_key(event_id):
    return {"PK": f"EVENT#{event_id}", "SK": "META"}


def _run_key(event_id, run_id):
    return {"PK": f"EVENT#{event_id}", "SK": f"RUN#{run_id}"}


def _get_meta(event_id):
    return table.get_item(Key=_meta_key(event_id)).get("Item")


def _running_solves():
    resp = sfn.list_executions(
        stateMachineArn=STATE_MACHINE_ARN, statusFilter="RUNNING", maxResults=MAX_RUNNING_SOLVES + 1
    )
    return len(resp.get("executions", []))


def create_event():
    event_id = secrets.token_hex(16)
    table.put_item(
        Item={**_meta_key(event_id), "families": [], "floor": EMPTY_FLOOR, "published_run": None,
              "created_at": int(time.time())},
        ConditionExpression="attribute_not_exists(PK)",
    )
    return _response(201, {"event_id": event_id})


def get_event(event_id):
    item = _get_meta(event_id)
    if not item:
        return _error(404, "Event not found")
    return _response(200, {
        "event_id": event_id,
        "families": item.get("families", []),
        "floor": item.get("floor", EMPTY_FLOOR),
        "published_run": item.get("published_run"),
    })


def save_event(event_id, event):
    body = _body(event)
    if body is None:
        return _error(400, "Body is not valid JSON")
    problems = validate_event(body)
    if problems:
        return _error(400, "Please fix the guest list or floor plan", problems[:50])
    if not _get_meta(event_id):
        return _error(404, "Event not found")
    table.update_item(
        Key=_meta_key(event_id),
        UpdateExpression="SET families = :f, floor = :fl, updated_at = :t",
        ExpressionAttributeValues={":f": body["families"], ":fl": body["floor"], ":t": int(time.time())},
    )
    return _response(200, {"event_id": event_id, "families": len(body["families"]),
                           "tables": len(body["floor"]["tables"])})


def start_solve(event_id, event):
    body = _body(event)
    if body is None:
        return _error(400, "Body is not valid JSON")
    move_weight = body.get("move_weight", 100)
    if not isinstance(move_weight, int) or isinstance(move_weight, bool) or not 0 <= move_weight <= 10000:
        return _error(400, "move_weight must be a whole number from 0 to 10000")

    item = _get_meta(event_id)
    if not item:
        return _error(404, "Event not found")
    if not item.get("families") or not item.get("floor", {}).get("tables"):
        return _error(400, "Save a guest list and a floor plan before solving")

    if _running_solves() >= MAX_RUNNING_SOLVES:
        return _error(429, "Busy: other plans are being worked out. Try again in a few seconds.")

    run_id = secrets.token_hex(8)
    table.put_item(Item={**_run_key(event_id, run_id), "status": "running",
                         "started_at": int(time.time()), "move_weight": move_weight})
    sfn.start_execution(
        stateMachineArn=STATE_MACHINE_ARN,
        name=f"{event_id}-{run_id}",
        input=json.dumps({"event_id": event_id, "run_id": run_id, "move_weight": move_weight}),
    )
    return _response(202, {"run": run_id})


def get_run(event_id, run_id):
    if not RUN_ID_RE.match(run_id or ""):
        return _error(404, "Run not found")
    item = table.get_item(Key=_run_key(event_id, run_id)).get("Item")
    if not item:
        return _error(404, "Run not found")
    status = item.get("status")
    error = item.get("error")
    started = item.get("started_at")
    if status == "running" and started is not None and time.time() - float(started) > RUN_TIMEOUT_SECONDS:
        status, error = "failed", "The solve took too long and was stopped. Please try again."
    body = {"status": status}
    if item.get("plan") is not None:
        body["plan"] = item["plan"]
    if error:
        body["error"] = error
    return _response(200, body)


def publish(event_id, event):
    body = _body(event)
    if body is None:
        return _error(400, "Body is not valid JSON")
    run_id = body.get("run")
    if not isinstance(run_id, str) or not RUN_ID_RE.match(run_id):
        return _error(400, "Missing or invalid 'run' in request body")
    if not _get_meta(event_id):
        return _error(404, "Event not found")
    run = table.get_item(Key=_run_key(event_id, run_id)).get("Item")
    if not run:
        return _error(404, "Run not found")
    if run.get("status") != "done":
        return _error(409, "Only a finished plan can be published")
    table.update_item(
        Key=_meta_key(event_id),
        UpdateExpression="SET published_run = :r",
        ExpressionAttributeValues={":r": run_id},
    )
    return _response(200, {"published_run": run_id})


def handler(event, context):
    route_key = event.get("routeKey", "")
    path_params = event.get("pathParameters") or {}

    if route_key == "POST /events":
        return create_event()

    event_id = path_params.get("id") or ""
    if not EVENT_ID_RE.match(event_id):
        return _error(404, "Event not found")

    if route_key == "GET /events/{id}":
        return get_event(event_id)
    if route_key == "PUT /events/{id}":
        return save_event(event_id, event)
    if route_key == "POST /events/{id}/solve":
        return start_solve(event_id, event)
    if route_key == "GET /events/{id}/runs/{run}":
        return get_run(event_id, path_params.get("run"))
    if route_key == "POST /events/{id}/publish":
        return publish(event_id, event)

    return _error(404, f"Unhandled route: {route_key}")
