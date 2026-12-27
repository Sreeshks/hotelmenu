"""Rights for platform (console) staff — the company running the service, not restaurants."""

PLATFORM_ROLES = ("super_admin", "sales", "technical")

PLATFORM_PERMISSIONS = (
    "requests.create",     # submit new-account / requirement requests
    "requests.view",       # see everyone's requests (otherwise only your own)
    "requests.approve",    # approve / reject / complete requests
    "restaurants.manage",  # list, create, block, set limits
    "users.manage",        # manage console staff
)

ROLE_PRESETS = {
    "sales": ("requests.create",),
    "technical": ("requests.view", "requests.approve", "restaurants.manage"),
}
