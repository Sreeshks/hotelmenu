import json
from app.core.tenant import get_tenant, set_tenant, scope_to_qr_token
from app.core.limits import check_limit
from typing import Optional, List, Tuple, Dict, Any
from sqlalchemy.orm import Session
from app.models.category import Category
from app.models.menu_item import MenuItem
from app.schemas.category import CategoryCreate, CategoryUpdate, CategoryReorderItem
from app.schemas.menu_item import MenuItemCreate, MenuItemUpdate, MenuItemAvailabilityUpdate
from app.schemas.customer_menu import CustomerMenuResponse, CustomerLocationInfo
from app.schemas.category import CategoryResponse
from app.schemas.menu_item import MenuItemResponse
from app.services.schedule_service import build_context, apply_to_response as apply_schedule
from app.schemas.banner import BannerResponse
from app.repositories.category_repository import CategoryRepository
from app.repositories.menu_item_repository import MenuItemRepository
from app.repositories.banner_repository import BannerRepository
from app.repositories.location_repository import LocationRepository
from app.services.realtime_service import manager
from app.services.settings_service import settings_service
from app.core.exceptions import NotFoundError, ConflictError
from app.utils.slug import slugify


class MenuService:
    def __init__(self, db: Session):
        self.db = db
        self.category_repo = CategoryRepository(db)
        self.menu_item_repo = MenuItemRepository(db)
        self.banner_repo = BannerRepository(db)
        self.location_repo = LocationRepository(db)

    # ------------------ CATEGORIES ------------------

    def create_category(self, data: CategoryCreate) -> Category:
        check_limit(self.db, "categories")
        slug = data.slug or slugify(data.name)
        existing = self.category_repo.get_by_slug(slug)
        if existing:
            slug = f"{slug}-{self.category_repo.count() + 1}"

        category = Category(
            name=data.name,
            slug=slug,
            description=data.description,
            icon=data.icon,
            image=data.image,
            display_order=data.display_order,
            is_active=data.is_active,
            available_slots=json.dumps([s.model_dump() for s in data.available_slots]) if data.available_slots else None,
        )
        created = self.category_repo.create(category)
        manager.increment_menu_version(self.db)
        return created

    def update_category(self, id: int, data: CategoryUpdate) -> Category:
        category = self.category_repo.get_by_id(id)
        if not category:
            raise NotFoundError("Category not found", error_code="CATEGORY_NOT_FOUND")

        update_data = data.model_dump(exclude_unset=True)
        if "name" in update_data and not update_data.get("slug"):
            update_data["slug"] = slugify(update_data["name"])

        if "available_slots" in update_data:
            slots = update_data.pop("available_slots")
            category.available_slots = json.dumps(slots) if slots else None

        for field, value in update_data.items():
            setattr(category, field, value)

        updated = self.category_repo.update(category)
        manager.increment_menu_version(self.db)
        return updated

    def set_category_status(self, id: int, is_active: bool) -> Category:
        category = self.category_repo.get_by_id(id)
        if not category:
            raise NotFoundError("Category not found", error_code="CATEGORY_NOT_FOUND")

        category.is_active = is_active
        updated = self.category_repo.update(category)
        manager.increment_menu_version(self.db)
        return updated

    def reorder_categories(self, items: List[CategoryReorderItem]) -> None:
        reorder_list = [{"id": item.id, "display_order": item.display_order} for item in items]
        self.category_repo.reorder(reorder_list)
        manager.increment_menu_version(self.db)

    def delete_category(self, id: int, hard: bool = True) -> None:
        category = self.category_repo.get_by_id(id)
        if not category:
            raise NotFoundError("Category not found", error_code="CATEGORY_NOT_FOUND")

        if hard:
            self.category_repo.delete(category)
        else:
            category.is_active = False
            self.category_repo.update(category)
        manager.increment_menu_version(self.db)

    # ------------------ MENU ITEMS ------------------

    def create_menu_item(self, data: MenuItemCreate) -> MenuItem:
        check_limit(self.db, "products")
        # Validate category exists
        cat = self.category_repo.get_by_id(data.category_id)
        if not cat:
            raise NotFoundError("Category does not exist", error_code="CATEGORY_NOT_FOUND")

        slug = data.slug or slugify(data.name)
        existing = self.menu_item_repo.get_by_slug(slug)
        if existing:
            slug = f"{slug}-{self.menu_item_repo.count() + 1}"

        images_json = None
        first_img = data.image_url
        if data.images:
            valid_imgs = [img for img in data.images if img][:3]
            if valid_imgs:
                images_json = json.dumps(valid_imgs)
                if not first_img:
                    first_img = valid_imgs[0]
        elif first_img:
            images_json = json.dumps([first_img])

        item = MenuItem(
            category_id=data.category_id,
            name=data.name,
            slug=slug,
            short_description=data.short_description,
            description=data.description,
            price=data.price,
            original_price=data.original_price,
            is_combo=data.is_combo,
            combo_items=data.combo_items,
            is_daily_offer=data.is_daily_offer,
            offer_days=data.offer_days,
            image_url=first_img,
            images=images_json,
            is_available=data.is_available,
            is_featured=data.is_featured,
            is_popular=data.is_popular,
            is_bestseller=data.is_bestseller,
            display_order=data.display_order,
            preparation_time=data.preparation_time,
            tags=data.tags,
            is_vegetarian=data.is_vegetarian,
            available_slots=json.dumps([s.model_dump() for s in data.available_slots]) if data.available_slots else None,
            is_active=True,
        )
        created = self.menu_item_repo.create(item)
        manager.increment_menu_version(self.db)
        return created

    def update_menu_item(self, id: int, data: MenuItemUpdate) -> MenuItem:
        item = self.menu_item_repo.get_by_id(id)
        if not item:
            raise NotFoundError("Menu item not found", error_code="MENU_ITEM_NOT_FOUND")

        update_data = data.model_dump(exclude_unset=True)
        if "category_id" in update_data:
            cat = self.category_repo.get_by_id(update_data["category_id"])
            if not cat:
                raise NotFoundError("Category does not exist", error_code="CATEGORY_NOT_FOUND")

        if "name" in update_data and not update_data.get("slug"):
            update_data["slug"] = slugify(update_data["name"])

        if "images" in update_data:
            imgs = update_data.pop("images")
            if imgs is not None:
                valid_imgs = [img for img in imgs if img][:3]
                item.images = json.dumps(valid_imgs) if valid_imgs else None
                if valid_imgs and not update_data.get("image_url"):
                    item.image_url = valid_imgs[0]
                elif not valid_imgs and not update_data.get("image_url"):
                    item.image_url = None

        if "available_slots" in update_data:
            slots = update_data.pop("available_slots")
            item.available_slots = json.dumps(slots) if slots else None

        if "image_url" in update_data and "images" not in update_data:
            new_img = update_data.get("image_url")
            if new_img and not item.images:
                item.images = json.dumps([new_img])

        for field, value in update_data.items():
            setattr(item, field, value)

        updated = self.menu_item_repo.update(item)
        manager.increment_menu_version(self.db)
        return updated

    async def update_availability(self, id: int, is_available: bool) -> MenuItem:
        """
        Extremely important live stock flow:
        1. Update database
        2. Commit transaction
        3. Increment menu version
        4. Broadcast WebSocket event to all connected customer clients
        5. Return updated item
        """
        item = self.menu_item_repo.get_by_id(id)
        if not item:
            raise NotFoundError("Menu item not found", error_code="MENU_ITEM_NOT_FOUND")

        item.is_available = is_available
        updated = self.menu_item_repo.update(item)
        manager.increment_menu_version(self.db)

        # Broadcast live availability change
        await manager.broadcast(
                restaurant_id=get_tenant(self.db),
            event="MENU_ITEM_AVAILABILITY_CHANGED",
            data={
                "menu_item_id": updated.id,
                "name": updated.name,
                "is_available": updated.is_available,
            },
        )
        return updated

    def delete_menu_item(self, id: int, hard: bool = True) -> None:
        item = self.menu_item_repo.get_by_id(id)
        if not item:
            raise NotFoundError("Menu item not found", error_code="MENU_ITEM_NOT_FOUND")

        if hard:
            self.menu_item_repo.delete(item)
        else:
            item.is_active = False
            self.menu_item_repo.update(item)
        manager.increment_menu_version(self.db)

    # ------------------ CUSTOMER MENU RETRIEVAL ------------------

    def get_customer_menu(self, qr_token: str) -> CustomerMenuResponse:
        # Resolve the restaurant from the scanned QR token, then scope every query to it
        if get_tenant(self.db) is None:
            scope_to_qr_token(self.db, qr_token)
        location = self.location_repo.get_by_qr_token(qr_token)
        if not location and get_tenant(self.db) is None:
            location = self.location_repo.get_default_location()
        if location is not None and get_tenant(self.db) is None:
            set_tenant(self.db, location.restaurant_id)
        if location is not None and location.restaurant_id is not None:
            from app.models.restaurant import Restaurant

            owner = self.db.query(Restaurant).filter(Restaurant.id == location.restaurant_id).first()
            if owner is not None and not owner.is_active:
                raise NotFoundError("Menu is currently unavailable", error_code="RESTAURANT_SUSPENDED")

        if not location:
            raise NotFoundError(
                "Menu is currently unavailable",
                error_code="LOCATION_NOT_FOUND",
            )

        categories = self.category_repo.get_active_categories()
        banners = self.banner_repo.get_active_banners()
        items, _ = self.menu_item_repo.filter_items(is_active=True, limit=500)

        rest_settings = settings_service.get_for(self.db)
        location_info = CustomerLocationInfo(
            id=location.id,
            name=location.name or rest_settings.get("restaurant_name", "Koottu Curry Restaurant"),
            type=location.location_type,
            table_number=location.table_number,
            room_number=location.room_number,
            restaurant_name=rest_settings.get("restaurant_name") or location.name or "Koottu Curry Restaurant",
            tagline=rest_settings.get("tagline", "Authentic Kerala, Malabar & Arabic Cuisine"),
            address=rest_settings.get("address", "Mabelah Sanayya / Musannah"),
            city=rest_settings.get("city", "Oman"),
            phone=rest_settings.get("phone", "+968 9111 0588"),
            whatsapp_number=rest_settings.get("whatsapp_number") or rest_settings.get("phone", "+968 9111 0588"),
            online_ordering_enabled=rest_settings.get("online_ordering_enabled", True),
            reviews_enabled=rest_settings.get("reviews_enabled", True),
            hours=rest_settings.get("dining_hours", "Daily 06:00 AM – 12:00 AM"),
            currency=rest_settings.get("currency", "OMR "),
            wifi_ssid=rest_settings.get("wifi_ssid", "KoottuCurry-Guest"),
            logo_url=rest_settings.get("logo_url"),
            theme_preset=rest_settings.get("theme_preset", "maroon"),
            primary_color=rest_settings.get("primary_color", "#800020"),
            secondary_color=rest_settings.get("secondary_color", "#D4AF37"),
            accent_color=rest_settings.get("accent_color", "#5B0618"),
        )


        schedule = build_context(rest_settings)
        location_info.is_open_now = schedule.is_open
        location_info.opens_at = schedule.opens_at
        location_info.auto_schedule_enabled = schedule.enabled

        # Time-limited categories (e.g. Breakfast 08:00-11:00) are hidden with their dishes outside their window
        visible_categories = [c for c in categories if schedule.category_visible(c.available_slots)]
        hidden_category_ids = {c.id for c in categories} - {c.id for c in visible_categories}
        cat_responses = [CategoryResponse.model_validate(c) for c in visible_categories]
        items = [i for i in items if i.category_id not in hidden_category_ids]

        # Use the restaurant's local time (Oman), not the server clock, for day/time rules
        today_day_name = schedule.now.strftime("%A")
        current_time_str = schedule.now.strftime("%H:%M")

        banner_responses: List[BannerResponse] = []
        for b in banners:
            # Schedule day filter
            sched_days = getattr(b, "schedule_days", None)
            if sched_days:
                days_list = [d.strip().lower() for d in sched_days.split(",") if d.strip()]
                if days_list and "all" not in days_list and "everyday" not in days_list and today_day_name.lower() not in days_list:
                    continue

            # Active time window filter (e.g. 06:00 to 11:30 for breakfast)
            start_time = getattr(b, "start_time", None)
            end_time = getattr(b, "end_time", None)
            if start_time and current_time_str < start_time:
                continue
            if end_time and current_time_str > end_time:
                continue

            banner_responses.append(BannerResponse.model_validate(b))

        item_responses: List[MenuItemResponse] = []
        featured_responses: List[MenuItemResponse] = []
        popular_responses: List[MenuItemResponse] = []
        bestseller_responses: List[MenuItemResponse] = []
        today_offers_responses: List[MenuItemResponse] = []
        combo_responses: List[MenuItemResponse] = []

        for item in items:
            resp = MenuItemResponse.model_validate(item)
            resp.category_name = item.category.name if item.category else None
            apply_schedule(resp, item, schedule)
            item_responses.append(resp)
            if item.is_featured:
                featured_responses.append(resp)
            if item.is_popular:
                popular_responses.append(resp)
            if item.is_bestseller:
                bestseller_responses.append(resp)
            if item.is_combo:
                combo_responses.append(resp)
            if getattr(item, "is_daily_offer", False):
                offer_days = getattr(item, "offer_days", "") or ""
                days_list = [d.strip().lower() for d in offer_days.split(",") if d.strip()]
                if not days_list or "all" in days_list or "daily" in days_list or today_day_name.lower() in days_list:
                    today_offers_responses.append(resp)

        return CustomerMenuResponse(
            location=location_info,
            categories=cat_responses,
            banners=banner_responses,
            menu_items=item_responses,
            featured_items=featured_responses,
            popular_items=popular_responses,
            bestsellers=bestseller_responses,
            today_offers=today_offers_responses,
            combo_offers=combo_responses,
            today_day_name=today_day_name,
        )

    # ------------------ CATALOG DATA CLEARING ------------------

    async def clear_catalog_data(self, target: str = "all") -> Dict[str, Any]:
        """
        Clears catalog data based on target ('all', 'products', 'categories').
        - 'products': Deletes all menu items and their associated reviews. Categories remain intact.
        - 'categories': Deletes all categories and all menu items.
        - 'all': Deletes all categories and all menu items.
        """
        from app.models.review import Review, ReviewImage

        items_deleted = 0
        categories_deleted = 0
        reviews_deleted = 0

        # When clearing products or all/categories, clean up reviews referencing menu items first
        if target in ("all", "products", "categories"):
            menu_item_reviews = self.db.query(Review).filter(Review.menu_item_id.isnot(None)).all()
            if menu_item_reviews:
                rev_ids = [r.id for r in menu_item_reviews]
                self.db.query(ReviewImage).filter(ReviewImage.review_id.in_(rev_ids)).delete(synchronize_session=False)
                reviews_deleted = self.db.query(Review).filter(Review.id.in_(rev_ids)).delete(synchronize_session=False)

            items_deleted = self.db.query(MenuItem).delete(synchronize_session=False)

        if target in ("all", "categories"):
            categories_deleted = self.db.query(Category).delete(synchronize_session=False)

        self.db.commit()

        # Increment global menu version so clients invalidate cache
        manager.increment_menu_version(self.db)

        # Broadcast real-time change event via WebSockets
        try:
            await manager.broadcast(
                restaurant_id=get_tenant(self.db),
                event="MENU_CATALOG_CLEARED",
                data={
                    "target": target,
                    "items_deleted": items_deleted,
                    "categories_deleted": categories_deleted,
                },
            )
        except Exception:
            pass

        parts = []
        if items_deleted:
            parts.append(f"{items_deleted} product(s)")
        if categories_deleted:
            parts.append(f"{categories_deleted} category(ies)")

        detail = " and ".join(parts) if parts else "0 records"
        message = f"Successfully cleared {detail}."

        return {
            "items_deleted": items_deleted,
            "categories_deleted": categories_deleted,
            "reviews_deleted": reviews_deleted,
            "target": target,
            "message": message,
        }

