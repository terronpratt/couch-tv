"""Trending on your apps (home.trending): only titles on apps the TV has, free or subscription, cached."""
import asyncio
import os
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "bridge"))
import trending

NETFLIX = {"id": "netflix", "name": "Netflix", "package": "com.netflix.ninja"}
DISNEY = {"id": "disney", "name": "Disney+", "package": "com.disney.disneyplus"}
HAVE = {"netflix": NETFLIX, "disney": DISNEY}


def app_of(service):
    return HAVE.get(service)


def title(name, *providers, year=2026, jw_id=None):
    return {"jw_id": jw_id or "ts" + name, "title": name, "year": year, "type": "tv",
            "poster": "https://images.justwatch.com/poster/1/s592", "backdrop": None,
            "providers": [{"service": s, "kind": k} for s, k in providers]}


class PickTests(unittest.TestCase):
    def test_keeps_titles_on_apps_the_tv_has(self):
        out = trending.pick([title("FROM", ("netflix", "subscription")),
                             title("Andor", ("disney", "subscription"))], app_of)
        self.assertEqual([(t["title"], t["service"]) for t in out], [("FROM", "netflix"), ("Andor", "disney")])
        self.assertEqual(out[0]["app"], NETFLIX)
        self.assertEqual(out[0]["id"], "trend:tsFROM")
        self.assertEqual(out[0]["year"], 2026)

    def test_skips_apps_the_tv_has_not(self):
        self.assertEqual(trending.pick([title("Slow Horses", ("apple-tv", "subscription"))], app_of), [])

    def test_skips_rent_and_buy(self):
        self.assertEqual(trending.pick([title("Film", ("netflix", "rent"), ("disney", "buy"))], app_of), [])

    def test_first_usable_offer_wins(self):
        out = trending.pick([title("Both", ("apple-tv", "subscription"), ("netflix", "rent"),
                                   ("disney", "subscription"), ("netflix", "subscription"))], app_of)
        self.assertEqual(out[0]["service"], "disney")

    def test_free_counts(self):
        self.assertEqual(trending.pick([title("Free", ("netflix", "free"))], app_of)[0]["service"], "netflix")

    def test_duplicates_and_rubbish_dropped(self):
        out = trending.pick([None, "x", {"title": ""}, title("Dup", ("netflix", "subscription")),
                             title("Dup", ("disney", "subscription"), jw_id="other")], app_of)
        self.assertEqual(len(out), 1)

    def test_capped(self):
        out = trending.pick([title(f"T{i}", ("netflix", "subscription")) for i in range(30)], app_of)
        self.assertEqual(len(out), trending.MAX_ITEMS)


class GetTests(unittest.TestCase):
    def setUp(self):
        trending._cache.clear()
        trending._lock = None

    def test_asks_once_then_answers_from_cache(self):
        fetch = mock.AsyncMock(return_value=[title("FROM", ("netflix", "subscription"))])
        with mock.patch.object(trending, "fetch", fetch):
            items, updated = asyncio.run(trending.get(app_of))
            again, _ = asyncio.run(trending.get(app_of))
        self.assertEqual(fetch.await_count, 1)
        self.assertEqual(items, again)
        self.assertEqual(items[0]["title"], "FROM")
        self.assertTrue(updated)

    def test_one_list_for_every_tv_picked_per_tv(self):
        fetch = mock.AsyncMock(return_value=[title("FROM", ("netflix", "subscription")),
                                             title("Andor", ("disney", "subscription"))])
        only_disney = lambda s: DISNEY if s == "disney" else None
        with mock.patch.object(trending, "fetch", fetch):
            both, _ = asyncio.run(trending.get(app_of))
            one, _ = asyncio.run(trending.get(only_disney))
        self.assertEqual(fetch.await_count, 1, "the country's list is asked for once")
        self.assertEqual([t["title"] for t in both], ["FROM", "Andor"])
        self.assertEqual([t["title"] for t in one], ["Andor"], "each TV gets only its own apps' titles")

    def test_failure_keeps_the_last_good_list(self):
        good = mock.AsyncMock(return_value=[title("FROM", ("netflix", "subscription"))])
        with mock.patch.object(trending, "fetch", good):
            asyncio.run(trending.get(app_of))
        trending._cache["ts"] = 0   # stale
        bad = mock.AsyncMock(side_effect=RuntimeError("down"))

        async def stale_then_settle():
            items, _ = await trending.get(app_of)
            for _ in range(3):
                await asyncio.sleep(0)   # let the background refresh run
            return items
        with mock.patch.object(trending, "fetch", bad):
            items = asyncio.run(stale_then_settle())
        self.assertEqual(bad.await_count, 1)
        self.assertEqual(items[0]["title"], "FROM")   # answered from the kept list at once
        self.assertEqual(trending._cache["titles"][0]["title"], "FROM")
        self.assertEqual(trending._cache["max_age"], trending.RETRY_AGE)

    def test_failure_with_nothing_kept_is_empty_then_retried_later(self):
        with mock.patch.object(trending, "fetch", mock.AsyncMock(side_effect=RuntimeError("down"))):
            items, _ = asyncio.run(trending.get(app_of))
        self.assertEqual(items, [])
        self.assertEqual(trending._cache["max_age"], trending.RETRY_AGE)
        trending._cache["ts"] = 0
        with mock.patch.object(trending, "fetch", mock.AsyncMock(return_value=[title("FROM", ("netflix", "subscription"))])):
            items, _ = asyncio.run(trending.get(app_of))
        self.assertEqual(items[0]["title"], "FROM")


class QueryTests(unittest.TestCase):
    def test_sorted_by_trending_unfiltered(self):
        # JustWatch times out when the filter names 15 or more services, so the list is never filtered there
        self.assertIn("sortBy: TRENDING", trending.QUERY)
        self.assertNotIn("filter", trending.QUERY)
        seen = {}

        async def post(query, variables):
            seen.update(variables)
            return {"popularTitles": {"edges": []}}
        with mock.patch.object(trending.finder, "_post", post):
            asyncio.run(trending.fetch())
        self.assertEqual(seen, {"first": trending.ASK_FIRST})


if __name__ == "__main__":
    unittest.main()
