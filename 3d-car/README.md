# 3D smart EQ card

![The card while charging, with example values](preview.png)

A Home Assistant card with a 3D smart EQ fortwo. Drag to spin it, pinch to zoom, and double-tap to reset. The charge lead appears when the car is plugged in, the lights and right-hand door follow the real car, and tyre pressures show beside the wheels.

## Install

1. Copy `smart-eq-3d-card.js` to `/config/www/`.
2. Go to *Settings* → *Dashboards* → ⋮ → *Resources* and add `/local/smart-eq-3d-card.js?v=1` as a **JavaScript module**. If you can't see Resources, turn on Advanced mode in your user profile.
3. Add a **Manual** card:

```yaml
type: custom:smart-eq-3d-card
prefix: my_car
rate: sensor.my_electricity_price
```

`prefix` is for the [OVMS integration](https://github.com/enoch85/ovms-home-assistant). If your battery sensor is `sensor.my_car_battery_level`, the prefix is `my_car`.

When you update the file, raise the number after `?v=` so browsers load the new one.

## Options

All are optional. Set an entity yourself if its name doesn't follow the prefix, or if you don't use OVMS.

| Option | With `prefix: my_car` | Notes |
| --- | --- | --- |
| `battery` | `sensor.my_car_battery_level` | % |
| `range` | `sensor.my_car_estimated_range` | |
| `car_charging` | `binary_sensor.my_car_charging_status` | |
| `car_power` | `sensor.my_car_charge_power` | Used when charging away from home |
| `front_right_door` | `binary_sensor.my_car_front_right_door` | The only door that opens |
| `headlights` | `binary_sensor.my_car_headlights` | |
| `tyre_front_left`, `tyre_front_right`, `tyre_rear_left`, `tyre_rear_right` | `sensor.my_car_tire_pressure_front_left` and so on | |
| `tyre_alert` | `binary_sensor.my_car_tire_alerts` | Turns the pressures red |
| `location` | `device_tracker.my_car_location` | |
| `speed` | `sensor.my_car_vehicle_speed` | |
| `driving` | `binary_sensor.my_car_vehicle_on` | |
| `charger_status` | none | Home charger state. Made for the Ohme integration: `unplugged`, `pending_approval`, `charging`, `paused`, `finished` |
| `charger_power` | none | Home charger power, in W or kW |
| `rate` | none | Electricity price per kWh, such as `0.099` |
| `rate_unit` | `p` | Shown after prices, which are multiplied by 100. Use `ct` for cents |
| `cheap_below` | `0.15` | Rates under this are green |
| `speed_unit` | `mph` | Or `km/h` |
| `tyre_unit` | `psi` | Or `bar` |
| `range_unit` | none | `mi` or `km`. Left out, the range shows as the car reports it |
| `fallback_image` | none | Picture to show on devices without 3D |

Without `charger_status`, the lead shows only while the car is charging.

## Build it yourself

```
npm install
npm run build
```

## Credits

3D model: ["Smart EQ Fortwo"](https://sketchfab.com/3d-models/smart-eq-fortwo-21f21d8a8d8d4e20a1ffbfcc03736d81) by Nieve5677, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modified: recoloured, simplified and cleaned up. Please keep the credit line on the card. Everything else is in [CREDITS.md](../CREDITS.md).
