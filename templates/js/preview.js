let zoomer;
let switcher;
let previewStatus;

function saveStatus() {
    if (!switcher.current || !zoomer.status) return;
    const img = switcher.image;
    const minZoom = Math.min(1, window.innerWidth / img.naturalWidth) * 100;
    const status = zoomer.status;
    previewStatus.page = switcher.current;
    previewStatus.pageStatus[switcher.current] = status.zoom < minZoom + 0.1 && !status.x && !status.y
        ? undefined : { ...status };
    persist(previewStatus);
}

let persist;
window.addEventListener('load', () => {
    const api = acquireVsCodeApi();
    persist = state => api.setState(state);
    previewStatus = api.getState();
    const settings = {};
    switcher = new Switcher();
    addHyperlinkManager(api);
    zoomer = new Zoom(settings);
    const updateCursor = addCursorManager(settings);
    addSelectionBox(settings);
    addDrageScroll(settings);
    initializeHelpModal();
    window.addEventListener('resize', () => {
        if (switcher.current && switcher.image.naturalWidth) {
            zoomer.reset();
            saveStatus();
        }
    });
    window.addEventListener('message', ({ data }) => {
        if (!data || !Array.isArray(data.pages)) return;
        if (data.id !== previewStatus?.id) {
            previewStatus = { id: data.id, page: 1, pageStatus: {} };
        } else {
            saveStatus();
        }
        Object.assign(settings, data.settings);
        updateCursor();
        zoomer.mouseZoomButton = settings.swapMouseButtons ? 2 : 0;
        document.getElementById('errtxt').textContent = data.error || '';
        document.getElementById('error-warning').hidden = !data.error;
        const spinner = document.getElementById('spinner-container');
        spinner.hidden = !data.processing;
        spinner.classList.toggle('small', data.pages.length > 0);
        document.getElementById('ctrl-container').hidden = !data.pages.length;
        document.getElementById('image-container').hidden = !data.pages.length;
        switcher.current = 0;
        switcher.pages = data.pages;
        if (data.pages.length) switcher.moveTo(data.processing ? 1 : previewStatus.page);
    });
    api.postMessage({ action: 'ready' });
});
