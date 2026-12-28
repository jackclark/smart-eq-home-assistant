# Smart EQ for Home Assistant

Two things I use for my smart EQ fortwo in Home Assistant. They work separately, so take whichever you want.

| Folder | What it does |
| --- | --- |
| [`3d-car/`](3d-car/) | A dashboard card with a 3D smart EQ you can spin. Shows battery, range, charging, cost, tyre pressures, lights and an open door |
| [`trips/`](trips/) | Trips, charges and monthly costs from a PyOVMS server |

![The 3D card while charging, with example values](3d-car/preview.png)

**Made with AI:** I built this with [Claude](https://claude.com), Anthropic's AI assistant. Claude wrote the code and these instructions, and I use it with my own car.

Both read data that an [OVMS](https://github.com/openvehicles/Open-Vehicle-Monitoring-System-3) module collects from the car. Neither sends commands to it.

## Credits

This is built on other people's work: the 3D model is by Nieve5677, OVMS is by the Open Vehicles project, and PyOVMS and OVMS Connect are by Carsten Schmiemann. See [CREDITS.md](CREDITS.md).

## Licence

My code is [MIT](LICENSE). **The 3D car model is not**: it is CC BY 4.0, so if you share it you must keep the credit to Nieve5677. That applies to `3d-car/src/smart-car.glb` and to `3d-car/smart-eq-3d-card.js`, which has the model inside.

This is a personal project. It isn't affiliated with or endorsed by smart, Mercedes-Benz, or anyone in the credits.
