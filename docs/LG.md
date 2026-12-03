# couch-tv on an LG TV

LG TVs run webOS, not Android, and LG does not let any app replace its home screen. So couch-tv on
an LG is **an app that opens itself, not a true home screen**, the same as on a
[Samsung](SAMSUNG.md):

- **The couch-tv app** (`lg/`): the same TV home as on Google TV (scenes, clock, weather, your
  apps in your order, Keep watching), packed as an LG app. Its tiles open the LG versions of
  Netflix, YouTube and the rest. It goes on the TV through LG's Developer Mode, with LG's free
  tools.
- **The hook** (`bridge/lg.py`): the bridge (option B, a computer that stays on) watches the TV.
  Each time the TV is switched on and nothing else is on screen, it opens couch-tv within a few
  seconds. So the TV "looks for" couch-tv every time it comes on.
- **Keeping it installed:** LG removes Developer Mode apps when the Developer Mode session runs
  out. The bridge presses Developer Mode's **Extend** for you once a day while the TV is on; with
  no bridge, the app asks once a week with a question on screen, and its **Extend Developer Mode**
  quick button does it on demand.
- **The phone remote and the Claude ask** work against the LG through the same bridge.

It needs a computer at home that stays on (option B). Without one you can still install the app
and open it from LG's app row, and the app asks once a week whether to extend Developer Mode, but
nothing opens couch-tv for you when the TV comes on.

## Test status: thirteen real LGs so far

