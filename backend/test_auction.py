from datetime import datetime, timedelta, timezone
from tempfile import TemporaryDirectory
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
# Use a separate database before importing the app, which creates tables on import.
test_directory = TemporaryDirectory()
with patch.dict("os.environ", {"DATABASE_URL": f"sqlite:///{test_directory.name}/test.db"}):
    from app.main import app
    from app.database import Base, SessionLocal, engine
    from app.models import RFQ

client = TestClient(app)


@pytest.fixture(autouse=True)
def setup_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield


def test_create_rfq_validations():
    now = datetime.utcnow()
    payload = {
        "reference_id": "TEST-001",
        "name": "Invalid RFQ",
        "pickup_date": "2026-11-20",
        "bid_start_time": (now - timedelta(hours=1)).isoformat(),
        "bid_close_time": (now + timedelta(hours=2)).isoformat(),
        "forced_bid_close_time": (now + timedelta(hours=1)).isoformat(),
        "trigger_window_minutes": 10,
        "extension_duration_minutes": 5,
        "extension_trigger": "BID_RECEIVED"
    }
    res = client.post("/api/rfqs", json=payload)
    assert res.status_code == 422

    bad_trigger = dict(payload)
    bad_trigger["forced_bid_close_time"] = (now + timedelta(hours=3)).isoformat()
    bad_trigger["extension_trigger"] = "INVALID_RULE"
    res2 = client.post("/api/rfqs", json=bad_trigger)
    assert res2.status_code == 422


def test_utc_serialization_and_tz_aware_input():
    now = datetime.now(timezone(timedelta(hours=5, minutes=30)))
    payload = {
        "reference_id": "RFQ-TZ-01",
        "name": "Timezone Normalized RFQ",
        "pickup_date": "2026-12-20",
        "bid_start_time": (now - timedelta(hours=1)).isoformat(),
        "bid_close_time": (now + timedelta(minutes=20)).isoformat(),
        "forced_bid_close_time": (now + timedelta(minutes=40)).isoformat(),
        "trigger_window_minutes": 10,
        "extension_duration_minutes": 5,
        "extension_trigger": "BID_RECEIVED"
    }
    res = client.post("/api/rfqs", json=payload)
    assert res.status_code == 201
    data = res.json()
    assert data["status"] == "ACTIVE"
    assert data["bid_close_time"].endswith("Z")
    assert data["forced_bid_close_time"].endswith("Z")


def test_bid_received_trigger_extends_auction():
    now = datetime.utcnow()
    payload = {
        "reference_id": "RFQ-TRIGGER-A",
        "name": "Test Extension Trigger A",
        "pickup_date": "2026-11-20",
        "bid_start_time": (now - timedelta(hours=1)).isoformat(),
        "bid_close_time": (now + timedelta(minutes=5)).isoformat(),
        "forced_bid_close_time": (now + timedelta(minutes=20)).isoformat(),
        "trigger_window_minutes": 10,
        "extension_duration_minutes": 5,
        "extension_trigger": "BID_RECEIVED"
    }
    rfq_res = client.post("/api/rfqs", json=payload)
    assert rfq_res.status_code == 201
    rfq_id = rfq_res.json()["id"]

    bid_payload = {
        "supplier_name": "Supplier X",
        "carrier_name": "Truck 1",
        "freight_charges": 10000,
        "origin_charges": 1000,
        "destination_charges": 1000,
        "transit_time": "2 Days",
        "validity_of_quote": "5 Days"
    }
    bid_res = client.post(f"/api/rfqs/{rfq_id}/bids", json=bid_payload)
    assert bid_res.status_code == 201

    updated = client.get(f"/api/rfqs/{rfq_id}").json()
    has_extension = any(log["action_type"] == "AUCTION_EXTENDED" for log in updated["activity_logs"])
    assert has_extension is True


def test_l1_rank_change_trigger():
    now = datetime.utcnow()
    payload = {
        "reference_id": "RFQ-L1-TRIGGER",
        "name": "Test L1 Trigger",
        "pickup_date": "2026-11-20",
        "bid_start_time": (now - timedelta(hours=1)).isoformat(),
        "bid_close_time": (now + timedelta(minutes=5)).isoformat(),
        "forced_bid_close_time": (now + timedelta(minutes=30)).isoformat(),
        "trigger_window_minutes": 10,
        "extension_duration_minutes": 5,
        "extension_trigger": "L1_RANK_CHANGE"
    }
    rfq_res = client.post("/api/rfqs", json=payload)
    rfq_id = rfq_res.json()["id"]

    bid1 = {
        "supplier_name": "Supplier A",
        "carrier_name": "Truck 1",
        "freight_charges": 8000,
        "origin_charges": 1000,
        "destination_charges": 1000,
        "transit_time": "2 Days",
        "validity_of_quote": "5 Days"
    }
    res1 = client.post(f"/api/rfqs/{rfq_id}/bids", json=bid1)
    assert res1.status_code == 201

    bid2 = {
        "supplier_name": "Supplier B",
        "carrier_name": "Truck 2",
        "freight_charges": 10000,
        "origin_charges": 1000,
        "destination_charges": 1000,
        "transit_time": "3 Days",
        "validity_of_quote": "5 Days"
    }
    res2 = client.post(f"/api/rfqs/{rfq_id}/bids", json=bid2)
    assert res2.status_code == 201

    updated = client.get(f"/api/rfqs/{rfq_id}").json()
    ext_count = sum(1 for log in updated["activity_logs"] if log["action_type"] == "AUCTION_EXTENDED")
    assert ext_count == 1


