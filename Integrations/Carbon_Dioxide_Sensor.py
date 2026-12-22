from enum import Enum

from zigpy.zcl.clusters.general import AnalogOutput, BinaryOutput, MultistateInput
from zha.application import EntityPlatform, EntityType
from zha.units import CONCENTRATION_PARTS_PER_MILLION, UnitOfLength, UnitOfTemperature
from zhaquirks.builder import QuirkBuilder
from zhaquirks.builder.metadata import ReportingConfig

# ZHA quirk (v2) for the Carbon Dioxide Sensor Zigbee Device

MANUFACTURER = "ByteZoo.com"
MODEL = "CarbonDioxideSensor"
LEVEL_ENDPOINT = 2
THRESHOLD_ENDPOINTS = {"amber": 3, "red": 4}
SELF_CALIBRATION_ENDPOINT = 5
ALTITUDE_ENDPOINT = 6
OFFSET_ENDPOINT = 7
RECALIBRATION_TARGET_ENDPOINT = 8
RECALIBRATION_ENDPOINT = 9
LED_INDICATION_ENDPOINT = 10
THRESHOLD_MIN = 400
THRESHOLD_MAX = 5000
ALTITUDE_MAX = 3000
OFFSET_MAX = 20
OFFSET_STEP = 0.1
RECALIBRATION_TARGET_MIN = 400
RECALIBRATION_TARGET_MAX = 2000
LEVEL_REPORTING = ReportingConfig(min_interval=0, max_interval=60, reportable_change=1)
SETTING_REPORTING = ReportingConfig(min_interval=0, max_interval=900, reportable_change=1)


class Level(Enum):
    """Level reported by the device (Multistate Input present value)."""

    Green = 0
    Amber = 1
    Red = 2
    Warmup = 3
    Fault = 4


# Translation keys of the entities defined by this quirk
ENTITY_TRANSLATION_KEYS: set[str] = set()


def is_default_entity(entity) -> bool:
    """Return whether the entity is one of the generic ZHA entities (not defined by this quirk).

    prevent_default_entity_creation() also removes the entities this quirk adds on the same endpoint and cluster
    unless it is given this filter, which keeps every entity registered through entity_key().
    """
    return getattr(entity, "translation_key", None) not in ENTITY_TRANSLATION_KEYS


def entity_key(translation_key: str) -> str:
    """Register and return the translation key of an entity defined by this quirk."""
    ENTITY_TRANSLATION_KEYS.add(translation_key)
    return translation_key


builder = QuirkBuilder(MANUFACTURER, MODEL).friendly_name(model="Carbon Dioxide Sensor", manufacturer=MANUFACTURER)

# The CO2 concentration, the temperature and the humidity come from the standard measurement clusters on endpoint 1
# through ZHA's own sensors, so they need no entry here. The entries below cover the level and the settings.

# Level: the device's Green / Amber / Red decision, plus Warmup and Fault. The device reports every level change itself,
# addressed to the coordinator, and resends the level once a minute. The reporting configuration binds the cluster and
# asks the device's Zigbee stack to report the present value as well, which the stack declares reportable.
builder = builder.prevent_default_entity_creation(
    endpoint_id=LEVEL_ENDPOINT, cluster_id=MultistateInput.cluster_id, function=is_default_entity
).enum(
    MultistateInput.AttributeDefs.present_value.name,
    Level,
    MultistateInput.cluster_id,
    endpoint_id=LEVEL_ENDPOINT,
    entity_platform=EntityPlatform.SENSOR,
    entity_type=EntityType.STANDARD,
    reporting_config=LEVEL_REPORTING,
    translation_key=entity_key("level"),
    fallback_name="Level",
)

# Thresholds in ppm: settable, kept by the device across power cycles (amber must stay below red). The device itself
# reports a value it corrected (rejected write) and the saved values after a join, addressed to the coordinator; the
# reporting configuration binds the cluster and asks the device's Zigbee stack to report the value as well (on change
# and at least every 15 minutes).
for name, endpoint_id in THRESHOLD_ENDPOINTS.items():
    builder = builder.prevent_default_entity_creation(
        endpoint_id=endpoint_id, cluster_id=AnalogOutput.cluster_id, function=is_default_entity
    ).number(
        AnalogOutput.AttributeDefs.present_value.name,
        AnalogOutput.cluster_id,
        endpoint_id=endpoint_id,
        min_value=THRESHOLD_MIN,
        max_value=THRESHOLD_MAX,
        step=1,
        unit=CONCENTRATION_PARTS_PER_MILLION,
        entity_type=EntityType.CONFIG,
        reporting_config=SETTING_REPORTING,
        translation_key=entity_key(f"{name}_threshold"),
        fallback_name=f"{name.capitalize()} threshold",
    )

