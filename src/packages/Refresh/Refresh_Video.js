let refreshVideoHidden = false;
let refreshVideoReady = false;
let refreshVideoGiftBar = null;
let refreshVideoPlayer = null;
let refreshVideoOverlay = null;
let refreshVideoHoverTimer = null;

function initPkg_Refresh_Video() {
    if (refreshVideoReady) return;
    refreshVideoReady = true;
    try {
        refreshVideoHidden = JSON.parse(localStorage.getItem("ExSave_Refresh"))?.video?.status === true;
    } catch {}

    document.addEventListener("mousemove", event => {
        if (!refreshVideoOverlay?.isConnected ||
            !event.target.closest?.("#js-player-video-case, .room-Player-Box, .video__VfhVg")) return;
        refreshVideoOverlay.classList.add("is-hovered");
        clearTimeout(refreshVideoHoverTimer);
        if (!refreshVideoOverlay.contains(event.target)) {
            refreshVideoHoverTimer = setTimeout(() => {
                refreshVideoOverlay.classList.remove("is-hovered");
            }, 2000);
        }
    });
    Refresh_Video_refresh();
}

function Refresh_Video_getGiftBar() {
    const toolbar = document.getElementById("js-player-toolbar");
    if (!toolbar) return null;

    // 新版房间把礼物栏的背景和占位放在工具条的外层。
    const shell = toolbar.closest('[class^="interactive__"], [class*=" interactive__"]');
    const controlbar = document.getElementById("js-player-controlbar");
    const video = document.getElementById("js-player-video-case");
    return [shell, toolbar].find(element =>
        element && !element.contains(controlbar) && !element.contains(video)
    ) || null;
}

function Refresh_Video_refresh() {
    if (!refreshVideoReady) return;
    const host = document.getElementById("js-player-dialog")
        || document.querySelector(".room-Player-Box, .video__VfhVg");

    if (host && refreshVideoOverlay?.parentElement !== host) {
        if (!refreshVideoOverlay) {
            refreshVideoOverlay = document.createElement("div");
            refreshVideoOverlay.id = "refresh-video3";
            refreshVideoOverlay.innerHTML = `
                <div style="display:flex;align-items:center;gap:6px;">
                    <div style="font-size:12px;">隐藏礼物栏</div>
                    <div id="ex-refresh-switch" style="width:26px;height:14px;background:rgba(255,255,255,0.3);border-radius:7px;position:relative;transition:background 0.3s;">
                        <div id="ex-refresh-switch-circle" style="width:10px;height:10px;background:#fff;border-radius:50%;position:absolute;top:2px;left:2px;transition:left 0.3s;"></div>
                    </div>
                </div>`;
            refreshVideoOverlay.addEventListener("click", Refresh_Video_toggle);
        }
        host.prepend(refreshVideoOverlay);
        Refresh_Video_updateControls();
    }

    const giftBar = Refresh_Video_getGiftBar();
    const video = document.getElementById("js-player-video-case");
    const player = video?.closest('.layout-Player-video, [class^="stream__"], [class*=" stream__"]') || video;
    if (giftBar !== refreshVideoGiftBar || player !== refreshVideoPlayer) {
        Refresh_Video_apply(giftBar, player);
        if (refreshVideoHidden && giftBar) resizeWindow();
    }
}

function Refresh_Video_mountMenu(menu) {
    if (menu.querySelector("#refresh-video")) return;
    const item = document.createElement("li");
    item.id = "refresh-video";
    item.textContent = refreshVideoHidden ? "✓ 隐藏礼物栏" : "隐藏礼物栏";
    item.addEventListener("click", Refresh_Video_toggle);
    menu.insertBefore(item, menu.lastElementChild);
}

function Refresh_Video_toggle(event) {
    event.stopPropagation();
    const giftBar = Refresh_Video_getGiftBar();
    if (!giftBar && !refreshVideoHidden) return;
    refreshVideoHidden = !refreshVideoHidden;
    Refresh_Video_apply(giftBar, refreshVideoPlayer);
    Refresh_Video_updateControls();
    saveData_Refresh("video");
    resizeWindow();
}

function Refresh_Video_apply(giftBar, player) {
    refreshVideoGiftBar?.classList.remove("fkdouyu-hidden-gift-bar");
    refreshVideoPlayer?.classList.remove("fkdouyu-video-expanded");
    refreshVideoPlayer = player;
    refreshVideoGiftBar = giftBar;

    if (refreshVideoHidden && giftBar) {
        giftBar.classList.add("fkdouyu-hidden-gift-bar");
        player?.classList.add("fkdouyu-video-expanded");
        StyleHook_set("Ex_Style_VideoRefresh", `
            .PELact,.pushTower-wrapper-gf1HG,.PkView-9f6a2c,.MorePk,.RandomPKBar,.LiveRoomLoopVideo,.LiveRoomDianzan,.maiMaitView-68e80c,.PkView{display:none !important;}
        `);
        ExPanel_onGiftBarHide();
    } else {
        StyleHook_remove("Ex_Style_VideoRefresh");
        ExPanel_onGiftBarShow();
    }
}

function Refresh_Video_updateControls() {
    const item = document.getElementById("refresh-video");
    if (item) item.textContent = refreshVideoHidden ? "✓ 隐藏礼物栏" : "隐藏礼物栏";
    if (!refreshVideoOverlay) return;
    refreshVideoOverlay.classList.toggle("is-gift-bar-hidden", refreshVideoHidden);
    refreshVideoOverlay.title = refreshVideoHidden ? "点击显示礼物栏" : "点击隐藏礼物栏";
    refreshVideoOverlay.querySelector("#ex-refresh-switch").style.background =
        refreshVideoHidden ? "#f60" : "rgba(255,255,255,0.3)";
    refreshVideoOverlay.querySelector("#ex-refresh-switch-circle").style.left = refreshVideoHidden ? "14px" : "2px";
}

function refresh_Video_getStatus() {
    return refreshVideoHidden;
}