**First real LG, 2 November 2026** ([issue #8](https://github.com/Seagey/couch-tv/issues/8)): an
LG UHD TV on webOS 5.6.2 (2020/2021 firmware), Developer Mode with the Homebrew Channel, the bridge
on a Mac. The app built with `lg/build.py` installed and opened, the TV asked to accept the remote
straight away, and the weather, clock, dock, a custom dock tile and a translation all worked. It found
three things, all fixed now: the packer (step 3), the app row before the remote is accepted
(Limits), and soft backgrounds on a 4K panel (a 4K screen now gets 3840x2160 copies of the built-in
scenes and photos).

**Second real LG, 7 November 2026** ([issue #28](https://github.com/Seagey/couch-tv/issues/28)): an
LG OLED55C1 (2021) on webOS 6.5.3, set up from Windows 11 with no bridge, the app opened from LG's
app row. The Python packer built an .ipk that installed first time; the clock, the five scenes, the
weather, Spanish from the TV's language, accepting the remote and opening apps from the dock all
worked. The dock was empty: webOS 6.5.3 also refuses the app list to a Developer Mode app, and with
no bridge there is nothing else to read it from. It also gave three more app ids (Apple TV, HBO Max,
Spotify, now in `bridge/apps.py`) and these, which show by their own names: Jellyfin
`org.jellyfin.webos`, DGO `com.directvgo.webostv-rt`, Win Play `com.toolboxott.winplay`, Claro Video
`clarovideo.dla.1`.

**Third real LG, 9 November 2026** ([issue #45](https://github.com/Seagey/couch-tv/issues/45)): an
LG OLED65C4 (2024) on webOS 24, in Italy, with the bridge on an Intel Mac mini. Claude Code did the
whole setup from the repo link; the person only did the steps that need hands on the TV. The `.ipk`
installed first time, the remote was accepted, and power and the app on screen read fine.

**Fourth real LG, 9 November 2026** ([issue #46](https://github.com/Seagey/couch-tv/issues/46)): an
LG on webOS 4.10.2 (2018/2019 firmware), with the bridge on a Windows 11 laptop. The clock, weather,
scenes, the profile switch, the dock and the phone remote (off and on too) worked, with the
reporter's own layout fallbacks for the older browser (couch-tv now has its own, see Limits).

**Fifth real LG, 9 November 2026** ([issue #56](https://github.com/Seagey/couch-tv/issues/56),
reported by ChrisFWCB): an LG OLED77GXPUA (2020, US) on webOS 5.6.2, firmware 04.64.00, wired
Ethernet, set up from Windows 11, with the bridge running in Docker on a Synology DS1019+ (DSM 7.2).
`check-tv.py` recognised it, the `.ipk` built with `--apps` installed first time, and the clock,
scenes, weather, people switch, opening apps from the dock, the power-on hook (3 out of 3), the daily
Extend and phone power off and on (Wake-on-LAN, about 5 s) all worked. It found four things: Plex
hidden behind More apps, no icons for apps without a bundled logo (see "Icons for apps with no bundled
logo" below), no way to default to Fahrenheit from `config.json` (`home.wx_unit` now does), and a 500
from the phone's power button while the TV was still starting (fixed). It also gave the app ids for
Plex (`cdp-30`), YouTube TV (`youtube.leanback.ytv.v1`) and Peacock (`com.peacock.tv`), now in
`bridge/apps.py`; Pluto TV `com.plutotv.app`, Tubi `com.tubitv.ott.tubi`, LG Channels `lgchannels.us`
and IMDb TV (Freevee) `imdbtv` show by their own names.

**The same OLED65C4 after the webOS 26 upgrade, 10 November 2026**
([issue #61](https://github.com/Seagey/couch-tv/issues/61)): LG's Re:New offered webOS 26 in Italy
(firmware 43.21.96, a 1.7 GB background download). Developer Mode, its key and passphrase, the
couch-tv app, the saved remote key (no new Allow prompt), the pointer socket, screenshots and the
power state all survived. The app ids couch-tv relies on (`com.webos.app.home`, `livetv`, the HDMI
inputs) did not change. Power on from the phone still works through Wake-on-LAN. One change: backing
out of Disney+ now passes through an empty screen for about 2 seconds before LG's home, so the hook
could miss it and leave you on LG's home. `back_to_couch` now treats an app going to an empty screen,
then LG's home within 6 seconds, as that app closing.

If you take the webOS 26 upgrade:

- Stop the bridge first, and start it again when the TV has finished. Otherwise, when the TV restarts
  in the middle of the update, the hook opens couch-tv over LG's setup screens.
- Afterwards, Netflix and Prime Video open the LG Content Store until you update them there.

**Sixth real LG, 10 November 2026** ([issue #71](https://github.com/Seagey/couch-tv/issues/71),
reported by wojowar): an LG 65QNED80 (2025) on webOS 10.3.2, with the bridge on a Mac mini that stays
on, a cable box on HDMI 2 and an Apple TV on HDMI 3, set up by Claude Code following AGENTS.md. The
newest model and firmware so far. It worked as documented: Developer Mode, LG's ares tools (kept in
`build/ares`, not installed globally), `lg/build.py`, `ares-install` and `ares-launch`, pairing and the
remote over the encrypted port, couch-tv opening when the TV comes on, Netflix opening the show,
YouTube opening the video, the phone remote, the Netflix history import, and Developer Mode's Extend
with `ares-launch`. What differs on webOS 10.3.2:

- **Port 3000 always resets** (connection reset straight away). Only `wss` on 3001 works. The bridge
  coped by trying 3001 next, but tried 3000 first after every restart. It now remembers, per TV, the
  port that worked (`data/lg-<id>-port.json`) and goes straight to it. Older webOS, where 3000 works,
  still tries 3000 first.
- **No new remote connection while the TV is in standby** (Quick Start+ on): a new connection is
  answered and closed straight away (code 1008). A connection opened while the TV was on stays up in
  standby. So after a bridge restart with the TV off, the bridge sees nothing until the TV is switched on.
- **A slow start from deep standby.** After a long standby the TV dropped off the network, and on
  power on its remote port answered 15 to 22 seconds after the TV was back on the network.
- **Developer Mode's own app takes about 5 seconds to appear after Extend.** The old fixed 2 second
  wait put couch-tv back too early, so Developer Mode then covered it. The bridge now waits up to 20
  seconds for it to appear before putting couch-tv back.
- **LG's clock screensaver** shows over couch-tv after about 3 minutes idle. Not fixed yet.
- **A cable box with SimpLink (CEC) Auto Power Sync on** switches the TV to its own input about 2
  seconds after power on, while couch-tv is still loading (about 8 seconds). Not fixed yet.
- **Disney+ and Prime Video** have no history the bridge can see or import on LG.

Setup snags, nothing to do with webOS 10:

- **launchd on an external drive.** launchd refused a plist kept on an external drive with ownership
  ignored ("Bootstrap failed: 5"). The plist had to live in `/Library/LaunchAgents`.
- **Google Takeout for YouTube history** failed on Google's side ("Service failed to retrieve this
  item") and the zip held only `archive_browser.html`. The history was taken from My Activity instead,
  and the importer read that JSON fine.
- **Canadian Netflix exports** write dates month first (3/25/24). The importer now reads the whole file
  and uses month first when a date proves it (a second number over 12), and day first otherwise.

**Seventh real LG, 10 November 2026** ([PR #77](https://github.com/Seagey/couch-tv/pull/77), by Akdex): an LG 43SQ700S-WB (a 2022 MyView smart monitor, 4K) on webOS
22, firmware 03.07.00, in India, with the bridge in Docker on a Raspberry Pi 5 (Debian 13, arm64,
`network_mode: host`, `@webos-tools/cli` in the image for the daily Extend). `find-tvs.py` listed it as
"[LG] webOS Monitor SQ700S" and `check-tv.py` read webOS 7.0.0 on 3000 and 3001. The `.ipk` from
`lg/build.py` installed first time, the remote was accepted, the daily Extend over `ares-launch`
worked, and the Developer Mode countdown read 987 hours. It found two things:

- **No icons for apps without a bundled logo** (Stremio, JioHotstar, ZEE5, SonyLIV, Amazon Alexa, LG
  Gaming Portal): the same as #56. Fetching each launch point's `largeIcon` from the TV with
  certificate checks off gave 130x130 PNGs for all six, which is what `lg/build.py` now does by itself.
- **Slow on a weak chip with a 4K panel.** The home asked for the 3840x2160 copies of every photo, and
  the full-screen blur behind Home settings froze it when Home settings opened. `home.hi_res: false` keeps
  the 1080 copies (and the `.ipk` drops from 22 MB to under 6 MB). With every blur and the large soft
  shadows taken out (a local patch much like `home.lighter`, which takes out the same blur), each key
  press on the home was on screen in 6 to 47 ms.

App ids from this TV, all shown by their own names: Stremio `io.strem.tv`, JioHotstar `hotstar`, ZEE5
`com.zee5.app`, SonyLIV `com.sonyliv2.tvapp`, Amazon Alexa `amazon.alexa.view`, LG Gaming Portal
`com.twin.app.gamingportal`, Apple TV `com.apple.appletv`, Prime Video `amazon`, YouTube
`youtube.leanback.v4`.

**Eighth and ninth real LGs, 10 November 2026** ([issue #89](https://github.com/Seagey/couch-tv/issues/89),
reported by BireshwarChakravarty): an LG QNED88T6A and an LG NANO83A6A (both 2025, webOS 10.3.2, Chrome
120) on one bridge, on a Mac mini that stays on, set up following AGENTS.md and this page. Everything
worked first time: `find-tvs.py` and `check-tv.py`, the key, `lg/build.py`, the Accept prompt, the
power on hook, the daily Extend, the phone remote switching between the two TVs, and `--apps tv` icons.
Developer Mode and couch-tv survived a firmware update from 10.3.1 to 10.3.2; only Key Server was off
afterwards and had to be switched on again before `--getkey`. Measured on the TVs with `ares-inspect`:
a key press took about 50 ms to reach the screen (up to 264 ms at worst on the NANO83), and about 16 ms
with `home.lighter` on. The JavaScript is 1 to 2 ms; the cost is drawing, mostly the blur and the soft
shadows. Both TVs draw at devicePixelRatio 2, so every frame is drawn at 4K. webOS closes couch-tv
whenever another app opens, so every return is a cold start (about 0.8 s on the QNED88, 2.2 to 2.8 s on
the NANO83).

**Tenth real LG, 12 November 2026** ([issue #136](https://github.com/Seagey/couch-tv/issues/136),
reported by BlueSpark911): an LG OLED65C56LA (OLED C5, 2025) on webOS 11.2.0, firmware 43.21.96, in
Qatar, on Wi-Fi, with the bridge on a Windows 10 PC (Python 3.11 from the Microsoft Store), set up by
Claude Code in the Claude desktop app following AGENTS.md and this page. The first LG on webOS 11.2.
`find-tvs.py` and `check-tv.py` recognised it, the `.ipk` installed first time, the remote was
accepted, and the five scenes, clock, weather, people switch, the app list read from the TV, `home.inputs`
tiles for a PS5 and a Switch 2, opening Netflix and YouTube, the input, screen off and soundscape quick
buttons, couch-tv opening by itself when the TV comes on and the phone remote on an iPhone all worked.
The snags were mostly Windows and are now in the steps and in "The bridge on Windows" below: the Accept
press that came after the bridge had stopped waiting, a missing time zone database, a Wi-Fi marked Public,
the phone remote not built, and LG's device list hidden from the background bridge. Not checked yet on
this TV: the daily Extend after the device list fix, and turning the TV on from the phone.

**Eleventh real LG, 12 November 2026** ([PR #165](https://github.com/Seagey/couch-tv/pull/165), by
owen282000): an LG OLED65B56LA (OLED B5, 2025) on webOS 10.3, firmware 33.31.75, **rooted** with the
Homebrew Channel, no Developer Mode and no bridge. Built on a Mac with `--apps`, `look: night`,
`home.hi_res: false` and `extend_devmode: false`, in Dutch, and installed over the TV's own ssh as
root (see "On a rooted LG" below). The clock and the Night scenes, the weather, the dock with 37
apps from the baked list, opening apps, the arrows and the Magic Remote pointer, and Home settings
all worked. As expected without a bridge, Keep watching stays empty and there is no Smart home tile.
On this TV `listLaunchPoints` gives the icons as file paths on the TV, not web addresses, so the
build skips them; they were copied off the TV over ssh. A cold start took 4.1 s with the 4K copies
and 0.9 s with `home.hi_res: false` (the package went from 23 MB to 6 MB); bringing back a couch-tv
that still runs took 0.2 s, and webOS closed it after about a minute in another app. With LG Input
Hook the remote's Home button opens couch-tv (also in "On a rooted LG").

**First non-LG brand, 11 November 2026** ([issue #112](https://github.com/Seagey/couch-tv/issues/112),
reported by asadawar): an Infinix 43W1Q running webOS TV Lite 7.5.8 (the reduced webOS that other brands
license; 1.5 GB RAM). App only path, no bridge: built with `--apps`, `home.lighter: true` and
`home.hi_res: false` (the package dropped from 22 MB to 5.6 MB). It installed and opened first time, the
home drew in full, and app tiles opened from the TV remote. `check-tv.py` saw it as an LG. As on webOS
5.6.2 and 6.5.3, `listLaunchPoints` from inside the app returned nothing, so build with `--apps`. The
bridge has not been tried on webOS TV Lite yet.

**Twelfth real LG, 14 November 2026** ([issue #219](https://github.com/Seagey/couch-tv/issues/219),
reported by Anshul7171): an LG NANO80TNA on webOS 5.6.2, Developer Mode (not rooted), **app only, no
bridge**, built on Windows 11 with `--apps` and the default Python packer. The `.ipk` built and
installed first time; the Night look's scenes, clock and weather, opening apps from the dock, the Look
and Extend quick buttons, a number key pinned to couch-tv with LG's Quick Access, and an input tile
(`home.inputs` with `"port": 3` and an `image`) switching straight to HDMI 3 all worked. `--apps tv`
read the app list from the TV. It found six things; the ones that were wrong are fixed or written up
in steps 2, 3 and 6 below.

**Thirteenth real LG, 14 November 2026** ([issue #220](https://github.com/Seagey/couch-tv/issues/220),
reported by adri07): an LG 28TQ515S-PZ (2022 MyView smart monitor, 28", HD panel) on webOS 7.6.0
(firmware 04.60.92), wired Ethernet, with the **bridge in Docker on a Synology NAS** through Container
Manager (`examples/docker/compose.yaml`, `network_mode: host`) and `home.hi_res: false`,
`home.lighter: true`. Everything worked, including the power on hook and the daily Developer Mode Extend
from inside the container. Not checked yet on it: the phone remote driven by hand, turning it on from
the phone (Wake-on-LAN) and Quick Access as a way back from live TV. Notes for Windows and Synology
are in [DOCKER.md](DOCKER.md#synology-note).

Everything else was built from LG's documentation and the open source libraries that talk to LG
TVs, and tested against a stand-in TV on a computer. If you run it on another LG, thank you: please
[open an issue](https://github.com/Seagey/couch-tv/issues) and say how it went (TV model and year,
webOS version, what worked, what did not), even if everything worked.

What was checked, in November 2026:

- **Against a stand-in LG** (a small program that answers like LG's network remote): the first
  connection shows the prompt and the client key is kept; later connections use it without a
  prompt; a No on the TV and nobody answering are both reported plainly; the newer encrypted port
  (3001) is used when the plain one (3000) is closed. Power state, the app on screen, the app list
  (with apps found by their names), volume and mute are read. Arrows, OK, Back and the other
  buttons go over LG's pointer socket. Opening apps, a Netflix title, a YouTube video, typing,
  volume, mute and power off and on from the phone all reach the stand-in as LG documents them.
  The hook opens couch-tv when the TV comes on into live TV or LG's home, and leaves it alone when
  it comes on in an app. The daily Extend runs once a day (with a stand-in for LG's `ares-launch`),
  is not repeated the same day, and a TV left on all day gets it while couch-tv or live TV is in
  front, with what was on screen put back.
- **The whole bridge** ran with an LG, a Samsung and a Google TV in one `config.json`, each with
  its own driver.
- **The app** was built both with LG's `ares-package` and by `lg/build.py` itself, and LG's
  `ares-package --check` and `--info` read both. In a browser, with webOS's own calls stood in, it
  starts, lists the TV's apps with their logos, moves with the arrows, opens the focused app with
  OK and takes LG's Back key.

Not checked on a real LG yet: the prompt's exact wording, which app ids your TV uses, how long
the Developer Mode session really lasts, whether the Extend over the network remote (without the
ares tools) does anything, and Wake-on-LAN.

## What works and what does not

| | LG |
|---|---|
| couch-tv home as an app, apps in your order, the remote's arrows, OK and Back | Yes (seen on real LGs, see Test status above) |
| Opens by itself when the TV is switched on | Yes, with the bridge running |
| LG's own Home button | Still opens LG's menu, unless you install the opt-in Home button Helper (see "The Home button Helper"), which makes the Magic Remote's Home open couch-tv without root. On a rooted LG it can also open couch-tv (see "On a rooted LG") |
| LG's store | The App Store tile in More apps opens it |
| Phone remote: keys, volume, mute, open an app | Yes (the TV asks to accept the remote once) |
| More than one TV on one phone remote | Yes: one bridge runs Google TVs, Samsungs and LGs together (several entries in `config.json`) |
| "Put on Bluey" (find and play) | Netflix opens the title, YouTube opens the video. Other apps open on their home page and the reply says to pick the show there. Nothing presses Play for you yet |
| "Who's watching?" in an app | You pick the profile on the TV |
| Typing into the TV from the phone | Only while the TV shows its own keyboard |
| Turning the TV on from the phone | From Quick Start+ standby, yes. From fully off, only if the TV allows Wake-on-LAN (see "Turning it on") |
| What is playing, a progress bar, screenshots, the Claude ask's "look at the screen" | No. LG gives none of these to the network remote |
| Keep watching | From couch-tv's own history only (what you started through couch-tv) |
| Messages over whatever is on | Yes, with the bridge: a message from your AI agent or Home Assistant (`POST /api/say/message`) shows as LG's own small pop-up over Netflix or an HDMI input (see "Pop-ups over other apps") |
| LG's own controls in the Controls panel: inputs, picture mode, sound mode, sound out, Wi-Fi, AirPlay | Yes, with the bridge (see "LG's own controls in the Controls panel"); Wi-Fi and AirPlay also without it |
| ADB tools, re-disabling the stock home | No (Android only) |

## Pop-ups over other apps

couch-tv's home can only show things while it is in front. Over Netflix, an HDMI input or LG's own home,
the bridge uses LG's own pop-up instead (`ssap://system.notifications/createToast`, which the TV allowed
when it accepted the remote). A message sent to `POST /api/say/message` (your AI agent's
`show_message`, or Home Assistant, below) shows as `Sender: text` at the edge of the screen for a few
seconds, without stopping what is playing. While couch-tv is in front the home shows the message itself,
so there is no pop-up.

- The answer says what happened in `popup`: `sent`, `home` (couch-tv is in front), `off`, `paused` (Do
  not disturb), `tv_off` (the TV is off, or the bridge has no connection to it right now) or `failed`. A pop-up that does not show
  never fails the message.
- **Do not disturb** in the home's Controls panel (the gear tile) holds pop-ups for two hours, or until
  pressed again (`POST /api/popups`, bridge/API.md).
- `"popup": false` in the message keeps it on couch-tv's home only. `"popups": false` on the TV in
  `config.json` turns pop-ups off for that TV.
- It is plain text, no picture or link. LG decides how long it stays and how much text fits, so
  `seconds` does not apply to it, and keep it short.
- The bridge never opens a new connection for a pop-up, so it never makes the TV ask to accept the remote.
- Seen on a real LG OLED65CX (webOS 5): the pop-up showed over an Apple TV on HDMI 2, with no new
  question on the TV.

From Home Assistant, a `rest_command` (add `Authorization: Bearer <pairing key>` when the bridge has one):

```yaml
rest_command:
  tv_message:
    url: "http://<bridge address>:5400/api/say/message?tv=<tv id>"
    method: POST
    content_type: "application/json"
    payload: '{"text": "{{ text }}", "from": "Home"}'
```

Then any automation can call `rest_command.tv_message` with `text: "Washing is done"`.

## LG's own controls in the Controls panel

The **Controls** button at the top right (the sliders, next to the other quick buttons) opens a floating panel
under it. The gear tile in the dock opens the same panel above the dock. On an LG it has LG's own controls
next to couch-tv's (sleep timer, screen off, soundscape, Do not disturb, the look):

| Control | What it does |
|---|---|
| Input | A list of the TV's inputs in the panel, with the device HDMI-CEC found behind each port ("HDMI 2, Apple TV"). OK switches straight to it |
| Picture mode | A list of LG's picture modes in the panel. OK changes the mode for couch-tv and the apps. An HDMI input keeps its own mode: sent while the Apple TV was on HDMI 2, it changed nothing there |
| Sound mode | A list of LG's sound modes (AI Sound Pro, Standard, Cinema, Clear Voice, Sports, Music, Game) |
| Sound out | TV speakers, optical, HDMI ARC, Bluetooth or wired headphones. The one on now is ticked, and shows under the tile |
| Wi-Fi | The network the TV is on, under the tile and as a list in the panel: its name, whether the internet works, the TV's address and the band. Its last row, Network settings, opens LG's own Connection settings to change the network |
| AirPlay | LG's AirPlay & HomeKit settings (on or off, the code an iPhone asks for, HomeKit). The AirPlay itself starts from the iPhone or Mac |

Back from a list returns to the panel's tiles; Back again closes it. The Controls button is on by default on an
LG; Home settings, Quick buttons, turns it on or off and moves it.

How it is done, because LG documents none of it:

- **Inputs and sound out** go over LG's network remote (`tv/getExternalInputList`, `audio/getSoundOutput`,
  `audio/changeSoundOutput`), and the sound out is read back.
- **Picture and sound mode:** LG gives the network remote no way to change them, and on webOS 5 not even to
  read them. The bridge does it the way the open-source LG libraries do (bscpylgtv, for one): a
  notification with no words, whose close runs LG's settings call, closed at once. Nothing shows on screen.
  Since the mode cannot be read, the list ticks the one couch-tv set last ("Last set from couch-tv"), not
  what the TV is on.
- **Wi-Fi** is read on the TV itself (`luna://com.webos.service.connectionmanager/getStatus`). LG lets an app
  read the network it is on, but not the networks nearby or the signal (`wifi/findnetworks` and
  `wifi/getstatus` are refused), so changing the network is in LG's own settings. Those open on Connection
  (`com.palm.app.settings`, `{"target": "network"}`): LG's Wi-Fi page has no address of its own, and pressing
  the remote's keys the rest of the way was tried and landed on the wrong page, because Settings remembers
  where it was.
- **AirPlay:** LG's own AirPlay app (`airplay`) has no screens of its own: it shows Apple's page that LG's AirPlay
  service hands it with a one-time code, so opened by itself it is only the black screen an iPhone casts to.
  The settings come from asking the service, `luna://airplay.service/showAirplayPage` (open to any app). Where
  the TV says no, the tile opens Home Dashboard, where AirPlay is one press away.
- **Screen Share** is not there: on the CX LG's Screen Share app closes as soon as it opens. Phones and
  laptops can mirror to the TV without it.

Seen on a real LG OLED65CX (webOS 5), each call made from the bridge's computer and watched on the TV:
- Vivid and Filmmaker Mode, Standard and Cinema sound, TV speakers and optical.
- Connection settings, and AirPlay & HomeKit settings through `showAirplayPage`.
- The inputs list, with the Apple TV on HDMI 2, and switching to it from the panel.
- The Wi-Fi status the TV gives an app (the network's name, the internet, the address, channel 149).

LG's other mode names come from its settings and are not yet tried; a mode a TV does not have changes
nothing. The bridge's side is `GET` and `POST /api/lg/controls` (bridge/API.md).

## Before you start

- The bridge running on a computer that stays on (README, option B).
- **Node.js** and LG's command line tools: `npm install -g @webos-tools/cli` (gives `ares-package`,
  `ares-install`, `ares-launch` and `ares-setup-device`). The bridge uses `ares-launch` for the
  daily Extend, so install them on the bridge computer. **webOS Dev Manager**
  ([webosbrew/dev-manager-desktop](https://github.com/webosbrew/dev-manager-desktop)), a desktop
  app for macOS, Windows and Linux, can do the install instead, but the daily Extend still wants
  `ares-launch`.
- An **LG developer account**, made on [LG's developer site](https://webostv.developer.lge.com/).
  You sign in to it once, on the TV, in the Developer Mode app. couch-tv never sees it.

## Set it up

### 1. Developer Mode on the TV

1. On the TV, open the **LG Content Store** (or Apps) and install **Developer Mode**.
2. Open it and sign in with the LG developer account.
3. Switch **Dev Mode Status** on. The TV restarts.
4. Open Developer Mode again and switch **Key Server** on. Note the **passphrase** it shows (6
   characters) and the TV's address.

LG's guide: [Developer Mode app](https://webostv.developer.lge.com/develop/getting-started/developer-mode-app).

### 2. Tell LG's tools about the TV (on the bridge computer)

```sh
ares-setup-device -a lounge -i "username=prisoner" -i "host=<tv address>" -i "port=9922"
ares-novacom --device lounge --getkey        # asks for the passphrase from step 1
```

Keep the **Developer Mode app open on the TV** with Key Server on while `--getkey` runs: leaving
the app closes port 9991 and `--getkey` fails ([#219](https://github.com/Seagey/couch-tv/issues/219)).

Use the same name as the TV's `id` in `config.json` (here `lounge`), or set `ares_device` there.
Check it with `ares-launch --device lounge com.palmdts.devmode`: the Developer Mode app opens on
the TV.

**An AI agent cannot type the passphrase** into `--getkey`'s prompt. Piping it in fetches the key but
the passphrase is not stored, and ssh then fails ("All configured authentication methods failed",
[#45](https://github.com/Seagey/couch-tv/issues/45)). Give it all at once instead:

```sh
ares-setup-device -m lounge -i "privatekey=lounge_webos" -i "passphrase=XXXXXX"
```

**Windows:** the Python is `.venv\Scripts\python.exe` wherever this page says `.venv/bin/python`.
After `--getkey` the key at `%USERPROFILE%\.ssh\lounge_webos` can be left encrypted, and
`ares-install` then fails with "Encrypted OpenSSH private key detected, but no passphrase given"
([#40](https://github.com/Seagey/couch-tv/issues/40)). Either use the `ares-setup-device -m` line
above, or take the passphrase off the key and point the tools at it:

```
ssh-keygen -p -P <passphrase> -N "" -f %USERPROFILE%\.ssh\lounge_webos
ares-setup-device -m lounge -i "privatekey=lounge_webos"
```

**Windows, and an app's own terminal.** If you run `ares-setup-device` from inside an app that is
installed as an MSIX package (the Claude desktop app is one), Windows keeps that app's files in a
private copy of your profile, so the device list lands in
`AppData\Local\Packages\<the app>\LocalCache\Roaming\.webos\tv\novacom-devices.json`. A bridge
started on its own (Task Scheduler, a shortcut) cannot see that list, and its daily Extend fails with
`ares-launch ERR! [Tips]: No matched device`. Make the bridge's own start script run
`ares-setup-device -m` (see "The bridge on Windows" below) so the list is made where the bridge runs
([#136](https://github.com/Seagey/couch-tv/issues/136)).

### 3. Build the app

```sh
.venv/bin/python lg/build.py --bridge http://<bridge computer's address>:5400
```

Use the computer's number address (for example `http://192.0.2.20:5400`), not its `.local` name.
With more than one TV in `config.json`, add `--tv <id>` for this TV. This makes
`build/lg/app.couchtv.home_1.0.0_all.ipk`. It holds the TV home, the LG app ids, and a copy of
your settings for when the computer is off. No passwords or keys go in it.

`lg/build.py` packs the `.ipk` itself. Do not switch to LG's `ares-package` (`--packer ares`)
unless you have a reason: on the first real LG (webOS 5.6.2) the TV refused the ares-package build
with `com.webos.appInstallService failure: ipk verified failed`, and installed the one
`lg/build.py` made.

**No bridge (the app-only path)?** webOS 6.5.3 and 5.6.2 refuse the TV's app list to the app, so the
dock would be empty. Build with the list baked in instead
([#40](https://github.com/Seagey/couch-tv/issues/40), [#28](https://github.com/Seagey/couch-tv/issues/28)):

```sh
.venv/bin/python lg/build.py --apps my-tv-apps.json
```

`my-tv-apps.json` is a list of `{"id": "netflix", "title": "Netflix", "icon": ""}`: the apps on your
TV (`ares-install --device lounge --list` gives the ids). `--apps tv` reads the list from the TV
itself over LG's network remote instead, and it is the better choice: it lists the apps and fetches
their icons in one run. On a TV that has not accepted the remote yet it asks for it itself (no bridge
needed): see step 6. A list saved earlier goes stale, because the `<hash>` in the icon addresses the TV
gives changes with every listing and the old addresses become a 404 soon after
([#219](https://github.com/Seagey/couch-tv/issues/219)), so an app with no bundled logo shows a letter.
The app seeds its dock from the list once per build, but the dock is **not in the file's order**: the
app sorts it by its own order (YouTube, Netflix, Prime Video and the other well known apps first, then
A to Z), and the rest sit under More apps. Hold OK on an app and choose Move to put it where you want;
that is kept after a later reorder on the TV. The list goes stale when you install or remove an app:
build again. The package also carries the app logos from `remote/src/app-logos`, because the icon
addresses the TV gives are a 404 on several TVs; an app with no logo there shows its first letter.
The app-only build also sets `handlesRelaunch` so reopening it does not flash black.

**Finding app ids.** `ares-install --device lounge --list` only lists Developer Mode apps, not the
store apps, so it cannot find ids on every TV (ChrisFWCB, [#56](https://github.com/Seagey/couch-tv/issues/56)).
LG's `listLaunchPoints` over the network remote gives every app and its id, once the TV has accepted the
remote (step 6). `--apps tv` uses it.

**Icons for apps with no bundled logo.** Some TVs give icon addresses like
`https://<tv>:3001/resources/<hash>/Plex_80x80.png`. That is the TV's self-signed secure port, so the
page cannot load them and the tile shows a letter instead. With the bridge, the page asks the bridge
for them instead (`/api/webos/icon/<app id>`): the bridge fetches the address the TV listed for that
app, only on the TV's own address and under `/resources/`, with certificate checks off. The TV sends
these icons with no `Content-Type` (an OLED B5 on webOS 11.2), so the bridge goes by the file's first
bytes. With no bridge, a workaround that worked on an LG OLED77GX
(ChrisFWCB, #56): from the computer, with certificate checks off, ask the TV for its launch points
over `listLaunchPoints`, fetch each one's `largeIcon`, and save it as
`remote/src/app-logos/<package>.png` before running `lg/build.py`. `lg/build.py --apps` now does
this by itself: for each app in the list with no bundled logo, it downloads the icon address the TV
gave, with certificate checks off, into the package (not into `remote/src/app-logos`). An icon it
cannot fetch is listed when the build ends, and that tile shows its letter as before. On a TV that is
not rooted, Developer Mode's ssh user (`prisoner`) cannot read `/usr/palm/applications`, so an icon for
an app that is not a launch point cannot be copied off the TV that way
([#220](https://github.com/Seagey/couch-tv/issues/220)).

### 4. Install it

```sh
ares-install --device lounge build/lg/app.couchtv.home_1.0.0_all.ipk
```

Or open the `.ipk` in webOS Dev Manager. The app appears on the TV's app row as **Couch TV**.

### 5. Tell the bridge about the TV

In `config.json`, add the TV with `"kind": "lg"`:

```json
{ "id": "lounge", "name": "Lounge", "kind": "lg", "ip": "<tv address>", "mac": "<tv mac>" }
```

`mac` is the TV's network (MAC) address, for turning it on from the phone: Settings, General (or
Support), About This TV, or Network, Wi-Fi Connection, Advanced Wi-Fi Settings. Restart the
bridge.

### 6. Accept the remote (someone at the TV, once)

When the bridge starts, the TV shows a prompt asking to accept a remote control connection. Press
**Accept** (or Yes): **move the highlight to Accept first, then press OK**, because pressing OK the
moment the prompt appears has given `403 User rejected pairing` on a real TV
([#219](https://github.com/Seagey/couch-tv/issues/219)). Do it within two minutes: the bridge waits that long, and if the press comes later no key is
saved even though the prompt is still on the TV. Restart the bridge and the TV shows a fresh prompt
([#136](https://github.com/Seagey/couch-tv/issues/136)). The TV gives the bridge a client key, kept in
`bridge/data/lg-<id>-key.txt`, and never asks again. If nobody presses it, the bridge asks again at
most every 10 minutes, or the next time someone presses a key on the phone remote. If the TV never
asks, switch on **LG Connect Apps** in the TV's network settings (the name Home Assistant's guide
gives; it may differ by year).

Unlike a Samsung, an LG tells the bridge nothing (not even whether it is on) until the remote is
accepted.

### Encrypted pairing-key storage on Linux (optional)

For a new Linux setup, the LG remote's client key can be kept with the operating system's
`systemd-creds` encrypted credential storage instead of `bridge/data/lg-<id>-key.txt`.
This requires **systemd 259 or newer**, including its credential service for a non-root user.
Set these nonsecret values in the bridge service's environment before its first connection:

```ini
Environment=COUCHTV_CREDENTIAL_BACKEND=systemd
Environment=COUCHTV_CREDENTIAL_SCOPE=user
Environment=COUCHTV_CREDENTIAL_DIR=/home/couchtv/.local/share/couchtv-credentials
```

Use an absolute directory **outside the checkout**, owned by the bridge user with mode `0700`.
The bridge creates it if needed, stores only encrypted `.cred` files with mode `0600`, and pipes
plaintext directly to and from `/usr/bin/systemd-creds`. Encryption explicitly uses the OS host
key; decryption refuses null-key credentials. `user` binds credentials to the service account and
machine. A root-run service can explicitly choose `system` scope instead. Confirm encryption and
decryption work as the exact bridge user before pairing a real TV: an unavailable credential
service, an older systemd, or failed encryption stops the operation without a plaintext fallback.
Do not disable credential-service access in the unit's sandbox without testing this path.

The host encryption key lives in systemd's protected OS storage. A root user, or someone with a
complete backup including that key, can decrypt host-key credentials; this does not protect a
compromised host. Retain that OS key when restoring encrypted credentials, or pair the TV again.
See [systemd-creds](https://www.freedesktop.org/software/systemd/man/latest/systemd-creds.html).

Leaving `COUCHTV_CREDENTIAL_BACKEND` unset preserves the existing file behavior for older
installations. Secure mode refuses to start if this TV already has a legacy plaintext key:
migrate it deliberately before enabling secure mode. It never reads, copies, or deletes the old
key automatically. This setting covers the **LG network remote key only**; Developer Mode's SSH
private key and passphrase need their own secure storage and runtime delivery.

#### Secure LG CLI and Claude launchers

`scripts/ares-secure.py` delivers the Developer Mode SSH configuration to LG's CLI without
keeping a plaintext private key or passphrase on persistent storage. Provision one encrypted
`lg-ares-config` credential using the same systemd store. Its plaintext structure is LG CLI's
device array: each entry has `name`, `profile: "tv"`, `host`, `port: 9922`, `username: "prisoner"`,
`privateKey` (the raw SSH private-key bytes encoded as base64), `passphrase`, `files: "sftp"`, and
`default`. The base64 is only the format LG's CLI expects, **not** encryption; the complete
configuration must enter systemd's encrypted store directly from memory. Do not put it in a
project JSON file or shell command, and do not run the CLI's normal `--getkey` setup through
this wrapper: that path can log the passphrase.

Provide these additional nonsecret service settings:

```ini
RuntimeDirectory=couchtv
RuntimeDirectoryMode=0700
Environment=COUCHTV_RUNTIME_DIR=/run/couchtv
Environment=COUCHTV_ARES_BIN_DIR=/opt/couchtv-tools/node_modules/.bin
Environment=COUCHTV_CLAUDE_BIN=/opt/couchtv-tools/claude
```

`RuntimeDirectory=` makes `/run/couchtv` only in a **system** service, so run the bridge as one
with `User=` rather than as a user service. The whole unit, as it runs on the first setup (an
LG OLED CX, the bridge in a Proxmox container on Ubuntu 26.04, systemd 259), saved as
`/etc/systemd/system/couch-tv-bridge.service`, then `systemctl enable --now couch-tv-bridge`:

```ini
[Unit]
Description=Couch TV bridge
After=network-online.target
Wants=network-online.target

[Service]
User=couchtv
Group=couchtv
WorkingDirectory=/home/couchtv/couch-tv
Environment=PATH=/home/couchtv/.local/bin:/opt/couchtv-tools/node/bin:/usr/bin:/bin
Environment=COUCHTV_CREDENTIAL_BACKEND=systemd
Environment=COUCHTV_CREDENTIAL_SCOPE=user
Environment=COUCHTV_CREDENTIAL_DIR=/home/couchtv/.local/share/couchtv-credentials
Environment=COUCHTV_RUNTIME_DIR=/run/couchtv
Environment=COUCHTV_ARES_BIN_DIR=/opt/couchtv-tools/lg/node_modules/.bin
Environment=COUCHTV_CLAUDE_BIN=/opt/couchtv-tools/claude
Environment=CLAUDE_BIN=/home/couchtv/.local/bin/claude-secure
RuntimeDirectory=couchtv
RuntimeDirectoryMode=0700
NoNewPrivileges=yes
ExecStart=/home/couchtv/couch-tv-venv/bin/python /home/couchtv/couch-tv/bridge/server.py
Restart=always
RestartSec=5
TimeoutStopSec=10

[Install]
WantedBy=multi-user.target
```

There, pairing, the daily Extend (`ares-launch`) and the countdown read (`ares-novacom`) all ran
through the encrypted store from this service.

The runtime directory must already exist, belong to the bridge user, have mode `0700`, and
reside on a verified `tmpfs` mount. For each CLI invocation the wrapper creates a separate
private directory there, writes mode-`0600` configuration at
`APPDATA/.webos/tv/novacom-devices.json`, and removes it when the child exits, times out, or the
wrapper receives a normal termination signal. `HOME` is never changed. CLI output is captured
and replaced by a generic result, so connection diagnostics cannot expose credentials.

Create executable symlinks named `ares-launch`, `ares-install`, `ares-novacom`, `ares-device`,
and `ares-device-info` to `ares-secure.py` in a wrapper directory. Put that directory on the
bridge's `PATH`, and set the TV's `ares_launch` to its `ares-launch`. Its `ares-novacom` only
allows the exact Developer Mode countdown token read used by the bridge, and only emits the
validated token to a pipe. Other SSH commands, credential setup, and verbose CLI output are
refused. The real CLI must remain in the separate `COUCHTV_ARES_BIN_DIR`, not the wrapper folder.

For the optional Claude subscription assistant, `scripts/claude-secure.py` reads the encrypted
`claude-oauth` credential, removes `ANTHROPIC_API_KEY` from the child environment, and passes
the subscription token as `CLAUDE_CODE_OAUTH_TOKEN` only when executing the official Claude
binary. Point `CLAUDE_BIN` at this executable launcher. It preserves all CLI arguments,
including the bridge's MCP configuration, and never writes the subscription credential to a
file or passes it as a command-line argument. Provision the subscription credential separately
through a secure input flow; the launcher does not sign in, create tokens, or fall back to a
paid API key.

### 7. Check it

- Switch the TV off and on with its own remote. Within a few seconds couch-tv opens.
- Arrows and OK move around and open an app. Back inside couch-tv goes back to the start.
- On the phone remote: volume, Home (opens couch-tv), and "put on" a YouTube video or a Netflix
  show.
- Open the phone remote at `http://<bridge>:5400`. If it says **Not built yet**, build it once: in
  `remote/` run `npm ci && npm run build` ([SETUP.md step 4](SETUP.md#step-4-build-the-phone-remote-option-b)).
  It is easy to miss when you follow this page alone.
- `http://<bridge>:5400/api/tvs` shows the last few things the hook did and when Developer Mode
  was last extended (`devmode`).

## How the hook works

`bridge/lg.py` checks the TV every 2 seconds over LG's network remote (SSAP, a websocket on port
3000, or 3001 encrypted on newer firmware): the power state, and which app is in front. Every 30
minutes it reads the TV's app list, and finds each app couch-tv knows by its LG id or its name. It
keeps, per TV, which of the two ports answered and tries that one first after a restart.

When the TV goes from off (gone from the network, or in Quick Start+ standby) to on, the bridge
waits a moment, and if no app is in front (live TV, an HDMI input or LG's home) it opens couch-tv.
If the TV came back straight into an app, it is left alone. Anything the phone remote or Claude
just asked for also wins: the hook stays quiet for 20 seconds after any command, except a power
press, so turning the TV on from the phone also lands on couch-tv. `"open_on_power_on": false` in
`config.json` turns the hook off.

**Waking the box on an input.** With SIMPLINK's Auto Power Sync off (so a box on HDMI cannot pull the
TV to its input while couch-tv is loading), opening the input does not wake the box either.
`"wake_on_input": {"2": "<id>"}` on the LG's entry fixes that for a box the bridge also controls: when
HDMI 2 comes up from couch-tv (an input tile or the Input button), LG's home or LG's input screen and
stays for a second, the bridge wakes that device ([CONFIG.md](CONFIG.md), The TVs). Tried on an LG
OLED65CX (webOS 5) with an Apple TV on HDMI 2: asleep for a minute, it was awake about 7 seconds after the
wake. An app closing to the input (holding Back in Netflix), couch-tv itself closing to it (seen during a reinstall: couch-tv, an empty screen, then HDMI 2) and the TV coming on in it do not wake it.

**The Magic Remote on that box.** With SIMPLINK on, the remote's arrows, OK, Back and Play/Pause reach
the box over HDMI-CEC. On that CX they did nothing at first although the input was named "Apple HDMI2":
an earlier setup had registered the Apple TV in LG's Device Connector as an infrared set-top box, so the
remote sent another box's infrared codes. Removing it there (it took two tries) and restarting the TV
fixed it.

Netflix titles open with the title in the launch (`contentId`), YouTube videos with the video's
address (`contentTarget`), as LG's own integrations do. Other apps just open.

## The Home button Helper (opt-in)

`lg/helper/` is a second Developer Mode app, `app.couchtv.helper`, that makes the Magic Remote's
Home button open couch-tv. It needs no root. The trick comes from
[Clean Your TV](https://github.com/Razdva122/clean-your-tv-lg-webos) (MIT, `lg/helper/LICENSE.cytv`):
a small program takes the Magic Remote's input device (`LGE M-RCU - Builtin [0]`) for itself and
writes every button on to its sibling device, except Home, which opens couch-tv instead. A Developer
Mode app may do this because the input devices belong to the `compositor` group it runs in.

Tried on one TV so far: an OLED77B5PUA (2025) on webOS 11.2.0, firmware 43.22.72, with the bridge in
Docker. Clean Your TV reports the same trick on many LGs from webOS 4 to 26.

Build and install it (needs [Zig](https://ziglang.org) 0.14 and LG's ares tools), then set
`"home_helper": true` on the TV in `config.json` so the bridge starts it each time the TV comes on:

```sh
ZIG=/path/to/zig lg/helper/build.sh
ares-install --device lounge build/lg/app.couchtv.helper_0.1.0_arm.ipk
ares-launch --device lounge app.couchtv.helper     # or switch the TV off and on
```

- **Press Home three times within 2 seconds** to switch it off: it hands the remote back to webOS and
  only watches for the next triple Home, which switches it on again. The TV shows which mode it is in.
- **Hold Back for about a second** to reach LG's home once while it is on.
- If the program that runs the relay stops, the relay gives the remote back within 2 seconds.
- The plain IR remote ("LGE RCU") is not watched: its Home still opens LG's home.
- If the TV's remote devices have other names, or the TV refuses access, the Helper stops before it
  takes the remote, and Home opens LG's home as before.
- **The risk:** while it is on, it holds the only remote. A bug can leave the arrows dead; Clean Your
  TV has one report of that on a 2025 C5 after standby, for 2 to 3 minutes. The ways out are a triple
  Home, the phone remote (it reaches the TV another way), and unplugging the TV.
- Its log is `helper.log` in the app's folder on the TV.
- Undo: `ares-install --device lounge --remove app.couchtv.helper` and take `home_helper` out.

## Keeping Developer Mode alive

A Developer Mode session runs out (reports differ: about 50 hours in a
[2022 write-up](https://elis.nu/blog/2022/07/keeping-webos-developer-mode-alive-with-home-assistant/),
up to 1000 hours on [LG's forum](https://forum.webostv.developer.lge.com/t/whats-the-way-to-extend-dev-time-with-webos-cli/28033)).
When it runs out and the TV restarts, Developer Mode goes off and **couch-tv is removed**. It also
goes off after 10 restarts with no network.

So once a day, while the TV is on, the bridge runs

```sh
ares-launch --device <ares_device> com.palmdts.devmode -p '{"extend":true}'
```

which does what the Extend button does
([reported working](https://github.com/webosbrew/dev-manager-desktop/issues/256)). It does it as
the TV comes on, just before couch-tv opens, so couch-tv covers whatever Developer Mode shows. On a
TV that stays on all day it waits until couch-tv or live TV is in front, then puts that back. It
never does it over another app.

- With no bridge at all, the app asks once a week, on screen: **Extend Developer Mode?** with
  **Extend now** and **Not now**. The question stays there until someone answers it with the remote:
  this TV drops into LG's clock (a burn-in saver) when nobody touches it, and a question that timed
  out would be missed. **Extend now** runs
  `com.webos.applicationManager/launch` with `{"id": "com.palmdts.devmode", "params": {"extend": true}}`,
  the same call ([#40](https://github.com/Seagey/couch-tv/issues/40)). LG's Developer Mode app comes
  to the front and sends the Extend; on webOS 6.5.3 it stays in front, so press Home and open
  couch-tv again, and it then says the Extend is done. webOS freezes a page's timers while another
  app is in front, so the app cannot put itself back. **Not now** keeps the question quiet for a day,
  and so does opening the dock's **Dev mode** tile, which only opens LG's Developer Mode app so
  someone can extend by hand. The **Extend Developer Mode** quick button does the same on demand.
  Nothing happens when `"extend_devmode": false` is set. The date of the last extend is kept on the
  TV (`localStorage`, `tvhome.devmode.last`), so it survives the app restarting.
- Without `ares-launch` on the bridge computer, the bridge opens Developer Mode with the same
  setting over the network remote instead. That way is **untested** and may only open the app.
  Install the ares tools.
- The bridge looks for `ares-launch` on its PATH. A bridge started by launchd may not see npm's
  folder: then set `"ares_launch": "/full/path/to/ares-launch"` on the TV in `config.json` (or the
  `ARES_LAUNCH` environment variable). `which ares-launch` prints the path.
- The last try, and whether it worked, is in `bridge/data/lg-<id>-devmode.json` and in
  `/api/tvs`. A failed try does not count as the day's: it is tried again an hour later.
- `"extend_devmode": false` in `config.json` stops it, on the bridge and in the app. Then press
  Extend yourself in the Developer Mode app now and then.

**How much time is left.** Every 6 hours while the TV is on, the bridge reads the real countdown:
it reads the session token from the TV over Developer Mode's ssh (`ares-novacom`), and asks LG's
own session check (`developer.lge.com/secure/CheckDevModeSession.dev`), the same one the
Developer Mode app uses. The token is never logged or kept. The hours left (999 after an Extend on
this C4) are in `/api/tvs` (`devmode.hours_left`) and in `bridge/data/lg-<id>-devleft.json`.

The TV home (LG only) and the phone remote then show a plain warning when couch-tv is at risk:

- **red:** couch-tv is no longer installed, or fewer than 7 days are left;
- **amber:** fewer than 900 hours are left (the Extends are not working), or, when the countdown
  cannot be read, no Extend has worked for 3 days.

They go away by themselves after the next Extend that works.

## Turning it on

With **Quick Start+** on (Settings, General), an LG that is "off" stays on the network, and the
phone's power button turns it on over the network remote. Fully off, it leaves the network, and
only a Wake-on-LAN packet can reach it, and only if the TV allows it: "Mobile TV On, Turn on via
Wi-Fi" on 2017 and later models, "IP control settings, Wake on LAN" on 2025 models (both under
the TV's network or general settings). A cable is more reliable than Wi-Fi. If it does not wake,
the phone says so and you use the TV's remote.

## If LG says no

Three things people hit on an LG, in plain words.

**"Developer Mode won't start" or "it says it is not Android."** An LG is not Android. The Android
steps you may have seen for couch-tv (Settings, About, press Build seven times, USB debugging,
Wireless debugging) are for Google TV and Android TV, and an LG has none of them. On an LG,
Developer Mode is **an app from LG**: open the LG Content Store (or Apps), search for **Developer
Mode**, install it, open it and sign in with a free LG developer account made on
[LG's developer site](https://webostv.developer.lge.com/). Then switch **Dev Mode Status** on (the
TV restarts) and, for the install, **Key Server** on. Step 1 above has the details.

**The TV refuses the `.ipk`.** An LG only takes couch-tv through Developer Mode, from a computer on
the same network. Check these, in this order:

1. **Opening the file on the TV does nothing.** An `.ipk` copied to a USB stick, or opened in the
   TV's browser, is always refused: LG installs apps only from its store or through Developer Mode.
   Install it from the computer (step 4, `ares-install`, or webOS Dev Manager).
2. **Developer Mode is off or ran out.** Open the Developer Mode app on the TV. Dev Mode Status must
   be on and the time left must be more than zero. If it ran out, switch it on again (the TV
   restarts), then install again.
3. **Key Server is off, or the passphrase is old.** Switch Key Server on in the Developer Mode app,
   then run step 2 again with the passphrase it shows now. The passphrase changes when Developer
   Mode is switched on again.
4. **The TV has a new address.** If the router gave the TV a new address, `ares-install` talks to
   nobody. Run step 2 again with the address in the Developer Mode app, and give the TV a fixed
   address in the router.
5. **An AI helper got it wrong.** If an AI agent set it up, ask it to run
   `ares-install --device <name> <file>.ipk` and read you the whole error, and to follow this page
   (docs/LG.md) rather than the Android steps. Still refused: open an issue on GitHub with the TV
   model, the webOS version (Settings, General, About this TV) and that error.

**Opening couch-tv when the TV switches on.** webOS has no setting that lets a Developer Mode app
start itself when the TV comes on, and its Home button always opens LG's own menu. So what opens
couch-tv at power on is the **bridge on a computer at home that stays on**: it sees the TV come on and
opens couch-tv within a few seconds (see "How the hook works"). The same computer presses Developer
Mode's Extend once a day, so couch-tv stays installed. With no computer, couch-tv still works as an
app: open it from the app row, or pin it to a number key with Quick Access (see "Limits to know").
If you want everything with no computer, a Google TV box (such as the Google TV Streamer) plugged
into the LG runs the full couch-tv home.

## Limits to know

- LG's Home button and the app row are LG's. couch-tv cannot hide LG's ads or menu. Leaving couch-tv
  with the Home button is expected. For an app-only setup (no bridge), LG's Quick Access can pin it:
  hold a number key on the remote while couch-tv is in front, and that key opens it from then on
  (ChrisFWCB, #56). On a rooted LG the Home button itself can open couch-tv (see "On a rooted LG").
- **If the ThinQ Home Dashboard is in front,** `ares-launch --device lounge app.couchtv.home` for an
  already running couch-tv can report success without bringing it forward. Close it first with
  `ares-launch --device lounge --close app.couchtv.home`, then launch it again (ChrisFWCB, #56).
- **Developer Mode must stay on.** If it goes off (the session ran out while the bridge was down,
  10 restarts with no network, a firmware update), couch-tv is removed: switch Developer Mode on
  again and rerun steps 2 and 4. Your settings live on the bridge, so nothing is lost.
- App ids differ between TVs and years. The ones in `bridge/apps.py` (`WEBOS`) come from public
  lists and the real LGs above, and every other app is found by its name. If an app does not open, find
  its id (see "Finding app ids" in step 3), and add it to that app's `ids`.
- couch-tv on LG reads its app list from the TV when webOS allows it, else from the bridge. Some
  firmware does not allow it (webOS 5.6.2 and 6.5.3 both refuse it), so there the app row stays empty
  until the bridge is on **and** the TV has accepted the remote (step 6). With no bridge, build with
  `--apps` (step 3) to bake the list in.
- **webOS 4** (2018 and 2019 models, Chrome 53) has no CSS grid or flex `gap`. The home lays the app
  row, the cards and Home settings out with flexbox and margins there instead (`html.old-engine` and
  `html.no-flex-gap` in app.css, [#46](https://github.com/Seagey/couch-tv/issues/46)), and lg/build.py
  rounds in-between font weights (620) to a hundred for it. A couch-tv Studio design's own layout has no
  such fallbacks yet. Its power on: webOS 4 has no `system/turnOn`, so the bridge tries `turnOnScreen` and then
  Wake-on-LAN (with "Mobile TV On, Turn on via Wi-Fi" switched on).
- **A new input tile can be hidden by a saved app order.** If you have already arranged your apps
  (`data.order`), a tile added later through `home.inputs` lands below the More apps line. Move it
  into the dock with Arrange apps (or `POST /api/app-order`) (#89).
- **A slow LG?** Switch on `home.lighter` first: on two 2025 LGs it took a key press from about 50 ms
  to 16 ms (#89). `home.hi_res: false` also shrinks the app from 22 MB to under 6 MB.
- No screenshots, no "what is playing", no profile picking, no pressing Play inside other apps.

## On a rooted LG

This part is only for a TV that is already rooted and has the Homebrew Channel with root status
"ok". Rooting is the owner's own choice and risk. couch-tv never roots a TV or changes its firmware,
and nothing here is a couch-tv setup step: couch-tv works without any of it. Rooting is not covered
here, and it is not recommended for couch-tv (see
[TV-COMPATIBILITY.md](TV-COMPATIBILITY.md)); see [webosbrew](https://www.webosbrew.org) if you want
to know more. Tried on the eleventh LG above (OLED B5, 2025, webOS 10.3), with no bridge.

**No Developer Mode needed.** A rooted TV installs couch-tv as an app that does not expire, so there
is nothing to extend. Set `"extend_devmode": false` on the TV in `config.json` before you build, or
the app asks every week to extend a Developer Mode that is not there.

Install over the TV's own ssh as root:

```sh
cat build/lg/app.couchtv.home_1.0.0_all.ipk | ssh root@<tv> 'cat > /tmp/couchtv.ipk'
ssh -tt root@<tv> 'luna-send -n 8 luna://com.webos.appInstallService/dev/install "{\"id\":\"com.ares.defaultName\",\"ipkUrl\":\"/tmp/couchtv.ipk\",\"subscribe\":true}"'
```

Use `ssh -tt`. Without a terminal `luna-send` prints nothing, and the install stops halfway without
saying so.

**The app list.** As root you can read the list yourself and bake it in with `--apps`:

```sh
ssh root@<tv> 'luna-send -n 1 -w 15000 luna://com.webos.applicationManager/listLaunchPoints "{}" > /tmp/apps.json; cat /tmp/apps.json' > my-tv-apps.json
```

On this TV the icons in that list are file paths on the TV (`/usr/palm/...`), not web addresses, so
`lg/build.py` does not fetch them. Copy them off the TV over ssh if you want them.

### The Home button opens couch-tv

Two ways. The first is clean but changes how the TV reads the remote. The second changes nothing on
the TV, but LG's home shows for a moment.

**Read the security warning under option 1 before you install LG Input Hook.** It opens a settings
page that can read and write files on the TV as root, and by default the whole network can reach it.

**1. LG Input Hook** (`org.webosbrew.inputhook`, in the Homebrew Channel). It hooks into the TV's
remote handling (here `lginput2` and `micomservice`) and can run a command for a key. Open the app
once, and it starts itself at every boot after that. Its settings are in
`.config/lginputhook/keybinds.json` in root's home folder, and it reloads them by itself:

```json
{"773": {"action": "exec", "command": "/var/lib/webosbrew/couchtv-homekey.sh"}}
```

Home is **773**. The log (`/tmp/lginput-hook-lginput2.log`) also shows `keyid=3` for Home, but the
keybinds go by the `uinput_code`. A small script keeps a way back to LG's own home: one press opens
couch-tv, two presses within 2 seconds open LG's home.

```sh
#!/bin/sh
# /var/lib/webosbrew/couchtv-homekey.sh: 1x Home = couch-tv, 2x within 2 s = LG's home
[ "${1:-1}" = "0" ] && exit 0                          # ignore a key release
now=$(awk '{ printf "%d", $1 * 100 }' /proc/uptime)    # hundredths of a second
last=$(cat /tmp/homekey.last 2>/dev/null || echo 0)
[ "$last" -gt "$now" ] && last=0                       # the TV restarted
echo "$now" > /tmp/homekey.last
if [ $((now - last)) -lt 200 ]; then app=com.webos.app.home; else app=app.couchtv.home; fi
luna-send -n 1 luna://com.webos.applicationManager/launch "{\"id\":\"$app\"}" > /dev/null 2>&1
```

**Mind the page it opens.** The Input Hook service also starts a settings page on port 1842,
reachable from the whole network and guarded only by an 8 character password. That page can read
and write files on the TV as root. `iptables` does not work on this TV (no kernel module), so
restrict it in the service itself: in
`/media/developer/apps/usr/palm/services/org.webosbrew.inputhook.service/service.js`, change
`server.listen(1842);` to `server.listen(1842, "127.0.0.1");`. The app on the TV keeps working,
because it already uses 127.0.0.1. Do this again after an update of Input Hook, and check it with
`netstat -tln | grep 1842`.

**2. A watcher, without a hook.** A small script follows which app is in front, and opens couch-tv
when LG's home comes to the front:

```sh
luna-send -i luna://com.webos.applicationManager/getForegroundAppInfo '{"subscribe":true}'
```

When a line has `"appId":"com.webos.app.home"`, launch `app.couchtv.home`. Start it at boot from
`/var/lib/webosbrew/init.d/` (a file name with no dot, or the TV skips it). LG's home shows for about
half a second first. Leave a way back, for example: a second Home press within a few seconds leaves
LG's home in front. The watcher also covers leaving an app and turning the TV on, so it is worth
keeping next to the Input Hook.

**Speed.** couch-tv came back in 0.2 s when it was still running. A cold start took 4.1 s, and 0.9 s
with `home.hi_res: false`. webOS closed couch-tv after about a minute in another app, so most Home
presses are a cold start.

## The bridge on Windows

From the tenth real LG ([#136](https://github.com/Seagey/couch-tv/issues/136), a Windows 10 PC):

- **Make the Wi-Fi Private.** Windows treats a Wi-Fi marked Public as unsafe and blocks other devices
  from reaching the bridge, so the TV home and the phones cannot connect. Settings, Network and
  Internet, Wi-Fi, the network's properties, Network profile type: **Private**.
- **Let the bridge's Python through Windows Firewall.** Allow `.venv\Scripts\python.exe` (Windows
  Security, Firewall and network protection, Allow an app through firewall), or from an administrator
  PowerShell, with your own folder:
  `New-NetFirewallRule -DisplayName "couch-tv bridge" -Program "C:\couch-tv\.venv\Scripts\python.exe" -Direction Inbound -Action Allow -Profile Private`
- **The time zone database.** Windows has none of its own for Python, so `bridge/requirements.txt`
  now installs `tzdata` there. If the bridge stops at start with `ZoneInfoNotFoundError: No time zone
  found with key`, run `.venv\Scripts\pip install tzdata`.
- **Start it at logon.** launchd and systemd are for a Mac and Linux; on Windows a Task Scheduler task
  that runs when you log on worked. Save a small script, for example `C:\couch-tv\start-bridge.ps1`:

  ```powershell
  # Put node and the ares tools on PATH (npm installs ares under %APPDATA%\npm), then start the bridge.
  $env:Path = "C:\Program Files\nodejs;$env:APPDATA\npm;" + $env:Path
  Set-Location C:\couch-tv
  # Make LG's device list where this process can see it (see step 2, "Windows, and an app's own terminal").
  ares-setup-device -m lounge -i "privatekey=lounge_webos" -i "passphrase=XXXXXX"
  .\.venv\Scripts\python.exe bridge\server.py
  ```

  `lounge` and the passphrase are the ones from step 2. If the list is empty, `-m` has nothing to
  modify: add the TV with the `-a` line from step 2 first. Then create the task, from a normal PowerShell:

  ```powershell
  schtasks /Create /TN "couch-tv bridge" /SC ONLOGON /TR "powershell -NoProfile -ExecutionPolicy Bypass -File C:\couch-tv\start-bridge.ps1"
  ```

  The passphrase sits in that script in plain text, the same as on the TV's screen; keep the folder
  to yourself.

## The bridge in Docker on a NAS

The fifth real LG ran its bridge in Docker on a Synology (a `node:22-bookworm-slim` image with
python3 and `@webos-tools/cli`, the repo mounted at `/app`, `network_mode: host`, an entrypoint that
copies the Developer Mode key into `/root/.ssh` and runs `ares-setup-device` with the passphrase
from an environment variable). ChrisFWCB offered a Dockerfile and compose file in
[#56](https://github.com/Seagey/couch-tv/issues/56) as an example for NAS owners; they are not in the
repo yet.

## Undo

1. Remove the app: `ares-install --device lounge --remove app.couchtv.home`, or delete it from
   LG's app row with the TV remote (how depends on the year: usually hold OK on the tile, then
   remove).
2. Developer Mode off: open the Developer Mode app and switch Dev Mode Status off (the TV restarts),
   or uninstall the Developer Mode app.
3. Take the TV out of `config.json` and restart the bridge, and delete
   `bridge/data/lg-<id>-key.txt` and `bridge/data/lg-<id>-devmode.json`. The client key is then
   gone from the computer. The TV may keep its own note of the accepted remote, which is harmless
   (where to remove it on the TV differs by year and was not checked).
   With encrypted storage (`COUCHTV_CREDENTIAL_BACKEND=systemd`) the key is not in `bridge/data`:
   delete `lg-<id>-client-key.cred`, and `lg-ares-config.cred` (the Developer Mode profile), from
   `COUCHTV_CREDENTIAL_DIR` instead, and `claude-oauth.cred` if the assistant used one.
4. On the computer: `ares-setup-device -r lounge` (with encrypted storage there is no ares profile
   to remove: deleting `lg-ares-config.cred` in step 3 did it).

Nothing else on the TV was changed.
