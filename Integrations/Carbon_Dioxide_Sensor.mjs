import { deviceEndpoints, co2, temperature, humidity, numeric, binary, enumLookup, identify, setupConfigureForBinding } from "zigbee-herdsman-converters/lib/modernExtend";

// Constants
const LEVEL_ICON = 'mdi:traffic-light';
const THRESHOLD_ICON = 'mdi:tune-variant';
const ALTITUDE_ICON = 'mdi:image-filter-hdr';
const OFFSET_ICON = 'mdi:thermometer-minus';
const CALIBRATION_ICON = 'mdi:target';
const LED_ICON = 'mdi:led-on';
const endpointMapping = { sensor: 1, status: 2, amber: 3, red: 4, automatic: 5, altitude: 6, temperature: 7, target: 8, forced: 9, indication: 10 };  // the endpoint names also suffix the properties
const levelLookup = { Green: 0, Amber: 1, Red: 2, Warmup: 3, Fault: 4 };

// The modern extends take no 'homeassistant' argument yet, so set the Home Assistant icon on the exposes themselves
const withIcon = (extend, icon) => {
    for (const expose of extend.exposes) {
        expose.withHomeAssistant({ icon: icon });
    }
    return extend;
};

// Measurements: the standard CO2, temperature and humidity clusters on endpoint 1 (their properties keep their plain names
// through multiEndpointSkip). The device reports them on change and at least every 60 s on its own; the reporting below
// asks for the same from Zigbee2MQTT's side (10 ppm, 0.2 °C and 1 % changes).
const measurements = [
    co2({ description: 'Carbon dioxide concentration', precision: 0, reporting: { min: 0, max: 60, change: 0.00001 } }),
    temperature({ precision: 1, reporting: { min: 0, max: 60, change: 20 } }),
    humidity({ precision: 1, reporting: { min: 0, max: 60, change: 100 } }),
];

// Level: the device's Green / Amber / Red decision (Multistate Input, endpoint 2, the only cluster of its kind, so its property
// keeps the plain name 'level' through multiEndpointSkip).
// The device reports the level itself, addressed to the coordinator: on every change and once a minute. Zigbee2MQTT therefore
// configures no reporting for it, although the present value is a reportable attribute on the ESP Zigbee stack.
const level = withIcon(enumLookup({
    name: 'level',
    lookup: levelLookup,
    cluster: 'genMultistateInput',
    attribute: 'presentValue',
    description: 'Green, Amber or Red against the thresholds; Warmup for the first minute after power-up; Fault when the sensor does not answer',
    access: 'STATE_GET',
    reporting: false,
}), LEVEL_ICON);

// Thresholds: settable, kept by the device across power cycles (Analog Output, endpoints 3 and 4).
// The device reports a setting itself, addressed to the coordinator, when it corrects a rejected value and after a join, so no
// reporting is configured for the settings either (the Analog and Binary Output present values are reportable attributes too).
const thresholds = withIcon(numeric({
    name: 'threshold',
    cluster: 'genAnalogOutput',
    attribute: 'presentValue',
    label: 'Threshold',
    description: 'Level threshold in ppm: Amber at or above the amber value, Red at or above the red value, each with 50 ppm hysteresis on the way down; amber must stay below red',
    endpointNames: ['amber', 'red'],
    unit: 'ppm',
    valueMin: 400,
    valueMax: 5000,
    valueStep: 1,
    precision: 0,
    access: 'ALL',
    entityCategory: 'config',
    reporting: false,
}), THRESHOLD_ICON);

// Automatic self-calibration: kept in the sensor (Binary Output, endpoint 5)
const automaticSelfCalibration = withIcon(binary({
    name: 'self_calibration',
    cluster: 'genBinaryOutput',
    attribute: 'presentValue',
    valueOn: ['ON', 1],
    valueOff: ['OFF', 0],
    label: 'Self-calibration',
    description: 'The sensor takes the lowest CO2 of each week as fresh air (400 ppm), so it needs fresh air for some time every week; switch this off where that never happens and recalibrate by hand instead',
    endpointName: 'automatic',
    access: 'ALL',
    entityCategory: 'config',
    reporting: false,
}), CALIBRATION_ICON);

// Altitude: kept in the sensor, for its pressure compensation (Analog Output, endpoint 6)
const altitude = withIcon(numeric({
    name: 'sensor',
    cluster: 'genAnalogOutput',
    attribute: 'presentValue',
    label: 'Sensor',
    description: 'Height of the device above sea level, for the pressure compensation of the sensor',
    endpointNames: ['altitude'],
    unit: 'm',
    valueMin: 0,
    valueMax: 3000,
    valueStep: 1,
    precision: 0,
    access: 'ALL',
    entityCategory: 'config',
    reporting: false,
}), ALTITUDE_ICON);

