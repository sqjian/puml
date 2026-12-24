function addCursorManager(settings) {
    const imgContainer = document.getElementById('image-container');
    let buttons = 0;
    let altKey = false;

    function updateCursor() {
        const zoomCursor = altKey ? 'zoom-out' : 'zoom-in';
        const zoomButton = settings.swapMouseButtons ? 2 : 1;
        const panButton = settings.swapMouseButtons ? 1 : 2;
        if (buttons & zoomButton) {
            imgContainer.style.cursor = zoomCursor;
        } else if (buttons & panButton) {
            imgContainer.style.cursor = 'grabbing';
        } else {
            imgContainer.style.cursor = settings.swapMouseButtons ? 'grab' : zoomCursor;
        }
    }

    function onInput(event) {
        // Keyboard events don't carry the mouse buttons held during a drag.
        buttons = event.buttons ?? buttons;
        altKey = event.altKey;
        updateCursor();
    }

    imgContainer.addEventListener('mousedown', onInput);
    imgContainer.addEventListener('mousemove', onInput);
    imgContainer.addEventListener('mouseup', onInput);
    window.addEventListener('keydown', onInput);
    window.addEventListener('keyup', onInput);
    window.addEventListener('blur', () => {
        buttons = 0;
        altKey = false;
        updateCursor();
    });

    updateCursor();
    return updateCursor;
}
