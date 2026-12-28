# PyOVMS trips and charges in Home Assistant

Shows the trips and charges that a [PyOVMS](https://github.com/CrashOverride2/PyOVMS) server records for your car in Home Assistant, with cost per trip and per mile.

It works alongside the [OVMS integration](https://github.com/enoch85/ovms-home-assistant), which gives live values. This adds the history. It was built and tested with a smart EQ fortwo on the public Turboserv server. Other OVMS cars should work, but I haven't tried them.

Example of the plain table, with made-up trips:

| When | Miles | Time | Avg | Used | Cost at 9.9p | mi/kWh |
|:--|--:|--:|--:|--:|--:|--:|
| Sat 6 Jun 11:05 | 5.3 | 21 min | 15 mph | 1.03 kWh | 10p | 5.1 |
| Fri 5 Jun 17:40 | 12.0 | 24 min | 30 mph | ≈2.21 kWh | ≈22p | ≈5.4 |

## What you need

- A PyOVMS server with [PyOVMS-Karto](https://github.com/CrashOverride2/PyOVMS-Karto) for trips, such as Turboserv
- **Trip tracking** and **Charge logging** switched on for your vehicle. In OVMS Connect they're under *Config* → *PyOVMS Configuration*. Trip tracking stores your routes on the server.
- Optional: the OVMS integration, for energy figures that allow for braking recovery

## Install

1. On your PyOVMS server, go to *Profile* → *API Keys* and create a key for Home Assistant. **A key gives full access to your account, including commands to the car, so keep it secret.**
2. Add it to `secrets.yaml`:
   ```yaml
   pyovms_api_key: "your-key"
   ```
3. Copy `pyovms_trips.yaml` to `/config/packages/` and replace `YOUR_VEHICLE_ID` and `YOUR_CAR`, as explained at the top of the file.
4. Turn on packages in `configuration.yaml`, if you haven't already:
   ```yaml
   homeassistant:
     packages: !include_dir_named packages
   ```
5. Check the configuration and restart Home Assistant.
6. Show them on a dashboard with the [car cards](../car-cards/). If you'd rather not install anything, add a **Manual** card and paste in `trips.yaml` or `month-by-month.yaml`, which are plain tables.

## Settings

Both plain tables start with two settings: `price` (pence per kWh) and `per_percent` (kWh per 1% of battery). I worked out 0.17 from ten trips in a smart EQ. For another car, divide the usable battery size in kWh by 100.

## Good to know

- **Installed this before the car cards were added?** Add `- weekly` above `- monthly` in `pyovms_trips.yaml` and restart, or the weekly chart stays empty.
- Trips take a few minutes to appear, because the server waits for the drive to end and Home Assistant checks every 5 minutes.
- The cards and tables don't use the energy figure from the trip list. It doesn't subtract energy recovered by braking, and on my car it was sometimes too low (seen with Karto on Turboserv in December 2026).
- Home Assistant may log a warning that the attributes of "Car trips recorded" are too large to keep in its history. The current values still work.
- Costs leave out charging losses.

## Credits

See [CREDITS.md](../CREDITS.md).
