# Carbon Dioxide Sensor Zigbee Device

The Carbon Dioxide Sensor is a small Zigbee air quality monitor for the rooms you live and work in. A Sensirion SCD41 sensor measures the carbon dioxide concentration of the air, together with the temperature and the humidity, and the device reports the readings to your Zigbee network and shows the air quality on a red, amber and green traffic light. Once it is paired, Home Assistant or Zigbee2MQTT can log the readings, raise an alert or start the ventilation when the air goes stale, and the two thresholds behind the traffic light are set from there as well.

![Figure 1 (Carbon Dioxide Sensor Zigbee Device)](./Images/Device%20-%202.jpg)

## Description

The device is a single box: a small custom circuit board in a 3D-printed case that comes in a desk version and a wall-mount version. On the board sit:

* Controller: A Seeed Studio XIAO ESP32-C6 module, soldered flat onto the board, runs the Zigbee radio and the firmware. The device is powered through the module's USB-C port from any 5 V USB adapter of 1 A or more, and the board gives the sensor its own low-noise 3.3 V regulator, as Sensirion recommends.
* Sensor: A Sensirion SCD41 on a ready-made four-pin module, soldered onto a header at the far end of the board, away from the warmth of the radio module. The SCD41 measures carbon dioxide directly, by infrared absorption, rather than estimating it from other gases as cheap "eCO2" sensors do, with a specified accuracy of 50 ppm plus 2.5 % of the reading in normal indoor air. It measures the temperature and the relative humidity as well. In the case the sensor sits in its own small compartment under an air window in the cover.
* Indicators: Three 5 mm LEDs, red, amber and green, in the top of the cover.

Everything needed to build the device is in this repository: the [Gerber files](./Gerbers) for the circuit board, the [print files](./Parts) for the case, the [prebuilt firmware](./Binaries), the [Home Assistant and Zigbee2MQTT definitions](./Integrations), and the [assembly diagram and the board polarity guide](./Guides). The files are firmware version 1.0.2 and revision A of the circuit board. The design sources of the circuit board and the case and the source code of the firmware are not included.

## Features

In your smart home software the Carbon Dioxide Sensor appears as three ordinary sensors, a level and a handful of settings:

* CO2: The carbon dioxide concentration of the air in ppm (parts per million). Outdoor air is about 400 ppm; indoor air below 1000 ppm counts as good and above 1500 ppm as poor.
* Temperature and Humidity: Measured by the same sensor and reported with the CO2 reading.
* Level: `Green`, `Amber` or `Red`, decided on the device from the `Amber threshold` and the `Red threshold` that you set in ppm (1000 and 1500 by default). The level drops back only 50 ppm below a threshold, so it does not flicker, and the three LEDs show it whether or not the network is up. For the first minute after power-up the level reads `Warmup` with the amber LED blinking, and it reads `Fault` with the red LED blinking should the sensor stop answering.
* LED indication: Switch the three LEDs off where their light is unwelcome, for example in a bedroom at night. The device measures and reports as before, and `Identify` still lights the LEDs.
* Calibration: `Automatic self-calibration`, on by default, keeps the sensor accurate on its own as long as the room sees fresh air for a while every week. Where that never happens, switch it off and use `Forced recalibration` with a `Forced recalibration target` in air of known CO2 content, for example outdoors at 400 ppm.
* Altitude and Temperature offset: Enter the altitude of your home for the sensor's pressure compensation, and adjust the offset that corrects the warmth the device itself adds to the temperature reading.

The readings are reported on change and at least once a minute. The device keeps the thresholds and the LED setting across power cuts and the sensor keeps its calibration and the other settings in its own memory, so after a power cut everything comes back as it was. The `Identify` function of Home Assistant and Zigbee2MQTT chases the three LEDs, and a button inside the case restores the defaults and pairs the device with a different network when you move it.

## Benefits

