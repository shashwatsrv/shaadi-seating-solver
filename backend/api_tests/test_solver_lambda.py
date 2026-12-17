"""The solver Lambda: reads the event from DynamoDB, solves, saves the plan."""

import pytest

FLOOR = {
    "tables": [{"id": f"T{i + 1}", "row": 0, "col": i, "seats": 10, "wheelchair_spots": 1} for i in range(3)],
    "doors": [],
    "heaters": [],
}


def fam(name, size, **extra):
    return {"name": name, "size": size, "elders": 0, "wheelchairs": 0, "sit_with": [], "keep_apart": [], **extra}


def save(call, event_id, families):
    assert call("PUT /events/{id}", {"families": families, "floor": FLOOR}, id=event_id)[0] == 200


def solve(call, solver, event_id):
    """Start a run through the API and do what Step Functions would do with it."""
    run = call("POST /events/{id}/solve", {}, id=event_id)[1]["run"]
    summary = solver.handler({"event_id": event_id, "run_id": run, "move_weight": 100}, None)
    body = call("GET /events/{id}/runs/{run}", id=event_id, run=run)[1]
    assert body["status"] == "done"
    return run, body["plan"], summary


@pytest.fixture
def event_id(call):
    return call("POST /events")[1]["event_id"]


def test_seats_the_saved_families_and_follows_the_rules(call, solver, event_id):
    save(call, event_id, [fam("Sharma", 6, keep_apart=["Kapoor"]), fam("Verma", 4, sit_with=["Sharma"]),
                          fam("Kapoor", 4), fam("Iyer", 5, pinned_table="T3")])
    _, plan, summary = solve(call, solver, event_id)
    assert set(plan["seats"]) == {"Sharma", "Verma", "Kapoor", "Iyer"}
    assert plan["seats"]["Sharma"] == plan["seats"]["Verma"] != plan["seats"]["Kapoor"]
    assert plan["seats"]["Iyer"] == "T3"
    assert plan["unseated"] == [] and plan["moved"] == []
    assert summary["seated"] == 4 and summary["unseated"] == 0


def test_family_that_does_not_fit_is_unseated_with_a_reason(call, solver, event_id):
    save(call, event_id, [fam(f"F{i}", 8) for i in range(4)])  # 3 tables
    _, plan, _ = solve(call, solver, event_id)
    assert len(plan["unseated"]) == 1
    assert {"name": plan["unseated"][0], "reason": "not enough seats left"} in plan["compromises"]


def test_replan_starts_from_the_published_plan(call, solver, event_id):
    families = [fam("A", 6), fam("B", 4), fam("C", 5), fam("D", 3), fam("E", 7)]
    save(call, event_id, families)
    run, first, _ = solve(call, solver, event_id)
    assert call("POST /events/{id}/publish", {"run": run}, id=event_id)[0] == 200

    save(call, event_id, families + [fam("Late", 5)])  # 30 guests for 30 seats
    _, second, _ = solve(call, solver, event_id)
    changed = {n for n, t in first["seats"].items() if second["seats"][n] != t}
    assert second["unseated"] == [] and "Late" in second["seats"]
    assert {m["name"] for m in second["moved"]} == changed
    for m in second["moved"]:
        assert (m["from"], m["to"]) == (first["seats"][m["name"]], second["seats"][m["name"]])


def test_baseline_and_move_weight_reach_the_solver(call, solver, event_id, monkeypatch):
    save(call, event_id, [fam("A", 6), fam("B", 4)])
    run, first, _ = solve(call, solver, event_id)
    call("POST /events/{id}/publish", {"run": run}, id=event_id)

    seen = {}
    monkeypatch.setattr(solver, "solve", lambda payload: seen.update(payload) or first)
    solver.handler({"event_id": event_id, "run_id": run, "move_weight": 7}, None)
    assert seen["baseline"] == {"seats": first["seats"]}
    assert seen["move_weight"] == 7 and seen["time_limit"] == 5
    assert all(type(f["size"]) is int for f in seen["families"])


def test_failures_are_raised_for_step_functions_to_catch(call, solver, event_id):
    with pytest.raises(RuntimeError, match="Event not found"):
        solver.handler({"event_id": "0" * 32, "run_id": "1" * 16}, None)

    save(call, event_id, [fam("A", 6)])
    run, _, _ = solve(call, solver, event_id)
    call("POST /events/{id}/publish", {"run": run}, id=event_id)
    solver.table.delete_item(Key={"PK": f"EVENT#{event_id}", "SK": f"RUN#{run}"})
    with pytest.raises(RuntimeError, match="has no plan"):
        solver.handler({"event_id": event_id, "run_id": run}, None)
