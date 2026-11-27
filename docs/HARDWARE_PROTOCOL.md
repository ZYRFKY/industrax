# INDUSTRAX hardware protocol

This document is the interface between an ESP32 device and the server-side MQTT bridge.

## Topic format

```text
industrax/{organization_id}/{device_id}/{kind}
```

`kind` is one of:

- `telemetry` — device publishes sensor samples.
- `heartbeat` — device publishes reachability and firmware health.
- `commands` — bridge publishes approved, non-safety commands.
- `ack` — device publishes command acknowledgment/execution result.
- `status` — reserved for future status messages.

The bridge subscribes with QoS 1 to telemetry, heartbeat, and ack. Device identifiers must not contain `/`.

## Telemetry

Publish a JSON object at least every configured sample interval:

```json
{
  "sensor_type": "MQ-2",
  "raw_adc": 1432,
  "voltage": 1.153,
  "gas_type": "combustible_gas",
  "temperature": 24.6,
  "humidity": 47.2,
  "timestamp": "2026-11-27T12:00:00.000Z",
  "message_id": "esp32-001-00001234"
}
```

Required fields are `sensor_type`, `raw_adc`, and `timestamp`. `raw_adc` must be an integer from `0` through `4095`. The bridge supplies `organization_id`, `device_id`, and `mode: "live"` from the topic. Client-provided status and ppm fields are not trusted.

The ingestion function:

1. verifies the bridge shared secret;
2. verifies the device is registered and active in the topic organization;
3. rejects stale/future timestamps and duplicate message IDs;
4. stores raw ADC, voltage, environmental context, and a nullable indicative ppm estimate;
5. evaluates installation-specific raw ADC thresholds;
6. creates alerts/incidents without changing local device safety behavior.

`raw_adc: 0` is treated as a sensor-fault signal. It is not a gas reading.

## Heartbeat

```json
{
  "timestamp": "2026-11-27T12:00:00.000Z",
  "rssi": -61,
  "uptime_seconds": 86400,
  "firmware_version": "1.0.0"
}
```

Heartbeats update device reachability and create a recovery event when a previously offline device returns. The scheduled health check creates offline/stale alerts when heartbeats or telemetry exceed organization settings.

## Commands and acknowledgments

The cloud can request only:

- `SET_AUX_FAN_STATE` with `ON` or `OFF`;
- `SET_STATUS_LED_STATE` with `ON` or `OFF`;
- `REQUEST_SELF_TEST` with `RUN`;
- `SET_SAMPLE_INTERVAL` with `5`, `10`, `30`, or `60`;
- `REBOOT_DEVICE` with `CONFIRM`.

These are not emergency controls and must never disable local alarms, interlocks, or safety ventilation. The bridge publishes a command such as:

```json
{
  "command_id": "uuid",
  "device_id": "ESP32-001",
  "command": "SET_STATUS_LED_STATE",
  "value": "ON",
  "timestamp": "2026-11-27T12:00:00.000Z",
  "non_safety": true
}
```

The device should acknowledge receipt quickly:

```json
{
  "command_id": "uuid",
  "device_id": "ESP32-001",
  "status": "acknowledged",
  "timestamp": "2026-11-27T12:00:01.000Z"
}
```

After applying the change, publish `status: "executed"` with an optional `detail`. If it cannot apply the command, publish `status: "failed"` and explain why. The cloud marks unacknowledged commands as timed out; it does not infer that a command executed.

## Calibration and MQ-2 limitations

Do not convert ADC values to ppm using a generic internet formula. Store calibration metadata only after a documented clean-air/reference procedure with controlled gas and a reference instrument. Even then, the UI labels the linear estimate as indicative. MQ-2 cross-sensitivity, heater variation, temperature, humidity, and sensor aging require site-specific review.

The ESP32 must continue sampling, alarming, and enforcing interlocks locally when the network is unavailable.
