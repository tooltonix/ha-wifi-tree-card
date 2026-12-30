"""The topology sensor."""

from homeassistant.components.sensor import SensorEntity
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.dispatcher import async_dispatcher_connect

from . import DOMAIN, UPDATED


async def async_setup_entry(hass, entry, async_add_entities):
    async_add_entities([Topology(entry)])


class Topology(SensorEntity):
    _attr_has_entity_name = True
    _attr_name = "Topology"
    _attr_icon = "mdi:router-network"
    _attr_native_unit_of_measurement = "nodes"
    _attr_should_poll = False
    _unrecorded_attributes = frozenset({"mesh_nodes", "unassigned_clients"})

    def __init__(self, entry):
        self._entry_id = entry.entry_id
        self._attr_unique_id = f"{entry.entry_id}_topology"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, entry.entry_id)}, name="FRITZ!Box Mesh (192.0.2.1)"
        )

    async def async_added_to_hass(self):
        self.async_on_remove(
            async_dispatcher_connect(self.hass, UPDATED, self.async_write_ha_state)
        )

    @property
    def _home(self):
        return self.hass.data[DOMAIN]["now"]

    @property
    def available(self):
        return self._home is not None

    @property
    def native_value(self):
        return len(self._home["mesh_nodes"])

    @property
    def extra_state_attributes(self):
        registry = er.async_get(self.hass)

        def with_entity(client):
            unique_id = f"{self._entry_id}_{client['mac']}_connected"
            entity_id = registry.async_get_entity_id("binary_sensor", DOMAIN, unique_id)
            return {**client, "ha_entity_connected_id": entity_id}

        home = self._home
        return {
            "host": home["host"],
            "mesh_nodes": [
                {**node, "clients": [with_entity(client) for client in node["clients"]]}
                for node in home["mesh_nodes"]
            ],
            "unassigned_clients": [with_entity(client) for client in home["unassigned_clients"]],
        }
