var liveVideoNode;
var isInput = false;

function initPkg_VideoTools() {
    const initialized = new Set();
    let toolbarMenu;
    let nativeMenu;
    let syncHost;

    function initializeOnce(initialize) {
        if (initialized.has(initialize)) return;
        initialized.add(initialize);
        runInitializers([initialize]);
    }

    function mount() {
        const video = document.querySelector("#js-player-video-case video, .layout-Player-videoEntity video");
        if (video && video !== liveVideoNode) {
            if (panorama) closePanorama();
            liveVideoNode = video;
            if (initialized.has(initPkg_VideoTools_Filter)) Filter_applyToVideo(video);
        }

        const toolbar = VideoToolbarMenu_getToolbar();
        if (toolbar && !toolbarMenu) {
            initializeOnce(initPkg_VideoTools_VideoToolbarMenu);
            toolbarMenu = VideoToolbarMenu_getRoot();
        } else if (toolbar && toolbarMenu?.parentElement !== toolbar) {
            toolbar.prepend(toolbarMenu);
        }
        if (!liveVideoNode?.isConnected) return;

        if (toolbarMenu) initializeOnce(initPkg_VideoTools_Filter);
        initializeOnce(initPkg_VideoTools_VideoRecall);
        initializeOnce(initPkg_VideoTools_VideoZoom);
        initializeOnce(initPkg_PictureInPictureControl);
        PictureInPictureControl_refreshControlbar();
        initializeOnce(initPkg_Refresh_Video);
        Refresh_Video_refresh();
        if (liveVideoNode.videoWidth && document.getElementById("js-player-dialog")) {
            initializeOnce(initPkg_VideoTools_Camera);
        }

        const menu = document.querySelector(".menu-da2a9e");
        if (menu && menu !== nativeMenu) {
            nativeMenu = menu;
            Refresh_Video_mountMenu(menu);
            runInitializers([
                initPkg_VideoTools_VideoSpeed,
                initPkg_VideoTools_Cinema,
                Filter_mountNativeMenu,
                initPkg_VideoTools_MetaData,
            ]);
        }

        const left = document.querySelector("#js-player-controlbar .left-d3671e, #js-player-controlbar .left-bfab3b");
        if (left && left !== syncHost) {
            syncHost = left;
            runInitializers([initPkg_VideoTools_VideoSync]);
        }
    }

    mount();
    setInterval(mount, 1000);
    document.addEventListener("mouseover", event => {
        if (event.target.closest?.("#js-player-toolbar, #js-player-asideMain") &&
            !event.target.closest("#ex-vtoolbar-menu")) {
            VideoToolbarMenu_hideFilterPanel();
        }
    });
    document.addEventListener("focusin", updateVideoToolsInput);
    document.addEventListener("focusout", updateVideoToolsInput);
}

function updateVideoToolsInput(event) {
    const target = event.type === "focusout" ? event.relatedTarget : event.target;
    isInput = Boolean(target?.closest?.('input, textarea, [contenteditable]:not([contenteditable="false"])'));
}
