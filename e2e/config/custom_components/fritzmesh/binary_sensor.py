"""One connectivity sensor for each device, and with it an entry in the device registry."""

from homeassistant.components.binary_sensor import BinarySensorDeviceClass, BinarySensorEntity
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.dispatcher import async_dispatcher_connect

from . import DOMAIN, UPDATED, clients_of


async def async_setup_entry(hass, entry, async_add_entities):
    async_add_entities(
        [Connected(entry, client) for client in clients_of(hass.data[DOMAIN]["home"])]
    )


class Connected(BinarySensorEntity):
    _attr_has_entity_name = True
    _attr_name = None
    _attr_device_class = BinarySensorDeviceClass.CONNECTIVITY
    _attr_should_poll = False

    def __init__(self, entry, client):
        self._mac = client["mac"]
        self._attr_unique_id = f"{entry.entry_id}_{self._mac}_connected"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, self._mac)},
            connections={(dr.CONNECTION_NETWORK_MAC, self._mac.lower())},
            name=client["name"],
        )

    async def async_added_to_hass(self):
        self.async_on_remove(
            async_dispatcher_connect(self.hass, UPDATED, self.async_write_ha_state)
        )

    @property
    def available(self):
        return self.hass.data[DOMAIN]["now"] is not None

    @property
    def is_on(self):
        return any(
            client["mac"] == self._mac and client.get("connection_state") == "CONNECTED"
            for client in clients_of(self.hass.data[DOMAIN]["now"])
        )
