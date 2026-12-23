function initializeHelpModal() {
    const dialog = document.getElementById('modal-help');
    document.getElementById('btnHelp').onclick = () => dialog.showModal();
    dialog.querySelector('.close').onclick = () => dialog.close();
    dialog.addEventListener('click', event => {
        if (event.target === dialog) dialog.close();
    });
}
