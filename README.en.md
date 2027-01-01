> Current path: Comma → own receiver app → HA. [Recovery guide](docs/CLEAN_INSTALL_RECOVERY.md).

# Carrot HA — Volkswagen MEB

[한국어](README.md) | English

Collect vehicle data on a comma device running Carrotpilot, store it in your own HAOS vehicle receiver, and view it in Home Assistant (HA). It covers battery and charging, trip routes and drive replay, parking recordings and a vehicle journal, and lets you change CarrotPilot settings remotely. Remote control of driving or doors is not supported.

The implementation was used on an ID.4 and adapted for configurable MEB vehicles. **ID. Buzz and other MEB models, and all Carrotpilot branches, have not been validated.** Home Assistant 2026.9 or later is required. The dashboard API currently requires an HA administrator account.

## Features

| Screen | What you can do |
| --- | --- |
| **My car** | Battery level, range, locks, 12V battery and odometer. While charging: power and the expected time to 80% and 100% |
| **Trips** | Routes, distance, time, efficiency and battery use of the last 14 days. Merge trips up to 30 minutes apart; openpilot usage statistics |
| **Drive replay** | Video, gauges and map of the last 14 days, played together. Nerd mode adds the motor, battery, speed and braking of each wheel, and TCS/ABS activity |
| **Location** | Last parking location and address, with a parking note for a pillar number or photo |
| **Charging** | Charging records, monthly energy and cost, battery use by day and hour. Saving the billed amount compares price, efficiency and charging loss with earlier charges |
| **Parking recordings** | Up to 20 hours from the front and cabin cameras. 360° view, 1–16x speed, download, choice of storage folder. Live 360° view while parked |
| **Vehicle journal** | Charging, fuel, maintenance, washing, insurance and other costs, with trends, a map and a savings comparison. Fills in fuel receipts from a photo, compares with the last refuel, keeps photos, has a trash |
| **Journal management** | Several vehicles, including combustion cars; import of spreadsheet records from the Michael app; NAS backup and restore |
| **Parameters** | Change CarrotPilot settings from HA |
| **Drive logs** | Recent drives by segment, in the Carrot web log screen |
| **Remote terminal** | Connect to the comma while parked, check for updates, Git Pull, reboot |
| **Debug** | Vehicle signals and comma status |

Receipts are read inside the browser; the photo is not sent anywhere. The vehicle journal is in Korean only.

## Screens

Every screen below uses made-up data. No real trips, locations or video are shown.

### My car

<picture><source media="(prefers-color-scheme: light)" srcset="docs/images/demo/car-wide-en-light.webp"><img src="docs/images/demo/car-wide-en.webp" alt="My car overview" width="100%"></picture>

<table><tr>
<td align="center"><img src="docs/images/demo/tour-en.webp" alt="A quick tour" width="260"><br><sub>A quick tour</sub></td>
<td align="center"><img src="docs/images/demo/car-en-trips.webp" alt="Trips" width="260"><br><sub>Trips</sub></td>
<td align="center"><img src="docs/images/demo/car-en-parking.webp" alt="Location" width="260"><br><sub>Location</sub></td>
</tr></table>

<table><tr>
<td align="center"><img src="docs/images/demo/charging-en.webp" alt="While charging" width="260"><br><sub>While charging</sub></td>
<td align="center"><img src="docs/images/demo/car-en-charge.webp" alt="Charging and battery" width="260"><br><sub>Charging and battery</sub></td>
<td align="center"><img src="docs/images/demo/nvr-en-nvr.webp" alt="Parking recordings" width="260"><br><sub>Parking recordings</sub></td>
</tr></table>

<table><tr>
<td align="center"><img src="docs/images/demo/compare-en.webp" alt="Compared with earlier charges" width="260"><br><sub>Compared with earlier charges</sub></td>
</tr></table>

### Parking recordings in 360°

