"""LG's own controls (the home's LG tiles): picture and sound mode through LG's notification trick, the
sound output and the inputs over the network remote, LG's Wi-Fi page with keys after Settings opens, and
the bridge's /api/lg/controls and /api/lg/wifi. What LG answered on a real OLED65CX is the stand-in here."""
import asyncio
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

from aiohttp import web
from aiohttp.test_utils import AioHTTPTestCase, unittest_run_loop

sys.path.insert(0, str(Path(__file__).parents[1] / "bridge"))
import config
import lg
import server
from tv import TVUnavailable

# tv/getExternalInputList on the CX, cut down: an unplugged AV input, HDMI 1 empty, the Apple TV on HDMI 2
CX_INPUTS = {"returnValue": True, "devices": [
    {"id": "AV_1", "label": "RCA", "port": 1, "connected": False, "appId": "com.webos.app.externalinput.av1", "subList": []},
    {"id": "HDMI_1", "label": "HDMI 1", "port": 1, "connected": False, "appId": "com.webos.app.hdmi1", "subList": []},
    {"id": "HDMI_2", "label": "HDMI 2", "port": 2, "connected": True, "appId": "com.webos.app.hdmi2",
     "subList": [{"id": "SIMPLINK", "osdName": "Apple TV", "portId": 2}]},
]}


class _Ws:
    closed = False


def tv(power="Active", tv_id="test", **cfg):
    t = lg.LGTV({"id": tv_id, "name": "Test", "kind": "lg", "ip": "192.0.2.1", **cfg})
    t.connected, t.power, t.visible, t._ws = True, power, lg.COUCH_APP, _Ws()
    t.sent, t.output = [], "tv_speaker"

    async def request(uri, payload=None, timeout=6, pairing_wait=30):
        t.sent.append((uri, payload))
        if uri == "system.notifications/createAlert":
            return {"returnValue": True, "alertId": "com.webos.service.apiadapter.pub-1"}
        if uri == "audio/getSoundOutput":
            return {"returnValue": True, "soundOutput": t.output}
        if uri == "audio/changeSoundOutput":
            t.output = payload["output"]
            return {"returnValue": True, "method": "setSystemSettings"}
        if uri == "tv/getExternalInputList":
            return CX_INPUTS
        return {"returnValue": True}
    t._request = request
    return t


def run(coro):
    return asyncio.run(coro)


class Modes(unittest.TestCase):
    def test_picture_mode_goes_through_an_alert_closed_at_once(self):
        t = tv()
        self.assertEqual(run(t.set_picture_mode("vivid")), "vivid")
        params = {"category": "picture", "settings": {"pictureMode": "vivid"}}
        (uri1, alert), (uri2, close) = t.sent
        self.assertEqual(uri1, "system.notifications/createAlert")
        self.assertEqual(alert["buttons"][0], {"label": "", "onClick": lg.SETTINGS_SET, "params": params})
        self.assertEqual(alert["onclose"], {"uri": lg.SETTINGS_SET, "params": params})
        self.assertEqual(alert["message"].strip(), "")   # nothing to read on screen
        self.assertEqual((uri2, close), ("system.notifications/closeAlert", {"alertId": "com.webos.service.apiadapter.pub-1"}))
        self.assertEqual(t.picture_mode_set, "vivid")

    def test_sound_mode_the_same_way(self):
        t = tv()
        run(t.set_sound_mode("movie"))
        self.assertEqual(t.sent[0][1]["onclose"]["params"], {"category": "sound", "settings": {"soundMode": "movie"}})
        self.assertEqual(t.sound_mode_set, "movie")

    def test_only_lg_names_are_sent(self):
        t = tv()
        for fn, bad in ((t.set_picture_mode, "Vivid"), (t.set_sound_mode, "loud"), (t.set_sound_output, "speaker"),
                        (t.set_picture_mode, '{"x":1}')):
            with self.assertRaises(ValueError) as e:
                run(fn(bad))
            self.assertEqual(e.exception.key, "err_lg_bad_value")
        self.assertEqual(t.sent, [])
        self.assertIsNone(t.picture_mode_set)

    def test_nothing_sent_to_a_tv_that_is_off_or_gone(self):
        t = tv(power="Active Standby")
        with self.assertRaises(TVUnavailable):
            run(t.set_picture_mode("vivid"))
        t = tv()
        t.connected = False
        with self.assertRaises(TVUnavailable):
            run(t.set_sound_mode("standard"))
        self.assertEqual(t.sent, [])

    def test_an_alert_with_no_id_is_an_error_and_nothing_is_remembered(self):
        t = tv()
        async def request(uri, payload=None, timeout=6, pairing_wait=30):
            return {"returnValue": True}
        t._request = request
        with self.assertRaises(lg.LGError):
            run(t.set_picture_mode("vivid"))
        self.assertIsNone(t.picture_mode_set)


class SoundOutputAndInputs(unittest.TestCase):
    def test_sound_output_switches_and_reads_back(self):
        t = tv()
        self.assertEqual(run(t.sound_output()), "tv_speaker")
        self.assertEqual(run(t.set_sound_output("external_optical")), "external_optical")
        self.assertIn(("audio/changeSoundOutput", {"output": "external_optical"}), t.sent)

    def test_inputs_with_the_device_behind_each(self):
        got = run(tv().inputs())
        self.assertEqual(got, [
            {"id": "HDMI_1", "label": "HDMI 1", "port": 1, "connected": False, "app_id": "com.webos.app.hdmi1", "devices": []},
            {"id": "HDMI_2", "label": "HDMI 2", "port": 2, "connected": True, "app_id": "com.webos.app.hdmi2", "devices": ["Apple TV"]},
        ])   # the unplugged AV input is left out, the empty HDMI port is not

    def test_inputs_empty_when_the_tv_says_no(self):
        t = tv()
        async def request(uri, payload=None, timeout=6, pairing_wait=30):
            raise lg.LGError("401 insufficient permissions")
        t._request = request
        self.assertEqual(run(t.inputs()), [])
        self.assertIsNone(run(t.sound_output()))


