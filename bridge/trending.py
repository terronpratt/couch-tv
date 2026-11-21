"""Trending on your apps: what is trending this week in the home's country, on the streaming apps
this TV has, for the TV home's Keep watching row (home.trending, off unless switched on).

From JustWatch's public GraphQL (no key, no account), the same source as the show finder
(finder.py), sorted by JustWatch's own trending order. Only titles with a free or subscription
offer on an app the TV has are kept, each with that app, so OK on a tile plays it there
(POST /api/play with its title and service). Asked at most every 6 hours per TV; a failed ask keeps
the last good list. The idea comes from GlassOS's Top Shelf (github.com/AbhishekKaisar/glassos-tv);
no code is taken from it.
"""
import asyncio
import time
from datetime import datetime, timezone

import finder

MAX_AGE = 6 * 3600        # a good list is asked for again after this
RETRY_AGE = 10 * 60       # a list made before the TV's apps were known, or a failed ask, sooner
MAX_ITEMS = 12            # tiles on the row
ASK_FIRST = 40            # titles asked for, so a dozen are left after the filter
KINDS = ("free", "subscription")   # rent and buy are left out: a tile should just play

QUERY = """
query($country: Country!, $language: Language!, $first: Int!, $filter: TitleFilter) {
  popularTitles(country: $country, first: $first, filter: $filter, sortBy: TRENDING) {
    edges { node { id objectType
      content(country: $country, language: $language) {
        title originalReleaseYear posterUrl backdrops { backdropUrl } }
      offers(country: $country, platform: ANDROID_TV) { monetizationType deeplinkURL(platform: ANDROID_TV)
        standardWebURL package { clearName technicalName } } } } } }
"""

_cache = {}   # tv id -> {"items", "ts", "updated", "max_age", "services"}
_locks = {}


def pick(titles, app_of, limit=MAX_ITEMS):
    """Trending titles (finder._shape) -> tiles. app_of(service id) gives {"id", "name", "package"}
    for an app this TV has, else None. A title is kept only with a free or subscription offer on
    such an app, cheapest first (finder._providers' order)."""
    out, seen = [], set()
    for t in titles or []:
        if not isinstance(t, dict) or not t.get("title"):
            continue
        key = (t["title"].lower(), t.get("year"))
        if key in seen:
            continue
        for p in t.get("providers") or []:
            if p.get("kind") not in KINDS:
                continue
            app = app_of(p.get("service"))
            if not app:
                continue
            seen.add(key)
            out.append({"id": "trend:" + str(t.get("jw_id") or t["title"]), "title": t["title"],
                        "year": t.get("year"), "type": t.get("type"), "poster": t.get("poster"),
                        "backdrop": t.get("backdrop"), "service": app["id"], "app": app})
            break
        if len(out) >= limit:
            break
    return out


async def fetch(services):
    """The trending titles on the given JustWatch services (technical names)."""
    flt = {"packages": sorted(services)} if services else {}
    data = await finder._post(QUERY, {"first": ASK_FIRST, "filter": flt})
    return [finder._shape(e["node"]) for e in data["popularTitles"]["edges"]]


async def _refresh(tv_id, services, app_of, known, log=None):
    lock = _locks.setdefault(tv_id, asyncio.Lock())
    async with lock:
        entry = _cache.get(tv_id)
        if entry and entry["services"] == services and time.time() - entry["ts"] < entry["max_age"]:
            return entry   # another caller refreshed it while this one waited
        try:
            items = pick(await fetch(services), app_of)
            max_age = MAX_AGE if known else RETRY_AGE
        except Exception as e:
            if log:
                log.warning("trending: JustWatch could not be read: %s", e)
            if entry:   # keep the last good list, ask again sooner
                entry = dict(entry, ts=time.time(), max_age=RETRY_AGE)
                _cache[tv_id] = entry
                return entry
            items, max_age = [], RETRY_AGE
        entry = {"items": items, "ts": time.time(), "max_age": max_age, "services": services,
                 "updated": datetime.now(timezone.utc).isoformat(timespec="seconds")}
        _cache[tv_id] = entry
        return entry


async def get(tv_id, services, app_of, known=True, log=None):
    """(items, updated) for one TV. `services` are the JustWatch names of the apps it has; `known` is
    False while its app list has not been read yet (the list is then asked for again sooner). A list
    already kept answers at once, and a stale one is refreshed in the background."""
    services = tuple(sorted(services or ()))
    entry = _cache.get(tv_id)
    fresh = entry and entry["services"] == services and time.time() - entry["ts"] < entry["max_age"]
    if fresh:
        return entry["items"], entry["updated"]
    if entry and entry["items"]:
        lock = _locks.get(tv_id)
        if not (lock and lock.locked()):
            asyncio.ensure_future(_refresh(tv_id, services, app_of, known, log))
        return entry["items"], entry["updated"]
    entry = await _refresh(tv_id, services, app_of, known, log)
    return entry["items"], entry["updated"]
