class Switcher {
    constructor() {
        this.current = 0;
        this.pages = [];
        this.image = document.getElementById('image');
        this.imageMap = document.getElementById('image-map');
        this.info = document.getElementById('pageInfo');
        this.label = this.info.textContent;
        this.prev = document.getElementById('btnPrev');
        this.next = document.getElementById('btnNext');
        this.prev.onclick = () => this.moveTo(this.current - 1);
        this.next.onclick = () => this.moveTo(this.current + 1);
        new ResizeObserver(() => resizeImageMap(this.image, this.imageMap)).observe(this.image);
    }

    moveTo(page) {
        if (!this.pages.length) return;
        if (this.current) saveStatus();
        zoomer.animation = undefined;
        this.current = Math.max(1, Math.min(page, this.pages.length));
        const entry = this.pages[this.current - 1];
        this.prev.disabled = this.current === 1;
        this.next.disabled = this.current === this.pages.length;
        this.info.textContent = this.label.replace('{0}', this.current).replace('{1}', this.pages.length);
        document.getElementById('page-ctrls').hidden = this.pages.length < 2;
        const status = previewStatus.pageStatus[this.current];
        this.image.onload = () => {
            if (status) zoomer.applyStatus(status);
            else zoomer.reset();
            setImageMap(this.imageMap, entry.map);
            resizeImageMap(this.image, this.imageMap);
            saveStatus();
        };
        this.imageMap.replaceChildren();
        this.image.src = entry.src;
    }
}
