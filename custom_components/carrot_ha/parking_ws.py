"""Road address of the vehicle's parking spot for the dashboard.

Reuses the vehicle journal's Kakao reverse geocoding (same REST key, same 24 h cache).
The coordinate is read here from the vehicle's own parking position, never taken from the
browser, so the endpoint cannot be used to geocode arbitrary places with the stored key.
Only the address text is shown and the map pin stays on the GPS fix, so the journal's 300 m
check on the geocoded coordinate does not apply: a large lot's own point can be farther away.
"""
import math

import voluptuous as vol
from homeassistant.components import websocket_api


def parking_point(data):
    lat, lon = data.get('parking_latitude'), data.get('parking_longitude')
    if not all(isinstance(v, (int, float)) and math.isfinite(v) for v in (lat, lon)):
        return None
    if abs(lat) > 90 or abs(lon) > 180:
        return None
    return float(lat), float(lon)


async def resolve(data, manager, provider_error):
    """Address result for the parking position in ``data`` (the vehicle's dashboard values)."""
    point = parking_point(data)
    if point is None:
        return {'address': None, 'reason': 'no_location'}
    lat, lon = point
    result = {'address': None, 'latitude': round(lat, 5), 'longitude': round(lon, 5)}
    if manager is None or not getattr(manager, 'kakao_rest_key', None):
        return {**result, 'reason': 'not_configured'}
    try:
        found = await manager.stations.reverse_address(lat, lon)
    except provider_error:
        return {**result, 'reason': 'provider_error'}
    except ValueError:
        return {**result, 'reason': 'provider_error' if manager.kakao_rest_key else 'not_configured'}
    if not found:
        return {**result, 'reason': 'no_result'}
    return {**result, 'address': found[0], 'reason': None, 'provider': 'kakao'}


@websocket_api.websocket_command({vol.Required('type'): 'carrot_ha/vehicle/parking_address',
                                  vol.Required('entry_id'): str})
@websocket_api.async_response
async def parking_address(hass, connection, msg):
    runtime = hass.data.get('carrot_ha', {}).get(msg['entry_id'])
    if not isinstance(runtime, dict) or 'entry' not in runtime:
        connection.send_error(msg['id'], 'not_found', 'Vehicle entry not found')
        return
    from .vehicle import values
    from .vehicle_journal.stations import ProviderError
    result = await resolve(values(runtime), hass.data.get('carrot_ha_journal_manager'), ProviderError)
    connection.send_result(msg['id'], result)


def async_register(hass):
    websocket_api.async_register_command(hass, parking_address)
