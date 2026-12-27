from typing import Optional, Dict, Any, List
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_admin, get_platform_admin
from app.models.admin import Admin
from app.schemas.common import ApiResponse
from app.services.settings_service import settings_service
from app.schemas.schedule import TimeSlot
from app.services.realtime_service import manager
from app.core.tenant import get_tenant, tenant_from_qr_header

public_router = APIRouter(prefix="/settings", tags=["Settings"])
admin_router = APIRouter(prefix="/admin/settings", tags=["Admin Settings"])


class SettingsUpdateRequest(BaseModel):
    restaurant_name: Optional[str] = None
    tagline: Optional[str] = None
    currency: Optional[str] = None
    dining_hours: Optional[str] = None
    phone: Optional[str] = None
    whatsapp_number: Optional[str] = None
    online_ordering_enabled: Optional[bool] = None
    reviews_enabled: Optional[bool] = None
    address: Optional[str] = None
    city: Optional[str] = None
    wifi_ssid: Optional[str] = None
    logo_url: Optional[str] = None
    theme_preset: Optional[str] = None
    primary_color: Optional[str] = None
    secondary_color: Optional[str] = None
    accent_color: Optional[str] = None
    auto_schedule_enabled: Optional[bool] = None
    timezone: Optional[str] = None
    opening_hours: Optional[List[TimeSlot]] = None


@public_router.get(
    "",
    response_model=ApiResponse[Dict[str, Any]],
    summary="Get Public Restaurant Settings",
    description="Returns public restaurant settings including active currency symbol, restaurant name, and hours.",
)
def get_public_settings(db: Session = Depends(get_db), _tenant=Depends(tenant_from_qr_header)):
    data = settings_service.get_for(db)
    return ApiResponse(success=True, message="Settings retrieved successfully", data=data)


@admin_router.get(
    "",
    response_model=ApiResponse[Dict[str, Any]],
    summary="Get Admin Restaurant Settings",
    description="Returns all configuration settings for admin management.",
)
def get_admin_settings(db: Session = Depends(get_db), current_admin: Admin = Depends(get_current_admin)):
    data = settings_service.get_for(db)
    return ApiResponse(success=True, message="Settings retrieved successfully", data=data)


@admin_router.put(
    "",
    response_model=ApiResponse[Dict[str, Any]],
    summary="Update Restaurant Settings (Admin)",
    description="Updates restaurant settings such as currency symbol, establishment name, and timings.",
)
async def update_admin_settings(
    payload: SettingsUpdateRequest,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin),
):
    updates = payload.model_dump(exclude_unset=True)
    if "timezone" in updates and updates["timezone"]:
        try:
            from zoneinfo import ZoneInfo

            ZoneInfo(updates["timezone"])
        except Exception:
            raise HTTPException(status_code=422, detail=f"Unknown timezone: {updates['timezone']}")
    updated = settings_service.update_for(db, updates)
    manager.increment_menu_version(db)
    try:
        await manager.broadcast("SETTINGS_UPDATED", restaurant_id=get_tenant(db), data=updated)
        await manager.broadcast("MENU_VERSION_UPDATED", restaurant_id=get_tenant(db), data={"version": "updated"})
    except Exception:
        pass
    return ApiResponse(success=True, message="Settings updated successfully", data=updated)


@admin_router.get(
    "/backup/stats",
    response_model=ApiResponse[Dict[str, Any]],
    summary="Get Database Backup Stats",
    description="Returns record counts per table and current database engine.",
)
def get_database_stats(
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin),
):
    from app.services.backup_service import backup_service
    stats = backup_service.get_database_stats(db)
    return ApiResponse(success=True, message="Database stats retrieved successfully", data=stats)


@admin_router.get(
    "/backup/download",
    summary="Download Database SQL Backup",
    description="Generates and downloads a complete SQL dump of the database.",
)
def download_database_backup(
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_platform_admin),
):
    import datetime
    from fastapi.responses import Response
    from app.services.backup_service import backup_service

    sql_dump = backup_service.generate_sql_dump(db)
    timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = f"hotel_menu_database_backup_{timestamp}.sql"
    return Response(
        content=sql_dump,
        media_type="application/sql",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-cache",
        },
    )


@admin_router.get(
    "/backup/download-json",
    summary="Download Database JSON Export",
    description="Generates and downloads a structured JSON export of all tables.",
)
def download_database_json(
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin),
):
    import datetime
    import json
    from fastapi.responses import Response
    from app.services.backup_service import backup_service

    export_dict = backup_service.generate_json_export(db)
    json_str = json.dumps(export_dict, indent=2, ensure_ascii=False)
    timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = f"hotel_menu_data_export_{timestamp}.json"
    return Response(
        content=json_str,
        media_type="application/json",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-cache",
        },
    )