<img src="docs/images/demo/parking-360-en.webp" alt="Dragging to look around in a parking recording" width="100%">

### Drive replay

<img src="docs/images/demo/replay-en.webp" alt="Video, gauges and map playing together" width="100%">

<img src="docs/images/demo/nerd-en.webp" alt="Wheel speeds and TCS activity in nerd mode" width="100%">

### Vehicle journal (Korean only)

<picture><source media="(prefers-color-scheme: light)" srcset="docs/images/demo/journal-wide-light.webp"><img src="docs/images/demo/journal-wide.webp" alt="Vehicle journal overview" width="100%"></picture>

<table><tr>
<td align="center"><img src="docs/images/demo/tour-journal.webp" alt="A quick tour" width="260"><br><sub>A quick tour</sub></td>
<td align="center"><img src="docs/images/demo/journal-phone-1.webp" alt="Trends" width="260"><br><sub>Trends</sub></td>
<td align="center"><img src="docs/images/demo/journal-phone-2.webp" alt="Savings" width="260"><br><sub>Savings</sub></td>
</tr></table>

<table><tr>
<td align="center"><img src="docs/images/demo/receipt.webp" alt="Filled in from a receipt" width="260"><br><sub>Filled in from a receipt</sub></td>
</tr></table>

### Other screens (Korean only)

<table><tr>
<td align="center"><img src="docs/images/demo/params.webp" alt="Parameters" width="400"><br><sub>Parameters</sub></td>
<td align="center"><img src="docs/images/demo/logs.webp" alt="Drive logs" width="400"><br><sub>Drive logs</sub></td>
</tr></table>

<table><tr>
<td align="center"><img src="docs/images/demo/terminal.webp" alt="Remote terminal" width="400"><br><sub>Remote terminal</sub></td>
<td align="center"><img src="docs/images/demo/debug.webp" alt="Debug" width="400"><br><sub>Debug</sub></td>
</tr></table>

