"""Trending on your apps: what is trending this week in the home's country, on the streaming apps
this TV has, for the TV home's Keep watching row (home.trending, off unless switched on).

From JustWatch's public GraphQL (no key, no account), the same source as the show finder
(finder.py), in JustWatch's own trending order. The bridge asks once for the country's top 100,
unfiltered (JustWatch times out when the filter names 15 or more services, and a household's apps
often have that many names), keeps it 6 hours for every TV, and picks each TV's tiles from it on
every request: only titles with a free or subscription offer on an app that TV has, each with that
app, so OK on a tile plays it there (POST /api/play with its title and service). A failed ask keeps
the last good list. The idea comes from GlassOS's Top Shelf (github.com/AbhishekKaisar/glassos-tv);
no code is taken from it.
"""
import asyncio
import time
from datetime import datetime, timezone

import finder

MAX_AGE = 6 * 3600        # a good list is asked for again after this
RETRY_AGE = 10 * 60       # after a failed ask, sooner
MAX_ITEMS = 12            # tiles on the row
ASK_FIRST = 100           # the country's top 100, so a dozen are left on most TVs' apps
KINDS = ("free", "subscription")   # rent and buy are left out: a tile should just play

QUERY = """
query($country: Country!, $language: Language!, $first: Int!) {
  popularTitles(country: $country, first: $first, sortBy: TRENDING) {
    edges { node { id objectType
      content(country: $country, language: $language) {
        title originalReleaseYear posterUrl backdrops { backdropUrl } }
      offers(country: $country, platform: ANDROID_TV) { monetizationType deeplinkURL(platform: ANDROID_TV)
        standardWebURL package { clearName technicalName } } } } } }
"""

_cache = {}   # "titles", "ts", "max_age", "updated": one list for the country, for every TV
_lock = None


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


async def fetch():
    """The country's trending titles, JustWatch's order."""
    data = await finder._post(QUERY, {"first": ASK_FIRST})
    return [finder._shape(e["node"]) for e in data["popularTitles"]["edges"]]


def _fresh():
    return bool(_cache) and time.time() - _cache["ts"] < _cache["max_age"]


async def _refresh(log=None):
    global _lock
    if _lock is None:
        _lock = asyncio.Lock()
    async with _lock:
        if _fresh():
            return   # another caller refreshed it while this one waited
        try:
            titles, max_age = await fetch(), MAX_AGE
        except Exception as e:
            if log:
                log.warning("trending: JustWatch could not be read: %s", e)
            titles, max_age = _cache.get("titles") or [], RETRY_AGE   # keep the last good list
        _cache.update(titles=titles, ts=time.time(), max_age=max_age,
                      updated=_cache.get("updated") if max_age == RETRY_AGE and _cache.get("updated")
                      else datetime.now(timezone.utc).isoformat(timespec="seconds"))


async def get(app_of, log=None):
    """(items, updated) for one TV: its tiles, picked with app_of from the country's list. A list
    already kept answers at once and a stale one is refreshed in the background; with none yet,
    this waits for the first ask."""
    if not _cache.get("titles") and not _fresh():
        await _refresh(log)
    elif not _fresh() and not (_lock and _lock.locked()):
        asyncio.ensure_future(_refresh(log))
    return pick(_cache.get("titles"), app_of), _cache.get("updated")