def test_supplier_ranked_by_best_quote():
    now = datetime.utcnow()
    payload = {
        "reference_id": "RFQ-BEST-QUOTE",
        "name": "Supplier Best Quote Ranking",
        "pickup_date": "2026-12-20",
        "bid_start_time": (now - timedelta(hours=1)).isoformat(),
        "bid_close_time": (now + timedelta(minutes=30)).isoformat(),
        "forced_bid_close_time": (now + timedelta(minutes=60)).isoformat(),
        "trigger_window_minutes": 10,
        "extension_duration_minutes": 5,
        "extension_trigger": "BID_RECEIVED"
    }
    rfq_id = client.post("/api/rfqs", json=payload).json()["id"]

    client.post(f"/api/rfqs/{rfq_id}/bids", json={
        "supplier_name": "Supplier A",
        "carrier_name": "Truck 1",
        "freight_charges": 12000,
        "origin_charges": 0,
        "destination_charges": 0,
        "transit_time": "2 Days",
        "validity_of_quote": "5 Days"
    })
    client.post(f"/api/rfqs/{rfq_id}/bids", json={
        "supplier_name": "Supplier B",
        "carrier_name": "Truck 2",
        "freight_charges": 10000,
        "origin_charges": 0,
        "destination_charges": 0,
        "transit_time": "2 Days",
        "validity_of_quote": "5 Days"
    })
    client.post(f"/api/rfqs/{rfq_id}/bids", json={
        "supplier_name": "Supplier A",
        "carrier_name": "Truck 1",
        "freight_charges": 9000,
        "origin_charges": 0,
        "destination_charges": 0,
        "transit_time": "2 Days",
        "validity_of_quote": "5 Days"
    })

    details = client.get(f"/api/rfqs/{rfq_id}").json()
    assert len(details["bids"]) == 2
    assert details["bids"][0]["supplier_name"] == "Supplier A"
    assert details["bids"][0]["total_price"] == 9000
    assert details["bids"][0]["rank"] == "L1"
    assert details["bids"][1]["supplier_name"] == "Supplier B"
    assert details["bids"][1]["rank"] == "L2"


def test_forced_bid_close_time_hard_cap():
    now = datetime.utcnow()
    payload = {
        "reference_id": "RFQ-HARD-CAP",
        "name": "Test Forced Close Cap",
        "pickup_date": "2026-11-20",
        "bid_start_time": (now - timedelta(hours=1)).isoformat(),
        "bid_close_time": (now + timedelta(minutes=3)).isoformat(),
        "forced_bid_close_time": (now + timedelta(minutes=5)).isoformat(),
        "trigger_window_minutes": 10,
        "extension_duration_minutes": 10,
        "extension_trigger": "BID_RECEIVED"
    }
    rfq_res = client.post("/api/rfqs", json=payload)
    rfq_id = rfq_res.json()["id"]

    bid = {
        "supplier_name": "Supplier C",
        "carrier_name": "Truck 3",
        "freight_charges": 5000,
        "origin_charges": 500,
        "destination_charges": 500,
        "transit_time": "1 Day",
        "validity_of_quote": "5 Days"
    }
    client.post(f"/api/rfqs/{rfq_id}/bids", json=bid)

    updated = client.get(f"/api/rfqs/{rfq_id}").json()
    assert updated["bid_close_time"] == updated["forced_bid_close_time"]


def test_rank_change_below_l1_extends_only_for_any_rank_change():
    now = datetime.utcnow()
    for rule in ("ANY_RANK_CHANGE", "L1_RANK_CHANGE"):
        # Start outside the trigger window so the first three bids only set the rankings.
        response = client.post("/api/rfqs", json={
            "reference_id": f"TEST-{rule}",
            "name": "Delhi to Bengaluru",
            "pickup_date": (now + timedelta(days=1)).date().isoformat(),
            "bid_start_time": (now - timedelta(hours=1)).isoformat(),
            "bid_close_time": (now + timedelta(minutes=5)).isoformat(),
            "forced_bid_close_time": (now + timedelta(minutes=30)).isoformat(),
            "trigger_window_minutes": 3,
            "extension_duration_minutes": 5,
            "extension_trigger": rule,
        })
        assert response.status_code == 201
        rfq = response.json()
        url = f"/api/rfqs/{rfq['id']}"

        def submit(supplier, price):
            response = client.post(f"{url}/bids", json={
                "supplier_name": supplier,
                "carrier_name": "Refrigerated truck",
                "freight_charges": price,
                "origin_charges": 0,
                "destination_charges": 0,
                "transit_time": "2 days",
                "validity_of_quote": "5 days",
            })
            assert response.status_code == 201

        submit("Supplier A", 10000)
        submit("Supplier B", 12000)
        submit("Supplier C", 14000)

        with SessionLocal() as db:
            auction = db.get(RFQ, rfq["id"])
            auction.bid_close_time = now + timedelta(minutes=2)
            db.commit()

        submit("Supplier C", 11000)
        updated = client.get(url).json()
        assert [bid["supplier_name"] for bid in updated["bids"]] == [
            "Supplier A", "Supplier C", "Supplier B",
        ]
        extension_logs = [
            log for log in updated["activity_logs"]
            if log["action_type"] == "AUCTION_EXTENDED"
        ]
        assert bool(extension_logs) == (rule == "ANY_RANK_CHANGE")
