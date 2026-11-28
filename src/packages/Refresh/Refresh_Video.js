let refreshVideoHidden = false;
let refreshVideoReady = false;
let refreshVideoGiftBar = null;
let refreshVideoRestoreVisibility = null;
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
        refreshVideoOverlay.style.opacity = "1";
        refreshVideoOverlay.style.transform = "scale(1)";
        refreshVideoOverlay.style.pointerEvents = "auto";
        clearTimeout(refreshVideoHoverTimer);
        if (!refreshVideoOverlay.contains(event.target)) {
            refreshVideoHoverTimer = setTimeout(() => {
                refreshVideoOverlay.style.opacity = "0";
                refreshVideoOverlay.style.transform = "scale(.9)";
                refreshVideoOverlay.style.pointerEvents = "none";
            }, 2000);
        }
    });
    Refresh_Video_refresh();
}

function Refresh_Video_getGiftBar() {
    const toolbar = document.getElementById("js-player-toolbar");
    return toolbar?.querySelector(".PlayerToolbar-ContentRow, .ToolbarGiftArea-container") || toolbar;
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
    const player = getValidDom([".layout-Player-video", ".stream__T55I3", "#js-player-video-case"]);
    if (giftBar !== refreshVideoGiftBar || player !== refreshVideoPlayer) {
        Refresh_Video_apply(giftBar, player);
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
    if (!Refresh_Video_getGiftBar()) return;
    refreshVideoHidden = !refreshVideoHidden;
    Refresh_Video_apply(Refresh_Video_getGiftBar(), refreshVideoPlayer);
    Refresh_Video_updateControls();
    saveData_Refresh("video");
    resizeWindow();
}

function Refresh_Video_apply(giftBar, player) {
    refreshVideoRestoreVisibility?.();
    refreshVideoRestoreVisibility = null;
    refreshVideoPlayer?.classList.remove("fkdouyu-gift-bar-hidden");
    refreshVideoPlayer = player;
    refreshVideoGiftBar = giftBar;

    if (refreshVideoHidden && giftBar) {
        const visibility = giftBar.style.getPropertyValue("visibility");
        const priority = giftBar.style.getPropertyPriority("visibility");
        refreshVideoRestoreVisibility = () => giftBar.style.setProperty("visibility", visibility, priority);
        giftBar.style.setProperty("visibility", "hidden");
        player?.classList.add("fkdouyu-gift-bar-hidden");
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
    refreshVideoOverlay.title = refreshVideoHidden ? "点击显示礼物栏" : "点击隐藏礼物栏";
    refreshVideoOverlay.querySelector("#ex-refresh-switch").style.background =
        refreshVideoHidden ? "#f60" : "rgba(255,255,255,0.3)";
    refreshVideoOverlay.querySelector("#ex-refresh-switch-circle").style.left = refreshVideoHidden ? "14px" : "2px";
}

function refresh_Video_getStatus() {
    return refreshVideoHidden;
}
