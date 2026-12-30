/** Stand-ins for the elements of Home Assistant that the card uses. */

// Simple shapes instead of the Material Design Icons.
const SHAPES: Record<string, string> = {
  'mdi:router-wireless': 'M3 14h18v7H3zM6 6h2v7H6zM16 6h2v7h-2z',
  'mdi:access-point-network':
    'M12 6a2 2 0 0 1 1 3.7V16h3v2h5v2h-5v2H8v-2H3v-2h5v-2h3V9.7A2 2 0 0 1 12 6zM7 3l1.4 1.4a5 5 0 0 0 0 7.2L7 13A7 7 0 0 1 7 3zM17 3a7 7 0 0 1 0 10l-1.4-1.4a5 5 0 0 0 0-7.2z',
  'mdi:switch': 'M4 4h16v8H4zM7 7v2h2V7zm4 0v2h2V7zm4 0v2h2V7zM11 12h2v5h7v2H4v-2h7z',
  'mdi:ethernet': 'M4 5h16v14h-3v-4h-2v4h-2v-4h-2v4H9v-4H7v4H4z',
  'mdi:wifi':
    'M12 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 11a9 9 0 0 1 6 2.3l-2 2.2a6 6 0 0 0-8 0l-2-2.2A9 9 0 0 1 12 11zM12 5a15 15 0 0 1 10 3.9l-2 2.2a12 12 0 0 0-16 0L2 8.9A15 15 0 0 1 12 5z',
  'mdi:wifi-off':
    'M12 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 5a15 15 0 0 1 10 3.9l-2 2.2a12 12 0 0 0-16 0L2 8.9A15 15 0 0 1 12 5zM3 3l18 18-1.5 1.5L1.5 4.5z',
  'mdi:bag-suitcase': 'M8 4h8v3h4v13H4V7h4zM10 6v1h4V6z',
  'mdi:lan-disconnect': 'M4 5h16v8H4zM3 17l2-2 3 3-2 2zM16 15l2 2-3 3-2-2z',
  'mdi:help-network-outline':
    'M12 3a5 5 0 0 1 2 9.6V15h-3v-4.5h1a2.5 2.5 0 1 0-2.5-2.5H7A5 5 0 0 1 12 3zM11 17h3v3h-3z',
  'mdi:chevron-down': 'M5 8l7 8 7-8z',
  'mdi:chevron-right': 'M8 5l8 7-8 7z',
  'mdi:chevron-up': 'M5 16l7-8 7 8z',
  'mdi:alert': 'M12 3l10 18H2z',
  'mdi:alert-outline': 'M12 2L1 21h22zm0 4l7.5 13h-15zm-1 4h2v4h-2zm0 5h2v2h-2z',
  'mdi:tune-variant': 'M3 6h9v2H3zM16 6h5v2h-5zM13 4h2v6h-2zM3 16h5v2H3zM12 16h9v2h-9zM9 14h2v6H9z',
  'mdi:filter-outline':
    'M3 3h18v2.4L15 12.6V21l-6-3v-5.4L3 5.4zM5.8 5l5.2 6.6v5.2l2 1v-6.2L18.2 5z',
  'mdi:checkbox-blank-outline': 'M3 3v18h18V3zm2 2h14v14H5z',
  'mdi:checkbox-marked': 'M3 3v18h18V3zm7 14l-5-5 1.4-1.4 3.6 3.6 7.6-7.6L19 8z',
  'mdi:close': 'M5 7l2-2 5 5 5-5 2 2-5 5 5 5-2 2-5-5-5 5-2-2 5-5z',
  'mdi:cog': 'M10 3h4v3l3-1 2 3-2 2v4l2 2-2 3-3-1v3h-4v-3l-3 1-2-3 2-2v-4L5 8l2-3 3 1z',
  'mdi:open-in-new': 'M4 4h7v2H6v12h12v-5h2v7H4zM13 4h7v7h-2V7.4l-7.3 7.3-1.4-1.4L16.6 6H13z',
  'mdi:information-outline': 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm-1 4h2v2h-2zm0 4h2v6h-2z',
};

class StubIcon extends HTMLElement {
  set icon(value: string) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', '100%');
    // As in Home Assistant: larger text around an icon does not move it.
    svg.style.display = 'block';
    const shape = document.createElementNS(svg.namespaceURI, 'path');
    shape.setAttribute('d', SHAPES[value] ?? '');
    shape.setAttribute('fill', 'currentColor');
    svg.append(shape);
    this.replaceChildren(svg);
  }

  connectedCallback(): void {
    this.style.display = 'inline-block';
    this.style.width = this.style.height = 'var(--mdc-icon-size, 24px)';
    const name = this.getAttribute('icon');
    if (name) this.icon = name;
  }
}

class StubCard extends HTMLElement {
  connectedCallback(): void {
    this.style.background = 'var(--card-background-color)';
    this.style.borderRadius = '12px';
    this.style.border = '1px solid var(--divider-color)';
  }
}

customElements.define('ha-icon', StubIcon);
customElements.define('ha-card', StubCard);
