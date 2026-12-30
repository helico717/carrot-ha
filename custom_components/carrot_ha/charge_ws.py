"""Administrator-only local charge payment writes."""
import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.helpers.dispatcher import async_dispatcher_send
from .charge_costs import PaymentConflict, refresh_runtime_costs


async def _write(hass, connection, msg, actual, exclusion=False, details=None, memo=None):
    if connection.user is None or not connection.user.is_admin:
        connection.send_error(msg['id'], 'unauthorized', 'Administrator access required')
        return
    runtime = hass.data.get('carrot_ha', {}).get(msg['entry_id'])
    if not isinstance(runtime, dict) or 'archive' not in runtime:
        connection.send_error(msg['id'], 'not_found', 'Vehicle entry not found')
        return
    try:
        async with runtime['lock']:
            pending = False
            if 'journal' in runtime:
                # Do not reproject the whole journal before the write: the receiver adds events every
                # minute, so a "catch up first" sync scanned the full archive on almost every save.
                from .vehicle_journal.source import outbox_pending, sync_payment_group
                pending = await hass.async_add_executor_job(
                    outbox_pending, runtime['archive'], runtime['entry'].data['device_id'])
            if exclusion:
                result = await hass.async_add_executor_job(
                    runtime['archive'].set_charge_excluded,
                    runtime['entry'].data['device_id'], msg['payment_id'], msg['source_event_ids'],
                    msg['expected_version'], actual)
            else:
                result = await hass.async_add_executor_job(
                    runtime['archive'].set_charge_payment,
                    runtime['entry'].data['device_id'], msg['payment_id'], msg['source_event_ids'],
                    msg['expected_version'], actual, None, details)
            if 'journal' in runtime:
                await hass.async_add_executor_job(
                    sync_payment_group, runtime['archive'], runtime['journal'], msg['payment_id'], not pending)
                if memo is not None:
                    await hass.async_add_executor_job(runtime['journal'].set_payment_memo, msg['payment_id'], memo)
            try:
                await refresh_runtime_costs(hass, runtime)
            except Exception:
                pass  # Periodic local refresh retries; the durable write succeeded.
        async_dispatcher_send(hass, 'carrot_ha' + runtime['entry'].entry_id)
        connection.send_result(msg['id'], result)
    except PaymentConflict as error:
        connection.send_error(msg['id'], 'conflict', str(error))
    except ValueError as error:
        connection.send_error(msg['id'], 'invalid_payment', str(error))
    except Exception:
        connection.send_error(msg['id'], 'save_failed', 'Payment could not be saved; retry after refreshing')


_SCHEMA = {vol.Required('entry_id'): str, vol.Required('payment_id'): str,
           vol.Required('source_event_ids'): [str], vol.Required('expected_version'): int}


@websocket_api.websocket_command({**_SCHEMA, vol.Required('type'): 'carrot_ha/charge_payment/save',
                                 vol.Required('actual_cost_krw'): int,
                                 vol.Optional('billed_charge_kwh'): vol.Any(None, vol.Coerce(float)),
                                 vol.Optional('unit_price_krw'): vol.Any(None, vol.Coerce(int)),
                                 vol.Optional('location'): vol.Any(None, dict),
                                 vol.Optional('memo'): vol.All(str, vol.Length(max=4000))})
@websocket_api.async_response
async def save(hass, connection, msg):
    details = {k: msg[k] for k in ('billed_charge_kwh', 'unit_price_krw', 'location') if k in msg}
    await _write(hass, connection, msg, msg['actual_cost_krw'], details=details or None, memo=msg.get('memo'))


@websocket_api.websocket_command({**_SCHEMA, vol.Required('type'): 'carrot_ha/charge_payment/delete'})
@websocket_api.async_response
async def delete(hass, connection, msg):
    await _write(hass, connection, msg, None)


@websocket_api.websocket_command({**_SCHEMA, vol.Required('type'): 'carrot_ha/charge_record/delete'})
@websocket_api.async_response
async def delete_record(hass, connection, msg):
    if connection.user is None or not connection.user.is_admin:
        connection.send_error(msg['id'], 'unauthorized', 'Administrator access required')
        return
    runtime=hass.data.get('carrot_ha',{}).get(msg['entry_id'])
    if not isinstance(runtime,dict) or 'archive' not in runtime:
        connection.send_error(msg['id'],'not_found','Vehicle entry not found')
        return
    try:
        async with runtime['lock']:
            result=await hass.async_add_executor_job(runtime['archive'].delete_charge,
                runtime['entry'].data['device_id'],msg['payment_id'],msg['source_event_ids'],msg['expected_version'])
            try:
                await refresh_runtime_costs(hass,runtime)
            except Exception:
                pass  # The durable deletion already succeeded.
        async_dispatcher_send(hass,'carrot_ha'+runtime['entry'].entry_id)
        connection.send_result(msg['id'],result)
    except PaymentConflict as error:
        connection.send_error(msg['id'],'conflict',str(error))
    except ValueError as error:
        connection.send_error(msg['id'],'invalid_record',str(error))


def async_register(hass):
    websocket_api.async_register_command(hass, save)
    websocket_api.async_register_command(hass, delete)
    websocket_api.async_register_command(hass, delete_record)
