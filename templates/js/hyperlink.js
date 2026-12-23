function addHyperlinkManager(api) {
    const map = document.getElementById('image-map');
    map.addEventListener('click', event => {
        event.preventDefault();
        const href = event.target.dataset.href;
        if (href) api.postMessage({ action: 'openExternalLink', href });
    });
    for (const type of ['mousedown', 'mouseup']) {
        map.addEventListener(type, event => event.stopPropagation());
    }
}

// Parse as inert XML. Only retain geometry, text and absolute web links.
function setImageMap(map, text) {
    map.replaceChildren();
    if (!text) return;
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.documentElement.localName !== 'map') return;
    for (const node of doc.querySelectorAll('map > area')) {
        const href = node.getAttribute('href');
        const coords = node.getAttribute('coords');
        const shape = node.getAttribute('shape');
        if (!/^https?:\/\//i.test(href) || !/^(rect|circle|poly)$/.test(shape) ||
            !/^\d+(?:,\s*\d+)+$/.test(coords)) continue;
        const area = document.createElement('area');
        area.href = '#';
        area.dataset.href = href;
        area.shape = shape;
        area.dataset.coords = coords;
        area.title = node.getAttribute('title') || href;
        area.alt = node.getAttribute('alt') || area.title;
        map.appendChild(area);
    }
}

function resizeImageMap(image, map) {
    if (!image.naturalWidth) return;
    const scale = image.width / image.naturalWidth;
    for (const area of map.areas) {
        area.coords = area.dataset.coords.split(',').map(n => Math.round(Number(n) * scale)).join(',');
    }
}
