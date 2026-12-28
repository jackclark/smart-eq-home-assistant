# Smart EQ for Home Assistant

What I use for my smart EQ fortwo in Home Assistant. The 3D car works on its own. The car cards get their trips from the sensors in `trips/`.

| Folder | What it does |
| --- | --- |
| [`3d-car/`](3d-car/) | A 3D smart EQ you can spin. Shows battery, range, charging, cost, tyre pressures, lights and an open door |
| [`car-cards/`](car-cards/) | Two cards: what matters now (cost to fill up, last charge, 12V battery, and distance home when you're out), and your trips with weekly and monthly charts |
| [`trips/`](trips/) | The sensors behind the trips: trips, charges and monthly totals from a PyOVMS server |

![The 3D car, status tiles, trip chart and latest trips, with example values](preview.png)

**Made with AI:** I built this with [Claude](https://claude.com), Anthropic's AI assistant. Claude wrote the code and these instructions, and I use it with my own car.

The car data comes from an [OVMS](https://github.com/openvehicles/Open-Vehicle-Monitoring-System-3) module in the car. Nothing here sends commands to the car, unless you turn on the optional pre-heat button.

## Credits

This is built on other people's work: the 3D model is by Nieve5677, OVMS is by the Open Vehicles project, and PyOVMS and OVMS Connect are by Carsten Schmiemann. See [CREDITS.md](CREDITS.md).

## Licence

My code is [MIT](LICENSE). **The 3D car model is not**: it is CC BY 4.0, so if you share it you must keep the credit to Nieve5677. That applies to `3d-car/src/smart-car.glb` and to `3d-car/smart-eq-3d-card.js`, which has the model inside.

This is a personal project. It isn't affiliated with or endorsed by smart, Mercedes-Benz, or anyone in the credits.
