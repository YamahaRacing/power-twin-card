// Home Assistant style actions for menu buttons: same keys as tap_action in core cards.
export function fireEvent(node, type, detail, opts = {}) {
  node.dispatchEvent(new CustomEvent(type, { bubbles: opts.bubbles ?? true, composed: opts.composed ?? true, cancelable: false, detail }));
}

export function handleAction(node, hass, cfg) {
  const a = cfg || {}, action = a.action || 'none';
  switch (action) {
    case 'more-info': {
      const id = a.entity || a.entity_id || a.target?.entity_id;
      if (id) fireEvent(node, 'hass-more-info', { entityId: Array.isArray(id) ? id[0] : id });
      break;
    }
    case 'toggle': {
      const id = a.entity || a.target?.entity_id;
      if (id && hass) hass.callService('homeassistant', 'toggle', { entity_id: id });
      break;
    }
    case 'navigate':
      if (a.navigation_path) { history.pushState(null, '', a.navigation_path); fireEvent(window, 'location-changed', { replace: false }); }
      break;
    case 'url':
      if (a.url_path) window.open(a.url_path, a.new_tab === false ? '_self' : '_blank', 'noopener');
      break;
    case 'perform-action': case 'call-service': {
      const svc = a.perform_action || a.service; if (!svc || !hass) break;
      const [domain, service] = svc.split('.', 2);
      hass.callService(domain, service, a.data || a.service_data || {}, a.target);
      break;
    }
    case 'fire-dom-event':
      fireEvent(node, 'll-custom', a);
      break;
    default: break;
  }
}
