import json
from datetime import datetime
from typing import Optional, List, Any
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from app.schemas.category import CategoryResponse
from app.schemas.review import ReviewResponse


class TimeSlot(BaseModel):
    """A serving window. end <= start means it runs past midnight; "00:00"/"24:00" = midnight."""

    start: str = Field(..., pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    end: str = Field(..., pattern=r"^(([01]\d|2[0-3]):[0-5]\d|24:00)$")


def _parse_slots(v: Any) -> List[Any]:
    if v is None:
        return []
    if isinstance(v, str):
        if not v.strip():
            return []
        try:
            v = json.loads(v)
        except Exception:
            return []
    return v if isinstance(v, list) else []


class MenuItemBase(BaseModel):
    category_id: int
    name: str = Field(..., min_length=1, max_length=150)
    short_description: Optional[str] = Field(None, max_length=255)
    description: Optional[str] = None
    price: float = Field(..., ge=0.0)
    original_price: Optional[float] = Field(None, ge=0.0)
    is_combo: bool = False
    combo_items: Optional[str] = None
    is_daily_offer: bool = False
    offer_days: Optional[str] = None
    image_url: Optional[str] = None
    images: List[str] = Field(default_factory=list)
    is_available: bool = True
    is_featured: bool = False
    is_popular: bool = False
    is_bestseller: bool = False
    display_order: int = Field(default=0, ge=0)
    preparation_time: Optional[str] = Field(None, max_length=50)
    tags: Optional[str] = Field(None, max_length=255)
    is_vegetarian: bool = False
    available_slots: List[TimeSlot] = Field(default_factory=list)

    @field_validator("available_slots", mode="before")
    @classmethod
    def parse_available_slots(cls, v: Any) -> List[Any]:
        return _parse_slots(v)


class MenuItemCreate(MenuItemBase):
    slug: Optional[str] = None


class MenuItemUpdate(BaseModel):
    category_id: Optional[int] = None
    name: Optional[str] = Field(None, min_length=1, max_length=150)
    slug: Optional[str] = None
    short_description: Optional[str] = Field(None, max_length=255)
    description: Optional[str] = None
    price: Optional[float] = Field(None, ge=0.0)
    original_price: Optional[float] = Field(None, ge=0.0)
    is_combo: Optional[bool] = None
    combo_items: Optional[str] = None
    is_daily_offer: Optional[bool] = None
    offer_days: Optional[str] = None
    image_url: Optional[str] = None
    images: Optional[List[str]] = None
    is_available: Optional[bool] = None
    is_featured: Optional[bool] = None
    is_popular: Optional[bool] = None
    is_bestseller: Optional[bool] = None
    display_order: Optional[int] = Field(None, ge=0)
    preparation_time: Optional[str] = Field(None, max_length=50)
    tags: Optional[str] = Field(None, max_length=255)
    is_vegetarian: Optional[bool] = None
    is_active: Optional[bool] = None
    available_slots: Optional[List[TimeSlot]] = None


class MenuItemAvailabilityUpdate(BaseModel):
    is_available: bool


class MenuItemResponse(MenuItemBase):
    id: int
    slug: str
    rating: float = 0.0
    review_count: int = 0
    is_active: bool = True
    category_name: Optional[str] = None
    # Set on customer menu responses when a dish is switched off by its timing:
    # "closed" (restaurant outside opening hours) or "outside_hours" (dish not served now)
    schedule_status: Optional[str] = None
    available_from: Optional[str] = None  # next "HH:MM" it becomes available
    created_at: datetime
    updated_at: datetime

    @field_validator("images", mode="before")
    @classmethod
    def parse_images(cls, v: Any) -> List[str]:
        if isinstance(v, list):
            return [str(u) for u in v if u]
        if isinstance(v, str) and v.strip():
            try:
                parsed = json.loads(v)
                if isinstance(parsed, list):
                    return [str(u) for u in parsed if u]
            except Exception:
                pass
        return []

    @model_validator(mode="after")
    def sync_image_fields(self) -> "MenuItemResponse":
        # If images list is empty but image_url exists, populate images
        if not self.images and self.image_url:
            self.images = [self.image_url]
        # If image_url is empty but images has items, use first as image_url
        elif self.images and not self.image_url:
            self.image_url = self.images[0]
        return self

    model_config = ConfigDict(from_attributes=True)


class MenuItemDetailResponse(MenuItemResponse):
    category: Optional[CategoryResponse] = None
    reviews: List[ReviewResponse] = []


class ImageSearchResult(BaseModel):
    url: str
    thumb_url: Optional[str] = None
    title: Optional[str] = None
    source: Optional[str] = None


class ImageSearchResponse(BaseModel):
    query: str
    count: int
    results: List[ImageSearchResult]