* Know when to open a window: Carbon dioxide is the best everyday measure of how stale the air in a room is, because people breathe it out and nothing else indoors makes much of it. Above about 1000 ppm people get drowsy and concentration suffers, long before anyone notices a smell. The traffic light tells you at a glance, and the automation can tell everyone else.
* A real measurement: The SCD41 is a true CO2 sensor that calibrates itself, not a guess derived from volatile compounds, so its readings can be compared across rooms and across months.
* Works on its own: The level and the LEDs are computed on the device, so the traffic light keeps working in a room without a hub, in a guest room or while the network is down.
* Local and private: Zigbee needs no Wi-Fi, no cloud account and no app. The device keeps working when the internet is down, and nothing about your home leaves the house.
* Easy to automate: The three readings use the standard Zigbee clusters, so Home Assistant and Zigbee2MQTT show them as ordinary CO2, temperature and humidity sensors that every automation, graph and threshold helper understands. The level and the settings need only a small [converter file](./Integrations/Carbon_Dioxide_Sensor.mjs) for Zigbee2MQTT or a [quirk file](./Integrations/Carbon_Dioxide_Sensor.py) for Home Assistant, both in this repository.
* Good for your network: The device is mains powered and acts as a Zigbee router, relaying traffic for battery-powered sensors nearby and extending the reach of your network.
* Affordable and undemanding: It is built from a ready-made sensor module, a handful of common parts, a small circuit board and two 3D-printed parts, and a 1 A USB adapter such as a phone charger powers it.

## Usage

* Ventilation on demand: Open a window when the level turns amber and start a fan, an extractor or the ventilation unit when it turns red, and stop again when it is back to green. Ventilating when the air needs it, rather than on a schedule, keeps the air fresh and the heat in.
* Bedrooms at night: Carbon dioxide climbs steadily in a closed bedroom overnight and is a common reason for a heavy head in the morning. Switch the LEDs off and let the sensor run the ventilation quietly during the night, or just look at the graph in the morning and decide whether the door should stay open.
* Home office, study and meeting room: Keep the air fresh where people need to concentrate: a home office during a long video call, a child's room during homework, a meeting room or classroom with many people in it.
* Notifications you can see: Pair it with the RGB LED Stick: a calm effect at low brightness when the level turns amber means "open a window", a bright flash on red means "now".
* Climate and comfort: Use the temperature and the humidity for heating, humidifier and dehumidifier automations, or simply to see how warm and how damp each room really is.
* Greenhouses, workshops and hobby rooms: Follow the carbon dioxide level in a greenhouse, a grow tent or a workshop to see how well the ventilation keeps up, with the self-calibration switched off where the air never gets fresh.

## Getting Started

Order the circuit board with the [Gerber archive](./Gerbers/Carbon_Dioxide_Sensor_Gerbers.zip) and print the case from the [print files](./Parts), solder the few components and the sensor module onto the board and screw the board into the case. Flash the [prebuilt firmware](./Binaries) to the XIAO ESP32-C6 over USB, plug the device into a USB adapter and allow new devices to join in Zigbee2MQTT or Home Assistant. Once the indicator LED stops blinking and the amber LED has finished its first minute, the readings arrive on their own: set the two thresholds to your liking, enter your altitude and let the automations take it from there.

The [Carbon Dioxide Sensor Zigbee Device User Manual](./Carbon%20Dioxide%20Sensor.md) has the complete bill of materials with part links, step-by-step assembly instructions with photos, the firmware flashing procedure, the calibration and temperature offset procedures, and the setup of the Zigbee2MQTT converter and the Home Assistant quirk.

## Support

There are two support options:

* Free support: Use the [issues](https://github.com/ByteZoo-Automations/carbon-dioxide-sensor/issues) of this repository. They are answered on a best-effort basis, with no guaranteed response or resolution time (no SLA).
* Paid support: See [Support Options](https://github.com/ByteZoo-Automations/guides/blob/main/Guides/Support%20Options.md).

## Disclaimer

The Carbon Dioxide Sensor is a do-it-yourself design. The assembled device has not been tested or certified against any safety, radio or other regulatory standard. It is not a safety device: it shows how stale the air in a room is, its readings depend on the calibration of the sensor and can drift, and the device can stop working without notice. It measures carbon dioxide only and does not detect carbon monoxide, smoke or combustible gases, so it does not replace a carbon monoxide, smoke or gas alarm, and it is not a monitor for places where carbon dioxide can reach dangerous levels, such as rooms with fermentation, dry ice or gas cylinders. Do not rely on its readings to protect people or property. You build and use it at your own risk, and you are responsible for its safety and for its compliance with the laws that apply to you. The content of this repository is provided "as is", without warranty of any kind, under the [MIT License](./LICENSE.md). The prebuilt firmware contains third-party software under its own licenses, listed in [THIRD-PARTY-NOTICES.md](./THIRD-PARTY-NOTICES.md).

<!--- Category: Devices, Tags: Zigbee, Carbon Dioxide Sensor, CO2 Sensor --->