"""Stand-in for the integration FRITZ! Mesh: an invented home, no FRITZ!Box, no network.

It has the entities, identifiers and attributes of version 1.3.8. The action
`fritzmesh.stand_in` changes how it behaves.
"""

import json
from copy import deepcopy
from pathlib import Path

from homeassistant.helpers.dispatcher import async_dispatcher_send

DOMAIN = "fritzmesh"
UPDATED = "fritzmesh_updated"
PLATFORMS = ["binary_sensor", "sensor"]


def in_mode(home, mode):
    """`normal`, `moved` (a repeater is offline, a device has moved) or `silent` (no answer)."""
    if mode == "silent":
        return None
    home = deepcopy(home)
    if mode == "moved":
        nodes = {node["name"]: node for node in home["mesh_nodes"]}
        attic = nodes["Attic repeater"]
        attic["parent_link_state"] = "DISCONNECTED"
        attic["uplinks"] = []
        for client in attic["clients"]:
            client["connection_state"] = "DISCONNECTED"
        display = nodes["Studio repeater"]["clients"].pop(0)
        nodes["FRITZ!Box"]["clients"].append(display)
    return home


def clients_of(home):
    return [
        *(client for node in home["mesh_nodes"] for client in node["clients"]),
        *home["unassigned_clients"],
    ]


async def async_setup_entry(hass, entry):
    path = Path(hass.config.path("home.json"))
    home = json.loads(await hass.async_add_executor_job(path.read_text))
    hass.data[DOMAIN] = {"home": home, "now": home}

    async def stand_in(call):
        hass.data[DOMAIN]["now"] = in_mode(home, call.data["mode"])
        async_dispatcher_send(hass, UPDATED)

    hass.services.async_register(DOMAIN, "stand_in", stand_in)
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True