class Wifi(unittest.TestCase):
    def test_settings_on_connection_then_the_keys(self):
        t = tv()
        keys = []
        async def key(name, hold=False):
            keys.append(name)
        t.key = key

        async def go():
            with patch.object(lg, "WIFI_OPEN_WAIT", 0), patch.object(lg, "WIFI_KEYS", tuple((k, 0) for k, _ in lg.WIFI_KEYS)):
                self.assertEqual(await t.open_wifi_settings(), "settings")
                await asyncio.gather(*list(t._tasks))
        run(go())
        self.assertEqual(t.sent[0], ("system.launcher/launch", {"id": lg.SETTINGS_APP, "params": {"target": "network"}}))
        self.assertEqual(keys, ["right", "down", "ok", "down", "ok"])
        self.assertEqual(t._tasks, [])

    def test_the_keys_wait_for_settings_to_open(self):
        # on the CX Settings takes a few seconds: the first key goes after WIFI_OPEN_WAIT, not before
        self.assertGreaterEqual(lg.WIFI_OPEN_WAIT, 4)
        first_ok = [wait for k, wait in lg.WIFI_KEYS if k == "ok"][0]
        self.assertGreaterEqual(first_ok, 2)   # and the next page gets time to open too


class QuickButton(unittest.TestCase):
    def test_an_lg_gets_the_controls_button_by_default(self):
        self.assertEqual(config.quick_for({"kind": "lg"}), ["sleep", "controls"])
        self.assertEqual(config.quick_for({}), ["sleep"])   # other TVs as before
        self.assertEqual(config.quick_for({"kind": "lg", "quick": ["input", "controls", "nope"]}), ["input", "controls"])


class ControlsHttp(AioHTTPTestCase):
    async def get_application(self):
        app = web.Application(middlewares=[server.middleware])
        app.router.add_get("/api/lg/controls", server.h_lg_controls_get)
        app.router.add_post("/api/lg/controls", server.h_lg_controls_set)
        app.router.add_post("/api/lg/wifi", server.h_lg_wifi)
        return app

    def _tv(self, **kw):
        return tv(tv_id=server.DEFAULT_TV, **kw)

    @unittest_run_loop
    async def test_read_and_change(self):
        t = self._tv()
        with patch.object(config, "PAIRING_KEY", ""), patch.dict(server.TVS, {server.DEFAULT_TV: t}):
            j = await (await self.client.get("/api/lg/controls")).json()
            self.assertEqual((j["supported"], j["on"], j["sound_output"]), (True, True, "tv_speaker"))
            self.assertEqual([i["id"] for i in j["inputs"]], ["HDMI_1", "HDMI_2"])
            self.assertIsNone(j["picture_mode"])
            self.assertIn("filmMaker", j["picture_modes"])
            j = await (await self.client.post("/api/lg/controls", json={"picture_mode": "filmMaker"})).json()
            self.assertEqual((j["ok"], j["picture_mode"]), (True, "filmMaker"))
            j = await (await self.client.post("/api/lg/controls", json={"sound_output": "external_optical"})).json()
            self.assertEqual(j["sound_output"], "external_optical")
            for bad in ({}, {"picture_mode": "vivid", "sound_mode": "movie"}, {"picture_mode": 3}, {"sound_mode": "loud"}):
                r = await self.client.post("/api/lg/controls", json=bad)
                self.assertEqual(r.status, 400, bad)

    @unittest_run_loop
    async def test_wifi(self):
        t = self._tv()
        opened = []
        async def wifi():
            opened.append(True)
            return "settings"
        t.open_wifi_settings = wifi
        with patch.object(config, "PAIRING_KEY", ""), patch.dict(server.TVS, {server.DEFAULT_TV: t}):
            j = await (await self.client.post("/api/lg/wifi", json={})).json()
            self.assertEqual((j["ok"], opened), (True, [True]))

    @unittest_run_loop
    async def test_off_tv_reads_nothing_and_other_tvs_have_none(self):
        t = self._tv(power="Suspend")
        with patch.object(config, "PAIRING_KEY", ""), patch.dict(server.TVS, {server.DEFAULT_TV: t}):
            j = await (await self.client.get("/api/lg/controls")).json()
            self.assertEqual((j["on"], j["sound_output"], j["inputs"]), (False, None, []))
            self.assertEqual(t.sent, [])
            r = await self.client.post("/api/lg/controls", json={"picture_mode": "vivid"})
            self.assertEqual(r.status, 503)
        with patch.object(config, "PAIRING_KEY", ""), patch.dict(server.TVS, {server.DEFAULT_TV: object()}):
            for r in (await self.client.get("/api/lg/controls"), await self.client.post("/api/lg/wifi", json={})):
                self.assertEqual(r.status, 400)
                self.assertEqual((await r.json())["error_key"], "err_lg_controls_unsupported")

    @unittest_run_loop
    async def test_pairing_key_guards_it(self):
        with patch.object(config, "PAIRING_KEY", "secretkey1234"), patch.dict(server.TVS, {server.DEFAULT_TV: self._tv()}):
            for r in (await self.client.get("/api/lg/controls"),
                      await self.client.post("/api/lg/controls", json={"picture_mode": "vivid"}),
                      await self.client.post("/api/lg/wifi", json={})):
                self.assertEqual(r.status, 401)


if __name__ == "__main__":
    unittest.main()
