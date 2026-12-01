"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, RefreshCw, QrCode } from "lucide-react";
import { Header } from "@/components/header/Header";
import { HeroBanner } from "@/components/hero/HeroBanner";
import { FilterModal, FilterState } from "@/components/menu/FilterModal";
import { CategoryNav } from "@/components/categories/CategoryNav";
import { DailyOffersSection } from "@/components/menu/DailyOffersSection";
import { PopularDishes } from "@/components/menu/PopularDishes";
import { MenuSection } from "@/components/menu/MenuSection";
import { ItemDetailModal } from "@/components/menu/ItemDetailModal";
import { ReviewSection } from "@/components/reviews/ReviewSection";
import { RateExperienceModal } from "@/components/reviews/RateExperienceModal";
import { RestaurantInfo } from "@/components/restaurant/RestaurantInfo";
import { BottomNav, BottomNavTab } from "@/components/navigation/BottomNav";
import { MobileSearchModal } from "@/components/menu/MobileSearchModal";
import { MoreDrawer } from "@/components/navigation/MoreDrawer";
import { FullMenuSkeleton } from "@/components/common/LoadingSkeleton";
import { menuService } from "@/services/menu";
import { reviewService } from "@/services/reviews";
import { restaurantService } from "@/services/restaurant";
import { useCustomerWebSocket } from "@/components/providers/WebSocketProvider";
import { MenuItem, Category, Banner } from "@/types";
import { formatClock } from "@/lib/utils";
import { DEFAULT_RESTAURANT } from "@/lib/constants";
import { applyThemeColors } from "@/lib/theme";
import { useCart } from "@/components/cart/CartContext";
import { useToast } from "@/components/common/Toast";

