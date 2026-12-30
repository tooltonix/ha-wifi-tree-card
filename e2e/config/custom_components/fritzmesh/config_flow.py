"""Creates the entry without any question."""

from homeassistant.config_entries import ConfigFlow


class StandInFlow(ConfigFlow, domain="fritzmesh"):
    async def async_step_user(self, user_input=None):
        return self.async_create_entry(title="Invented home", data={})