**[Open the demo](https://helico717.github.io/carrot-ha/)** to try every screen in a browser, with no install and no car. To run it on your own computer, see [how to run the demo](demo/README.md).

<sub>Maps © OpenStreetMap contributors</sub>

## Documentation & Guides

- [Development & Deployment Workflow](docs/DEVELOPMENT_WORKFLOW.md) / [AI Agent Guidelines (AGENTS.md)](AGENTS.md): **Essential reading**. Two-repository architecture and git-based deployment rules (strictly no manual SSH file manipulation on Comma).
- [Remote Terminal Setup Guide](docs/TERMINAL_SETUP.md): Cellular-ready parked remote terminal in Home Assistant with one-click Git Pull and reboot shortcuts.
- [Full Dashboard & Entity Guide (Korean)](docs/GUIDE.md): Badges, telemetry sensors, charging calculation semantics, and troubleshooting.
- [Comma Parameter Sync Setup Guide](docs/COMMA_PARAM_SETUP.md): Remote parameter tuning architecture and safety policies.
- Reflashed your comma? See the [Windows/Mac collector recovery guide (Korean)](docs/REINSTALL.md), including lost credentials and end-to-end HA checks.

## Installation and recovery

Follow the [step-by-step installation and recovery guide](docs/CLEAN_INSTALL_RECOVERY.md).
It covers HA-only, Comma-only and combined clean installations, backups, and Windows/Mac commands.
Install your own HAOS receiver app, configure external HTTPS, and connect the HA integration.
No cloud account setup is required.

## Show the dashboard in Home Assistant

Do this after installation, once vehicle data reaches HA. Sign in with an HA administrator account.

| Screen | How to open it |
| --- | --- |
| **My car** (status, trips, charging, battery) | Steps 1-3 below |
| **Vehicle journal** (expenses, Korean only) | Nothing to do. `차계부` appears in the sidebar once the integration is added |
| Parameters, driving logs, remote terminal | Step 1, then [more screens](#more-screens) |

### 1. Register the screen file (once)

1. Open **Settings → Dashboards**, then **Resources** in the three-dot menu at the top right.
   If the menu is missing, open `/config/lovelace/resources` after your HA address.
2. Select **Add resource**, enter the address below and choose **JavaScript module**.

```text
/carrot_ha_static/carrot-dashboard.js
```

3. Reload the browser. Close and reopen the mobile app.

### 2. Create a dashboard

1. Open **Settings → Dashboards → Add dashboard → New dashboard from scratch**.
   Name it, for example `My car`, and turn on **Show in sidebar**.
2. Open the new dashboard and select the pencil at the top right.
3. Select the pencil next to the view name, set the view type to **Panel (single card)** and save.
   The card then uses the full width.

### 3. Add the card

1. Select **Add card**, search for `Carrot` and choose **Carrot HA — MEB**.
   If it is not listed, choose **Manual** at the bottom and paste this:

```yaml
type: custom:carrot-dashboard-card
```

2. Save and select **Done**. Open it from the sidebar.

With more than one vehicle, add the device ID you chose when adding the integration. You can also set the name and picture.

```yaml
type: custom:carrot-dashboard-card
device_id: my-meb
vehicle_name: My ID.4
vehicle_image: /local/my-car.png
```

Picture size and location: [vehicle image guide](docs/VEHICLE-IMAGE.en.md).

### More screens

| Screen | Card | First |
| --- | --- | --- |
| Parameters | `custom:carrot-params-card` | [Parameter guide](docs/COMMA_PARAM_SETUP.md) |
| Driving logs | `custom:carrot-logs-card` | [Driving log guide](docs/driving-logs-setup.md) |
| Remote terminal | `custom:carrot-terminal-card` (`device_id` required) | Also add the resource `/carrot_ha_static/carrot-terminal-card.js`. [Terminal guide](docs/TERMINAL_SETUP.md) |

### If the screen does not appear

| What you see | Check |
| --- | --- |
| `Custom element doesn't exist` or a configuration error | The resource address and type in step 1, then reload |
| `Carrot HA device not found` | `device_id` must match the integration. With one vehicle, remove that line |
| The card appears without values | Vehicle data has not arrived yet. See the connection checks in the [installation guide](docs/CLEAN_INSTALL_RECOVERY.md) |
| Nothing for other family accounts | Only HA administrator accounts are supported for now |
| The old screen after an update | Restart HA and reload the browser |

## Other MEB vehicles

- Start with Carrotpilot already working on your vehicle.
- The `vw_meb` DBC (the definitions used to interpret CAN messages) and the required messages must be available. Installer checks do not prove that the readings are correct on your vehicle.
- While parked, compare SOC, odometer, and outside temperature with the vehicle. Check trip and charging records after normal use.
- Do not assume an ID. Buzz has the same battery capacity as an ID.4. Configure the SOC calculation capacity for your vehicle.
- Charging power is estimated from battery energy increases, not read from the charger's meter. Slow/fast charging classification is also an estimate.
- Collected but unsent records are retried after connectivity returns. Periods without power or CAN data cannot be reconstructed.
- Some calculations and labels remain Korea-oriented, including charging cost estimates in KRW. Do not treat them as local electricity bills.

## Privacy

Each user runs their own vehicle receiver service. Never upload tokens, databases, routes, logs, or connection settings to this repository. The project does not provide a shared server collecting users' vehicle data.

## Credits

Legacy server and CAN reference code: [source information](cloudflare/SOURCE.md), [legacy server license](cloudflare/LICENSE.upstream), [collector reference license](collector/LICENSE.reference).
Maps use Leaflet and OpenStreetMap; keep map attribution visible. The project owner supplied the brand image. This is not an official or certified Carrotpilot, Volkswagen, or Home Assistant product.

Maintainers: see [publishing and releases](docs/PUBLISH.en.md).