// Temperature offset: kept in the sensor (Analog Output, endpoint 7)
const temperatureOffset = withIcon(numeric({
    name: 'offset',
    cluster: 'genAnalogOutput',
    attribute: 'presentValue',
    label: 'Offset',
    description: 'How much warmer the sensor reads than the room because of the heat of the device itself; raise it when the reported temperature is too high, lower it when it is too low',
    endpointNames: ['temperature'],
    unit: '°C',
    valueMin: 0,
    valueMax: 20,
    valueStep: 0.1,
    precision: 1,
    access: 'ALL',
    entityCategory: 'config',
    reporting: false,
}), OFFSET_ICON);

// Forced recalibration: the target is the CO2 concentration of the air the sensor is in (Analog Output, endpoint 8); switching
// the recalibration ON after the sensor has measured that air for at least 3 minutes recalibrates it, and the device switches
// it OFF again when it is done (Binary Output, endpoint 9)
const recalibrationTarget = withIcon(numeric({
    name: 'calibration',
    cluster: 'genAnalogOutput',
    attribute: 'presentValue',
    label: 'Calibration',
    description: 'CO2 concentration of the air the sensor is in when a forced recalibration is started; fresh outdoor air is about 400 ppm',
    endpointNames: ['target'],
    unit: 'ppm',
    valueMin: 400,
    valueMax: 2000,
    valueStep: 1,
    precision: 0,
    access: 'ALL',
    entityCategory: 'config',
    reporting: false,
}), CALIBRATION_ICON);
const forcedRecalibration = withIcon(binary({
    name: 'recalibration',
    cluster: 'genBinaryOutput',
    attribute: 'presentValue',
    valueOn: ['ON', 1],
    valueOff: ['OFF', 0],
    label: 'Recalibration',
    description: 'Switch ON to recalibrate the sensor to the calibration target after it has measured that air for at least 3 minutes; the device switches it OFF again when it is done',
    endpointName: 'forced',
    access: 'ALL',
    entityCategory: 'config',
    reporting: false,
}), CALIBRATION_ICON);

// LED indication: OFF keeps the three status LEDs dark, kept by the device across power cycles (Binary Output, endpoint 10).
// The device measures and reports as before, and Identify still chases the LEDs. Zigbee2MQTT names the Home Assistant entity
// "LED indication" by itself (label and endpoint name), so it needs no entry in the overrides below.
const ledIndication = withIcon(binary({
    name: 'led',
    cluster: 'genBinaryOutput',
    attribute: 'presentValue',
    valueOn: ['ON', 1],
    valueOff: ['OFF', 0],
    label: 'LED',
    description: 'Switch OFF to keep the three status LEDs dark, for example at night; the device measures and reports as before, and Identify still lights the LEDs',
    endpointName: 'indication',
    access: 'ALL',
    entityCategory: 'config',
    reporting: false,
}), LED_ICON);

// Bind the level and settings clusters to the coordinator, which gives the attribute reporting of the device's Zigbee stack a
// destination on these clusters. The device's own reports do not go through the bindings: the firmware addresses them to the
// coordinator.
const bindings = {
    configure: [
        setupConfigureForBinding('genMultistateInput', 'input', ['status']),
        setupConfigureForBinding('genAnalogOutput', 'input', ['amber', 'red', 'altitude', 'temperature', 'target']),
        setupConfigureForBinding('genBinaryOutput', 'input', ['automatic', 'forced', 'indication']),
    ],
    isModernExtend: true,
};

// Zigbee2MQTT names a Home Assistant entity "<label> <endpoint name>"; give the entities their manual names
const haEntityOverrides = {
    'Threshold amber': { name: 'Amber threshold' },
    'Threshold red': { name: 'Red threshold' },
    'Self-calibration automatic': { name: 'Automatic self-calibration' },
    'Sensor altitude': { name: 'Altitude' },
    'Offset temperature': { name: 'Temperature offset' },
    'Calibration target': { name: 'Forced recalibration target' },
    'Recalibration forced': { name: 'Forced recalibration' },
};
const overrideHaDiscoveryPayload = (payload) => {
    const override = typeof payload.name === 'string' ? haEntityOverrides[payload.name] : undefined;
    if (override) {
        Object.assign(payload, override);
    }
};

// Default Export
export default {
    zigbeeModel: ["CarbonDioxideSensor"],
    model: "CarbonDioxideSensor",
    vendor: "ByteZoo.com",
    description: "Carbon Dioxide Sensor Zigbee Device",
    meta: {
        overrideHaDiscoveryPayload: overrideHaDiscoveryPayload,
    },
    extend: [
        deviceEndpoints({ endpoints: endpointMapping, multiEndpointSkip: ['co2', 'temperature', 'humidity', 'level'] }),
        ...measurements,
        level,
        thresholds,
        automaticSelfCalibration,
        altitude,
        temperatureOffset,
        recalibrationTarget,
        forcedRecalibration,
        ledIndication,
        bindings,
        identify(),  // Identify button and identify_timeout; the device chases its LEDs, any endpoint accepts the command
    ],
};