# Automatic self-calibration: the sensor takes the lowest CO2 of each week as fresh air (400 ppm), so it needs fresh air
# for some time every week; switch it off where that never happens and recalibrate by hand instead. Kept in the sensor.
builder = builder.prevent_default_entity_creation(
    endpoint_id=SELF_CALIBRATION_ENDPOINT, cluster_id=BinaryOutput.cluster_id, function=is_default_entity
).switch(
    BinaryOutput.AttributeDefs.present_value.name,
    BinaryOutput.cluster_id,
    endpoint_id=SELF_CALIBRATION_ENDPOINT,
    entity_type=EntityType.CONFIG,
    reporting_config=SETTING_REPORTING,
    translation_key=entity_key("automatic_self_calibration"),
    fallback_name="Automatic self-calibration",
)

# Altitude of the device above sea level in metres, for the sensor's pressure compensation. Kept in the sensor.
builder = builder.prevent_default_entity_creation(
    endpoint_id=ALTITUDE_ENDPOINT, cluster_id=AnalogOutput.cluster_id, function=is_default_entity
).number(
    AnalogOutput.AttributeDefs.present_value.name,
    AnalogOutput.cluster_id,
    endpoint_id=ALTITUDE_ENDPOINT,
    min_value=0,
    max_value=ALTITUDE_MAX,
    step=1,
    unit=UnitOfLength.METERS,
    entity_type=EntityType.CONFIG,
    reporting_config=SETTING_REPORTING,
    translation_key=entity_key("altitude"),
    fallback_name="Altitude",
)

# Temperature offset: how much warmer the sensor reads than the room because of the device's own heat; raise it when the
# reported temperature is too high. Kept in the sensor.
builder = builder.prevent_default_entity_creation(
    endpoint_id=OFFSET_ENDPOINT, cluster_id=AnalogOutput.cluster_id, function=is_default_entity
).number(
    AnalogOutput.AttributeDefs.present_value.name,
    AnalogOutput.cluster_id,
    endpoint_id=OFFSET_ENDPOINT,
    min_value=0,
    max_value=OFFSET_MAX,
    step=OFFSET_STEP,
    unit=UnitOfTemperature.CELSIUS,
    entity_type=EntityType.CONFIG,
    reporting_config=SETTING_REPORTING,
    translation_key=entity_key("temperature_offset"),
    fallback_name="Temperature offset",
)

# Forced recalibration: the target is the CO2 concentration of the air the sensor is in (fresh outdoor air is about
# 400 ppm); switching the recalibration on after the sensor has measured that air for at least 3 minutes recalibrates it,
# and the device switches it off again when it is done.
builder = builder.prevent_default_entity_creation(
    endpoint_id=RECALIBRATION_TARGET_ENDPOINT, cluster_id=AnalogOutput.cluster_id, function=is_default_entity
).number(
    AnalogOutput.AttributeDefs.present_value.name,
    AnalogOutput.cluster_id,
    endpoint_id=RECALIBRATION_TARGET_ENDPOINT,
    min_value=RECALIBRATION_TARGET_MIN,
    max_value=RECALIBRATION_TARGET_MAX,
    step=1,
    unit=CONCENTRATION_PARTS_PER_MILLION,
    entity_type=EntityType.CONFIG,
    reporting_config=SETTING_REPORTING,
    translation_key=entity_key("forced_recalibration_target"),
    fallback_name="Forced recalibration target",
)
builder = builder.prevent_default_entity_creation(
    endpoint_id=RECALIBRATION_ENDPOINT, cluster_id=BinaryOutput.cluster_id, function=is_default_entity
).switch(
    BinaryOutput.AttributeDefs.present_value.name,
    BinaryOutput.cluster_id,
    endpoint_id=RECALIBRATION_ENDPOINT,
    entity_type=EntityType.CONFIG,
    reporting_config=SETTING_REPORTING,
    translation_key=entity_key("forced_recalibration"),
    fallback_name="Forced recalibration",
)

# LED indication: off keeps the three status LEDs dark; the device measures and reports as before, and Identify still
# lights the LEDs. Kept by the device across power cycles.
builder = builder.prevent_default_entity_creation(
    endpoint_id=LED_INDICATION_ENDPOINT, cluster_id=BinaryOutput.cluster_id, function=is_default_entity
).switch(
    BinaryOutput.AttributeDefs.present_value.name,
    BinaryOutput.cluster_id,
    endpoint_id=LED_INDICATION_ENDPOINT,
    entity_type=EntityType.CONFIG,
    reporting_config=SETTING_REPORTING,
    translation_key=entity_key("led_indication"),
    fallback_name="LED indication",
)
builder.add_to_registry()