import csv
import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FLOOR_PATH = ROOT / "sample-data" / "floor.json"
CSV_PATH = ROOT / "test-data" / "large-120f.csv"


def request(base_url: str, method: str, path: str, body=None):
    url = f"{base_url.rstrip('/')}{path}"
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json"} if body is not None else {}
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8")
        raise RuntimeError(f"{method} {path} -> HTTP {e.code}: {raw}") from e


def load_families_csv(path: Path) -> list[dict]:
    families = []
    with path.open(newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            name = (row.get("name") or row.get("family") or "").strip()
            if not name:
                continue
            fam = {
                "name": name,
                "size": int(row.get("size") or row.get("guests") or 1),
                "elders": int(row.get("elders") or 0),
                "wheelchairs": int(row.get("wheelchairs") or row.get("wheelchair") or 0),
                "sit_with": [x.strip() for x in (row.get("sit_with") or "").split(";") if x.strip()],
                "keep_apart": [x.strip() for x in (row.get("keep_apart") or "").split(";") if x.strip()],
            }
            if row.get("id"):
                fam["id"] = row["id"].strip()
            families.append(fam)
    return families


def poll_run(base_url: str, event_id: str, run_id: str, timeout_s: int = 60) -> dict:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        _, res = request(base_url, "GET", f"/events/{event_id}/runs/{run_id}")
        status = res.get("status")
        if status == "done":
            return res
        if status == "failed":
            raise RuntimeError(f"Run {run_id} failed: {res.get('error')}")
        time.sleep(1.0)
    raise TimeoutError(f"Run {run_id} did not finish within {timeout_s}s")


def main():
    if len(sys.argv) < 2:
        print("Usage: python tools/demo.py <ApiUrl>")
        sys.exit(1)

    api_url = sys.argv[1]
    print(f"Using API: {api_url}\n")

    # 1. Create event
    _, created = request(api_url, "POST", "/events", {})
    event_id = created.get("event_id") or created.get("id")
    print(f"[1/5] Created event: {event_id}")

    # 2. Load & upload sample floor + 120 families
    floor = json.loads(FLOOR_PATH.read_text(encoding="utf-8"))
    families = load_families_csv(CSV_PATH)
    request(api_url, "PUT", f"/events/{event_id}", {"floor": floor, "families": families})
    total_guests = sum(f["size"] for f in families)
    print(f"[2/5] Uploaded {len(families)} families ({total_guests} guests)")

    # 3. Initial solve & poll
    t0 = time.time()
    _, solve1 = request(api_url, "POST", f"/events/{event_id}/solve", {"move_weight": 100})
    run1 = solve1["run"]
    res1 = poll_run(api_url, event_id, run1)
    plan1 = res1.get("plan") or {}
    print(f"[3/5] Solve #1 done in {time.time() - t0:.1f}s (run={run1}, status={plan1.get('status')}, unseated={len(plan1.get('unseated', []))})")

    # 4. Publish baseline plan
    request(api_url, "POST", f"/events/{event_id}/publish", {"run": run1})
    print(f"[4/5] Published baseline run: {run1}")

    # 5. Late family arrives (Kapoor, size 6) -> re-solve
    late_family = {
        "name": "Kapoor Late",
        "size": 6,
        "elders": 1,
        "wheelchairs": 0,
        "sit_with": [],
        "keep_apart": [],
    }
    families.append(late_family)
    request(api_url, "PUT", f"/events/{event_id}", {"floor": floor, "families": families})

    t1 = time.time()
    _, solve2 = request(api_url, "POST", f"/events/{event_id}/solve", {"move_weight": 100})
    run2 = solve2["run"]
    res2 = poll_run(api_url, event_id, run2)
    plan2 = res2.get("plan") or {}
    moves = plan2.get("moves") or []
    moved_guests = sum(m.get("size", 0) for m in moves)
    print(f"[5/5] Re-plan done in {time.time() - t1:.1f}s (run={run2}, status={plan2.get('status')})")
    print(f"\nResult: {len(moves)} families / {moved_guests} of {total_guests + 6} guests moved.")


if __name__ == "__main__":
    main()