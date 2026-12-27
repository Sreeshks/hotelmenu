"""Sections of the admin panel a team member can be given access to."""

ALL_PERMISSIONS = (
    "dashboard",   # overview & stats
    "menu",        # dishes: add / edit / stock
    "categories",
    "banners",
    "offers",
    "locations",   # tables / QR codes
    "staff",       # waiters shown for reviews
    "reviews",
    "settings",    # restaurant profile, theme, opening hours
    "team",        # manage logins
)

DEFAULT_STAFF_PERMISSIONS = ("dashboard", "menu")
