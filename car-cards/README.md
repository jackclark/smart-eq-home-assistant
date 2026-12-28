# Car cards

![The 3D car above the status and trips cards, with example values](../preview.png)

Two Home Assistant cards that go with the [3D car](../3d-car/), or work without it:

- **`ovms-car-status-card`** shows what it costs to fill up, the last charge and the 12V battery, plus warnings for tyres, a low 12V battery or an open front right door. With `mode: out` it shows range, distance from home and the current drive instead.
- **`ovms-car-trips-card`** shows distance, cost and efficiency by week or month, and your latest trips. Tap a bar or a trip for details.

## What you need

- The [OVMS integration](https://github.com/enoch85/ovms-home-assistant) for the status card
- The sensors in [`trips/`](../trips/) for the trips card and the last charge

## Install

1. Copy `ovms-car-cards.js` to `/config/www/`.
2. Go to *Settings* → *Dashboards* → ⋮ → *Resources* and add `/local/ovms-car-cards.js?v=1` as a **JavaScript module**.
3. Add two **Manual** cards:

```yaml
type: custom:ovms-car-status-card
prefix: my_car
price: 9.9
```

```yaml
type: custom:ovms-car-trips-card
price: 9.9
```

`prefix` works as in the 3D car: if your battery sensor is `sensor.my_car_battery_level`, it's `my_car`.

For kilometres and euros, add this to both cards:

```yaml
units: km
currency: "€"
price_unit: " ct"
```

[`example-view.yaml`](example-view.yaml) is a whole page that changes when the car leaves home.

## Options

| Option | Default | Notes |
| --- | --- | --- |
| `prefix` | none | For the status card |
| `mode` | `home` | `out` for the driving layout. Status card only |
| `units` | `mi` | Or `km`, which also shows efficiency as kWh per 100 km |
| `price` | `9.9` | What you pay to charge, per kWh, in pence or cents |
| `currency`, `price_unit` | `£`, `p` | |
| `preheat` | `false` | `true` adds a pre-heat button, which **sends a command to the car**. It needs two taps |
| `kwh_per_percent` | `0.17` | kWh per 1% of battery. For another car, divide the usable battery size in kWh by 100 |
| `max_mi_per_kwh` | `7` | Anything better is treated as badly recorded. Always in miles |
| `low_volts`, `fair_volts` | `12.0`, `12.4` | Where the 12V tile turns red and amber |
| `road_factor` | `1.4` | Used to guess the road distance home from the straight line |
| `show` | `3` | Trips listed before "Show last" |
| `entities` | none | Use other sensors, such as `entities: {battery: sensor.other}`. The names are at the top of the file |

## Good to know

- Costs use one price for everything and leave out charging losses. ≈ means worked out from the battery %.
- The distance home and "to spare" are rough guides, not a route.
- The driving layout hasn't been tried on a real drive yet.