export default function CustomerMenuPage() {
  const params = useParams();
  const router = useRouter();
  const qrToken = typeof params?.qr_token === "string" ? params.qr_token : "";

  const { setActiveToken } = useCustomerWebSocket();
  const { setConfig } = useCart();
  const { addToast } = useToast();

  // Register token for real-time WebSocket live stock sync
  useEffect(() => {
    if (qrToken) {
      setActiveToken(qrToken);
    }
  }, [qrToken, setActiveToken]);

  // Fetch full digital menu for this QR location
  const {
    data: menuData,
    isLoading: isLoadingMenu,
    isError,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ["customer-menu", qrToken],
    queryFn: () => menuService.getMenuByToken(qrToken),
    enabled: !!qrToken,
    staleTime: 1000 * 60 * 2,
    // Re-check every minute so dishes switch on/off by their timings without a reload
    refetchInterval: 60 * 1000,
  });

  // Fetch guest reviews for testimonial section
  const { data: reviewsResponse } = useQuery({
    queryKey: ["customer-reviews"],
    queryFn: () => reviewService.getReviews({ limit: 6 }),
    enabled: menuData?.location?.reviews_enabled !== false,
  });

  // Dynamically apply restaurant brand theme colors and order configuration
  useEffect(() => {
    if (menuData?.location) {
      applyThemeColors(
        menuData.location.primary_color,
        menuData.location.secondary_color,
        menuData.location.accent_color
      );
      setConfig({
        onlineOrderingEnabled: menuData.location.online_ordering_enabled !== false,
        whatsappNumber: menuData.location.whatsapp_number,
        restaurantName: menuData.location.restaurant_name,
        locationName: menuData.location.name,
        tableNumber: menuData.location.table_number,
        roomNumber: menuData.location.room_number,
        currency: menuData.location.currency,
      });
    }
  }, [menuData?.location, setConfig]);

  // State: Navigation & Modals
  const [activeNavTab, setActiveNavTab] = useState<BottomNavTab>("home");
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [selectedItemForDetail, setSelectedItemForDetail] = useState<MenuItem | null>(null);
  const [isRateModalOpen, setIsRateModalOpen] = useState(false);
  const [preselectedDishForRate, setPreselectedDishForRate] = useState<MenuItem | null>(null);

  // Sync selected item with live real-time stock updates
  useEffect(() => {
    if (selectedItemForDetail && menuData?.menu_items) {
      const current = menuData.menu_items.find((i) => i.id === selectedItemForDetail.id);
      if (current && current.is_available !== selectedItemForDetail.is_available) {
        setSelectedItemForDetail(current);
      }
    }
  }, [menuData?.menu_items, selectedItemForDetail]);

  // Check URL query for direct search trigger from other views
  useEffect(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get("search") === "open" || urlParams.get("focusSearch") === "true") {
        setIsSearchModalOpen(true);
        setActiveNavTab("search");
        window.history.replaceState({}, "", window.location.pathname);
      }
    }
  }, []);

  // State: Category & Search & Filters
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState<string>("");

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery.trim());
    }, 250);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  const isSearchActive = debouncedSearchQuery.length > 0;

  // Search API query with SQL LIKE matching
  const {
    data: searchApiItems,
    isLoading: isSearchingDishes,
    isFetching: isFetchingSearch,
  } = useQuery({
    queryKey: ["menu-search-dishes", qrToken, debouncedSearchQuery, selectedCategoryId],
    queryFn: () =>
      menuService.searchMenuItems({
        search: debouncedSearchQuery,
        qr_token: qrToken,
        category_id: selectedCategoryId || undefined,
        limit: 100,
      }),
    enabled: isSearchActive,
    staleTime: 1000 * 30,
  });

  const [filters, setFilters] = useState<FilterState>({
    availableOnly: false,
    onlyPopular: false,
    onlyBestseller: false,
    onlyFeatured: false,
    minRating: null,
    priceRange: "all",
  });

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.availableOnly) count++;
    if (filters.onlyPopular) count++;
    if (filters.onlyBestseller) count++;
    if (filters.onlyFeatured) count++;
    if (filters.minRating !== null) count++;
    if (filters.priceRange !== "all") count++;
    return count;
  }, [filters]);

  const [activeQuickFilter, setActiveQuickFilter] = useState<string>("all");

  const handleResetFilters = () => {
    setSearchQuery("");
    setDebouncedSearchQuery("");
    setSelectedCategoryId(null);
    setActiveQuickFilter("all");
    setFilters({
      availableOnly: false,
      onlyPopular: false,
      onlyBestseller: false,
      onlyFeatured: false,
      minRating: null,
      priceRange: "all",
    });
  };

  const handleSelectCategory = (id: number | null) => {
    setSelectedCategoryId(id);
    setSearchQuery("");
    setDebouncedSearchQuery("");

    setTimeout(() => {
      const el = document.getElementById("menu-section");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 60);
  };

  const hasTodayOffers = useMemo(() => {
    if (menuData?.today_offers && menuData.today_offers.length > 0) return true;
    const currentDay = (
      menuData?.today_day_name ||
      ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][new Date().getDay()]
    ).toLowerCase();
    return (menuData?.menu_items || []).some((item) => {
      if (item.is_daily_offer && item.offer_days) {
        const days = item.offer_days.toLowerCase();
        return days.includes("all") || days.includes("daily") || days.includes(currentDay);
      }
      return false;
    });
  }, [menuData]);

  const handleOffersClick = () => {
    if (hasTodayOffers) {
      if (selectedCategoryId !== null || searchQuery) {
        setSelectedCategoryId(null);
        setSearchQuery("");
      }
      setTimeout(() => {
        const offersEl = document.getElementById("offers-section");
        if (offersEl) {
          offersEl.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 60);
    } else {
      addToast({
        type: "info",
        title: "No Offers Today",
        message: "No special offers available today. Please check back tomorrow!",
        duration: 3500,
      });
    }
  };

  const handleQuickFilter = (type: "veg" | "bestseller" | "popular" | "topRated" | "all") => {
    setActiveQuickFilter(type);
    if (type === "all") {
      setFilters((prev) => ({
        ...prev,
        onlyPopular: false,
        onlyBestseller: false,
        minRating: null,
      }));
    } else if (type === "bestseller") {
      setFilters((prev) => ({
        ...prev,
        onlyBestseller: true,
        onlyPopular: false,
        minRating: null,
      }));
    } else if (type === "popular") {
      setFilters((prev) => ({
        ...prev,
        onlyPopular: true,
        onlyBestseller: false,
        minRating: null,
      }));
    } else if (type === "topRated") {
      setFilters((prev) => ({
        ...prev,
        minRating: 4.5,
      }));
    }
  };

  // Filter and Search Dishes
  const filteredItems = useMemo(() => {
    if (!menuData?.menu_items) return [];

    let list = menuData.menu_items;

    // If search API returned items for active search query, use those as the primary base list
    if (isSearchActive && searchApiItems) {
      list = searchApiItems;
    } else {
      // Filter by category
      if (selectedCategoryId !== null) {
        list = list.filter((item) => item.category_id === selectedCategoryId);
      }

      // Filter by search keyword client-side fallback
      if (searchQuery.trim().length > 0) {
        const q = searchQuery.toLowerCase().trim();
        list = list.filter(
          (item) =>
            item.name.toLowerCase().includes(q) ||
            item.description?.toLowerCase().includes(q) ||
            item.short_description?.toLowerCase().includes(q) ||
            item.tags?.toLowerCase().includes(q) ||
            item.category_name?.toLowerCase().includes(q)
        );
      }
    }

    // Availability filter
    if (filters.availableOnly) {
      list = list.filter((item) => item.is_available);
    }

    // Badges filters
    if (filters.onlyPopular) {
      list = list.filter((item) => item.is_popular);
    }
    if (filters.onlyBestseller) {
      list = list.filter((item) => item.is_bestseller);
    }
    if (filters.onlyFeatured) {
      list = list.filter((item) => item.is_featured);
    }

    // Min rating filter
    if (filters.minRating !== null) {
      list = list.filter((item) => item.rating >= (filters.minRating as number));
    }

    // Price range filter
    if (filters.priceRange === "under_15") {
      list = list.filter((item) => item.price < 15);
    } else if (filters.priceRange === "15_30") {
      list = list.filter((item) => item.price >= 15 && item.price <= 30);
    } else if (filters.priceRange === "above_30") {
      list = list.filter((item) => item.price > 30);
    }

    // Vegetarian quick filter
    if (activeQuickFilter === "veg") {
      list = list.filter((item) => item.is_vegetarian || (item.tags?.toLowerCase().includes("veg") && !item.tags?.toLowerCase().includes("non")));
    }

    return list;
  }, [menuData?.menu_items, selectedCategoryId, searchQuery, isSearchActive, searchApiItems, filters, activeQuickFilter]);

  // Loading Skeleton
  if (isLoadingMenu) {
    return (
      <div className="min-h-screen bg-[#F8F7F3]">
        <FullMenuSkeleton />
      </div>
    );
  }

  // Error / Invalid QR Token
  if (isError || !menuData) {
    return (
      <div className="min-h-screen bg-[#F8F7F3] flex items-center justify-center p-6 text-center">
        <div className="bg-white rounded-3xl border border-surface-border p-8 max-w-md w-full shadow-card space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto shadow-inner">
            <QrCode className="w-8 h-8" />
          </div>

          <div className="space-y-1">
            <h2 className="font-serif text-2xl font-bold text-brand-950">
              Menu Not Found
            </h2>
            <p className="text-xs text-text-secondary leading-relaxed">
              The QR code you scanned is invalid, expired, or has been deactivated by restaurant management.
            </p>
          </div>

          <div className="pt-2 flex flex-col gap-2">
            <button
              onClick={() => refetch()}
              disabled={isRefetching}
              className="inline-flex items-center justify-center gap-2 py-3 px-5 rounded-2xl bg-brand-900 hover:bg-brand-950 text-white font-semibold text-xs shadow-md transition-all"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefetching ? "animate-spin" : ""}`} />
              <span>Try Again</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { location, categories = [], banners = [], popular_items = [] } = menuData;
  const currency = location?.currency || "OMR ";
  const reviewsEnabled = location?.reviews_enabled !== false;
  const reviews = reviewsEnabled ? reviewsResponse?.data || [] : [];

  // Build restaurant info dynamically: name comes from the API (admin-editable),
  // other branding fields fall back to the configured defaults.
  const restaurant = {
    ...DEFAULT_RESTAURANT,
    name: location?.restaurant_name || location?.name || DEFAULT_RESTAURANT.name,
    logo_url: location?.logo_url,
  };

  return (
    <div className="min-h-screen bg-[#F8F7F3] pb-24 sm:pb-12 text-[#17201B] overflow-x-hidden w-full">
      {/* Sticky Header */}
      <Header
        restaurant={restaurant}
        location={location}
        onOpenDrawer={() => setIsDrawerOpen(true)}
        onOpenRate={reviewsEnabled ? () => {
          setPreselectedDishForRate(null);
          setIsRateModalOpen(true);
        } : undefined}
        qrToken={qrToken}
      />

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-8 overflow-x-hidden w-full">
        {/* Closed notice (automatic opening hours) */}
        {location.auto_schedule_enabled && location.is_open_now === false && (
          <div
            role="status"
            className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900"
          >
            <span className="text-lg" aria-hidden>🌙</span>
            <p className="text-sm font-semibold">
              We&apos;re closed right now
              {location.opens_at ? ` · Opens at ${formatClock(location.opens_at)}` : ""}
              <span className="block text-xs font-normal text-amber-800/80">You can browse the menu; ordering opens when we do.</span>
            </p>
          </div>
        )}
        {/* Hero Promotional Banner (Hidden during deep keyword search to avoid distraction) */}
        {!searchQuery && banners.length > 0 && (
          <section>
            <HeroBanner
              banners={banners}
              onSelectCategory={(catId) => {
                if (catId !== null && qrToken) {
                  // Full page navigation: client-side router transition was not committing
                  window.location.href = `/menu/${qrToken}/category/${catId}`;
                } else {
                  handleSelectCategory(catId);
                }
              }}
              onOffersClick={handleOffersClick}
              onExploreClick={() => handleSelectCategory(null)}
            />
          </section>
        )}

        {/* Horizontal Category Carousel Navigation */}
        <section>
          <CategoryNav
            categories={categories}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={handleSelectCategory}
          />
        </section>

        {/* Weekday Daily Offers Section */}
        {!searchQuery && selectedCategoryId === null && activeFilterCount === 0 && (
          <section id="offers-section">
            <DailyOffersSection
              allItems={menuData?.menu_items || []}
              todayOffers={menuData?.today_offers || []}
              todayDayName={menuData?.today_day_name}
              currency={currency}
              onItemClick={(item) => setSelectedItemForDetail(item)}
            />
          </section>
        )}

        {/* Popular Dishes Carousel (Displayed when no active filters) */}
        {!searchQuery && selectedCategoryId === null && activeFilterCount === 0 && (
          <section>
            <PopularDishes
              items={popular_items}
              currency={currency}
              onSelectDish={(item) => setSelectedItemForDetail(item)}
              onViewAllClick={() => {
                setFilters((prev) => ({ ...prev, onlyPopular: true }));
                const el = document.getElementById("menu-section");
                if (el) el.scrollIntoView({ behavior: "smooth" });
              }}
              reviewsEnabled={reviewsEnabled}
            />
          </section>
        )}

        {/* Primary Menu Grid Section */}
        <MenuSection
          items={filteredItems}
          categories={categories}
          selectedCategoryId={selectedCategoryId}
          searchQuery={searchQuery}
          currency={currency}
          isSearching={isSearchActive && isSearchingDishes && !searchApiItems}
          onSelectItem={(item) => setSelectedItemForDetail(item)}
          onResetFilters={handleResetFilters}
          qrToken={qrToken}
          reviewsEnabled={reviewsEnabled}
        />

        {/* Guest Reviews Section */}
        {reviewsEnabled && (
          <div id="reviews-section" className="scroll-mt-20">
            <ReviewSection
              reviews={reviews}
              onOpenRateModal={() => {
                setPreselectedDishForRate(null);
                setIsRateModalOpen(true);
              }}
              qrToken={qrToken}
            />
          </div>
        )}

        {/* Restaurant Profile Information */}
        <section>
          <RestaurantInfo restaurant={restaurant} />
        </section>
      </main>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <BottomNav
        activeTab={isSearchModalOpen ? "search" : activeNavTab}
        onTabChange={(tab) => {
          if (tab === "search") {
            setIsSearchModalOpen((prev) => !prev);
          } else {
            setIsSearchModalOpen(false);
            setActiveNavTab(tab);
            if (tab === "more") setIsDrawerOpen(true);
          }
        }}
        onSearchClick={() => setIsSearchModalOpen((prev) => !prev)}
        onOffersClick={handleOffersClick}
        qrToken={qrToken}
        categories={categories}
        selectedCategoryId={selectedCategoryId}
        onSelectCategory={handleSelectCategory}
      />

      {/* Slide-out More / Info Drawer */}
      <MoreDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        restaurant={restaurant}
        location={location}
        onOpenRateModal={reviewsEnabled ? () => {
          setPreselectedDishForRate(null);
          setIsRateModalOpen(true);
        } : undefined}
        qrToken={qrToken}
      />

      {/* Mobile Thumb-Friendly Search Modal */}
      <MobileSearchModal
        isOpen={isSearchModalOpen}
        reviewsEnabled={reviewsEnabled}
        onClose={() => {
          setIsSearchModalOpen(false);
          if (activeNavTab === "search") {
            setActiveNavTab("home");
          }
        }}
        items={menuData.menu_items || []}
        categories={categories}
        currency={currency}
        onSelectItem={(item) => {
          setIsSearchModalOpen(false);
          setSelectedItemForDetail(item);
        }}
        onApplySearchToMenu={(query, catId) => {
          setSearchQuery(query);
          if (catId !== undefined && catId !== null) {
            setSelectedCategoryId(catId);
          }
          setIsSearchModalOpen(false);
          setActiveNavTab("menu");
          const el = document.getElementById("menu-section");
          if (el) {
            el.scrollIntoView({ behavior: "smooth" });
          }
        }}
        initialQuery={searchQuery}
        qrToken={qrToken}
      />

      {/* Filter Modal / Bottom Sheet */}
      <FilterModal
        isOpen={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        filters={filters}
        currency={currency}
        onChange={setFilters}
        onReset={handleResetFilters}
        reviewsEnabled={reviewsEnabled}
      />

      {/* Dish Inspection Detail Modal */}
      {selectedItemForDetail && (
        <ItemDetailModal
          item={selectedItemForDetail}
          currency={currency}
          onClose={() => setSelectedItemForDetail(null)}
          onRateDish={reviewsEnabled ? (dish) => {
            setPreselectedDishForRate(dish);
            setIsRateModalOpen(true);
          } : undefined}
          reviewsEnabled={reviewsEnabled}
        />
      )}

      {/* Rate Experience Modal (Food, Server, Restaurant) */}
      {reviewsEnabled && (
        <RateExperienceModal
          isOpen={isRateModalOpen}
          onClose={() => setIsRateModalOpen(false)}
          menuItems={menuData.menu_items || []}
          preselectedItem={preselectedDishForRate}
          locationId={location?.id || null}
          currency={currency}
        />
      )}
    </div>
  );
}
