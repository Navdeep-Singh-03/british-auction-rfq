from datetime import datetime, timedelta
from typing import List, Tuple, Optional
from .models import RFQ, Bid


def get_auction_status(rfq: RFQ) -> str:
    now = datetime.utcnow()

    if now >= rfq.forced_bid_close_time:
        return "FORCE_CLOSED"
    if now >= rfq.bid_close_time:
        return "CLOSED"
    if now < rfq.bid_start_time:
        return "UPCOMING"
    return "ACTIVE"


def get_ranked_best_bids(bids: List[Bid]) -> List[Bid]:
    best_by_supplier = {}
    for bid in bids:
        key = bid.supplier_name.strip().lower()
        existing = best_by_supplier.get(key)
        if existing is None or bid.total_price < existing.total_price:
            best_by_supplier[key] = bid

    return sorted(
        best_by_supplier.values(),
        key=lambda b: (b.total_price, b.submitted_at or datetime.max)
    )


def get_supplier_rankings(bids: List[Bid]) -> List[str]:
    return [b.supplier_name.strip().lower() for b in get_ranked_best_bids(bids)]


def evaluate_and_apply_extension(
    rfq: RFQ,
    new_bid: Bid,
    previous_bids: List[Bid]
) -> Tuple[bool, Optional[str], Optional[datetime], Optional[datetime]]:
    if not rfq.is_british_auction:
        return False, None, None, None

    now = datetime.utcnow()
    x_minutes = rfq.trigger_window_minutes
    y_minutes = rfq.extension_duration_minutes
    trigger_rule = rfq.extension_trigger

    window_start = rfq.bid_close_time - timedelta(minutes=x_minutes)
    if not (window_start <= now <= rfq.bid_close_time):
        return False, None, None, None

    should_extend = False
    reason = ""

    if trigger_rule == "BID_RECEIVED":
        should_extend = True
        reason = (
            f"Bid of ₹{new_bid.total_price:,.2f} received from "
            f"'{new_bid.supplier_name}' within the {x_minutes} min trigger window."
        )

    elif trigger_rule == "ANY_RANK_CHANGE":
        old_rankings = get_supplier_rankings(previous_bids)
        new_rankings = get_supplier_rankings(previous_bids + [new_bid])

        if old_rankings != new_rankings:
            should_extend = True
            reason = (
                f"Supplier ranking changed within the {x_minutes} min window "
                f"following bid by '{new_bid.supplier_name}'."
            )
        else:
            reason = "Bid submitted, but supplier rankings remained unchanged."

    elif trigger_rule == "L1_RANK_CHANGE":
        old_ranked = get_ranked_best_bids(previous_bids)
        new_ranked = get_ranked_best_bids(previous_bids + [new_bid])

        old_l1 = old_ranked[0].supplier_name.strip().lower() if old_ranked else None
        new_l1 = new_ranked[0].supplier_name.strip().lower() if new_ranked else None

        if old_l1 != new_l1:
            should_extend = True
            reason = (
                f"L1 (Lowest Bidder) changed to '{new_ranked[0].supplier_name}' "
                f"with a quote of ₹{new_ranked[0].total_price:,.2f}."
            )
        else:
            reason = (
                f"Bid placed by '{new_bid.supplier_name}', "
                f"but L1 supplier remained '{old_ranked[0].supplier_name}'."
            )

    if not should_extend:
        return False, reason, None, None

    old_close = rfq.bid_close_time
    proposed_close = old_close + timedelta(minutes=y_minutes)

    if proposed_close > rfq.forced_bid_close_time:
        new_close = rfq.forced_bid_close_time
        capped_reason = (
            f"{reason} (Auction extended to hard cap at Forced Close Time: "
            f"{new_close.strftime('%Y-%m-%d %H:%M:%S UTC')})"
        )
    else:
        new_close = proposed_close
        capped_reason = (
            f"{reason} (Auction extended by {y_minutes} minutes to "
            f"{new_close.strftime('%Y-%m-%d %H:%M:%S UTC')})"
        )

    if new_close > old_close:
        rfq.bid_close_time = new_close
        return True, capped_reason, old_close, new_close

    return (
        False,
        "Auction has already reached the Forced Bid Close Time and cannot be extended further.",
        old_close,
        old_close,
    )
