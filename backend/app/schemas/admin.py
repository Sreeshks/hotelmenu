from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


ROLE_PATTERN = "^(super_admin|admin|owner|staff|sales|technical)$"


class AdminBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    role: str = Field(default="owner", pattern=ROLE_PATTERN)
    is_active: bool = True


class AdminCreate(AdminBase):
    password: str = Field(..., min_length=6, max_length=128)


class AdminUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=100)
    email: Optional[EmailStr] = None
    role: Optional[str] = Field(None, pattern=ROLE_PATTERN)
    is_active: Optional[bool] = None
    password: Optional[str] = Field(None, min_length=6, max_length=128)


class RestaurantSummary(BaseModel):
    id: int
    name: str
    slug: str

    model_config = ConfigDict(from_attributes=True)


class AdminResponse(AdminBase):
    id: int
    restaurant_id: Optional[int] = None
    restaurant: Optional[RestaurantSummary] = None
    permissions: List[str] = Field(default_factory=list, validation_alias="permission_list")
    platform_permissions: List[str] = Field(default_factory=list, validation_alias="platform_permission_list")
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


class TeamMemberCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    role: str = Field(default="staff", pattern="^(owner|staff)$")
    permissions: List[str] = Field(default_factory=list)


class TeamMemberUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=100)
    role: Optional[str] = Field(None, pattern="^(owner|staff)$")
    permissions: Optional[List[str]] = None
    is_active: Optional[bool] = None
    password: Optional[str] = Field(None, min_length=6, max_length=128)


class ClearDataRequest(BaseModel):
    target: str = Field(
        default="all",
        pattern="^(all|products|categories)$",
        description="Scope of catalog data to clear: 'all', 'products', or 'categories'",
    )


class ClearDataResponse(BaseModel):
    items_deleted: int
    categories_deleted: int
    reviews_deleted: int
    target: str
    message: str

