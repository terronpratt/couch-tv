"""LG pop-ups (lg.LGTV.popup): a message for the TV shows as LG's own toast over Netflix or an HDMI input,
only over the connection the bridge already keeps (never a new one, never a pairing prompt), never over
couch-tv's own home (it shows the message itself), and never holds anything up or fails the caller."""
import asyncio
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).parents[1] / "bridge"))
import lg
from tv import TVUnavailable

HDMI2 = "com.webos.app.hdmi2"


class _Ws:
    closed = False


def tv(visible="netflix", power="Active", **cfg):
    t = lg.LGTV({"id": "test", "name": "Test", "kind": "lg", "ip": "192.0.2.1", **cfg})
    t.connected, t.power, t.visible, t._ws = True, power, visible, _Ws()
    t.sent = []

    async def request(uri, payload=None, timeout=6, pairing_wait=30):
        t.sent.append((uri, payload, timeout))
        return {"returnValue": True, "toastId": "t1"}
    t._request = request
    return t


def run(coro):
    return asyncio.run(coro)


class Popup(unittest.TestCase):
    def test_over_another_app_it_is_sent_as_a_toast(self):
        t = tv(visible="netflix")
        self.assertEqual(run(t.popup("Claude:  Dinner\n is ready ")), "sent")
        self.assertEqual(t.sent, [("system.notifications/createToast", {"message": "Claude: Dinner is ready"}, 4)])

    def test_over_an_hdmi_input_and_lg_home_too(self):
        for where in (HDMI2, "com.webos.app.home"):
            t = tv(visible=where)
            self.assertEqual(run(t.popup("hi")), "sent")

    def test_couch_tv_in_front_leaves_it_to_the_home(self):
        t = tv(visible=lg.COUCH_APP)
        self.assertEqual(run(t.popup("hi")), "home")
        self.assertEqual(t.sent, [])
        self.assertEqual(run(t.popup("hi", even_over_home=True)), "sent")

    def test_an_own_app_id_counts_as_couch_tv(self):
        t = tv(visible="com.example.mine", app_id="com.example.mine")
        self.assertEqual(run(t.popup("hi")), "home")

    def test_switched_off_in_config(self):
        t = tv(popups=False)
        self.assertEqual(run(t.popup("hi")), "off")
        self.assertEqual(t.sent, [])
        self.assertTrue(tv().popups)   # on unless "popups": false

    def test_tv_off_or_no_connection_never_connects(self):
        for t in (tv(power="Active Standby"), tv(power="Suspend")):
            self.assertEqual(run(t.popup("hi")), "tv_off")
            self.assertEqual(t.sent, [])
        t = tv()
        t._ws = None   # no remote connection kept: popup must not open one (that can prompt on the TV)
        async def remote(*a, **k):
            raise AssertionError("popup opened a connection")
        t._remote = remote
        self.assertEqual(run(t.popup("hi")), "tv_off")
        self.assertEqual(t.sent, [])

    def test_unknown_app_still_sends(self):
        # no answer yet about the app in front: better a pop-up over the home than a missed message
        t = tv(visible=None)
        self.assertIsNone(t.couch_in_front())
        self.assertEqual(run(t.popup("hi")), "sent")

    def test_tv_says_no_or_stays_quiet(self):
        for exc in (lg.LGError("401 insufficient permissions"), TVUnavailable("timeout"), asyncio.TimeoutError()):
            t = tv()
            async def request(*a, exc=exc, **k):
                raise exc
            t._request = request
            self.assertEqual(run(t.popup("hi")), "failed")

    def test_do_not_disturb_holds_them_and_runs_out(self):
        t = tv()
        self.assertFalse(t.popups_paused())
        t.pause_popups(60)
        self.assertTrue(t.popups_paused())
        self.assertEqual(run(t.popup("hi")), "paused")
        self.assertEqual(t.sent, [])
        t.popups_paused_until = 1.0   # it ran out
        self.assertFalse(t.popups_paused())
        self.assertEqual(run(t.popup("hi")), "sent")
        t.pause_popups(60)
        t.pause_popups(0)   # switched off again
        self.assertEqual(run(t.popup("hi")), "sent")
        t.pause_popups(10 ** 6)   # never longer than the most
        self.assertLessEqual(t.popups_paused_until - __import__("time").time(), lg.LGTV.MAX_PAUSE_MINUTES * 60 + 1)

    def test_empty_text(self):
        self.assertEqual(run(tv().popup("  \n ")), "failed")


if __name__ == "__main__":
    unittest.main()
