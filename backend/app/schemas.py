from datetime import datetime, timezone
from typing import Annotated, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, PlainSerializer, field_validator


def serialize_utc(dt: datetime) -> str:
    if dt.tzinfo is None:
        return dt.isoformat() + "Z"
    return dt.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


UTCDatetime = Annotated[datetime, PlainSerializer(serialize_utc, return_type=str)]


class BidCreate(BaseModel):
    supplier_name: str = Field(..., min_length=2)
    carrier_name: str = Field(..., min_length=2)
    freight_charges: float = Field(..., ge=0)
    origin_charges: float = Field(0.0, ge=0)
    destination_charges: float = Field(0.0, ge=0)
    transit_time: str = Field(..., min_length=1)
    validity_of_quote: str = Field(..., min_length=1)


class BidResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    rfq_id: int
    supplier_name: str
    carrier_name: str
    freight_charges: float
    origin_charges: float
    destination_charges: float
    total_price: float
    transit_time: str
    validity_of_quote: str
    submitted_at: UTCDatetime
    rank: Optional[str] = None


class ActivityLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    rfq_id: int
    action_type: str
    supplier_name: Optional[str] = None
    bid_amount: Optional[float] = None
    old_close_time: Optional[UTCDatetime] = None
    new_close_time: Optional[UTCDatetime] = None
    reason: str
    created_at: UTCDatetime


class RFQCreate(BaseModel):
    reference_id: str = Field(..., min_length=2)
    name: str = Field(..., min_length=2)
    pickup_date: str
    bid_start_time: datetime
    bid_close_time: datetime
    forced_bid_close_time: datetime
    trigger_window_minutes: int = Field(10, gt=0)
    extension_duration_minutes: int = Field(5, gt=0)
    extension_trigger: Literal["BID_RECEIVED", "ANY_RANK_CHANGE", "L1_RANK_CHANGE"] = "BID_RECEIVED"
    is_british_auction: bool = True

    @field_validator("bid_start_time", "bid_close_time", "forced_bid_close_time", mode="after")
    @classmethod
    def normalize_utc(cls, v: datetime) -> datetime:
        if v.tzinfo is not None:
            return v.astimezone(timezone.utc).replace(tzinfo=None)
        return v

    @field_validator("bid_close_time")
    @classmethod
    def validate_close_time(cls, v, info):
        bid_start = info.data.get("bid_start_time")
        if bid_start and v <= bid_start:
            raise ValueError("Bid Close Time must be later than Bid Start Time")
        return v

    @field_validator("forced_bid_close_time")
    @classmethod
    def validate_forced_close(cls, v, info):
        bid_close = info.data.get("bid_close_time")
        if bid_close and v <= bid_close:
            raise ValueError("Forced Bid Close Time must always be greater than Bid Close Time")
        return v


class RFQListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    reference_id: str
    name: str
    pickup_date: str
    bid_start_time: UTCDatetime
    bid_close_time: UTCDatetime
    forced_bid_close_time: UTCDatetime
    current_lowest_bid: Optional[float] = None
    status: str
    total_bids: int = 0
    trigger_window_minutes: int
    extension_duration_minutes: int
    extension_trigger: str


class RFQResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    reference_id: str
    name: str
    pickup_date: str
    bid_start_time: UTCDatetime
    bid_close_time: UTCDatetime
    forced_bid_close_time: UTCDatetime
    trigger_window_minutes: int
    extension_duration_minutes: int
    extension_trigger: str
    is_british_auction: bool
    status: str
    created_at: UTCDatetime
    current_lowest_bid: Optional[float] = None
    current_l1_supplier: Optional[str] = None
    bids: List[BidResponse] = []
    activity_logs: List[ActivityLogResponse] = []
