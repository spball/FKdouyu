let icon_pipcontrol_set = `<img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAB2klEQVR4AcyUgXHCMAxF7S7SsglsApMAk0AngU1gE/qeiRxMgFC43jXnH8mK9b9sJflIf3z9P4HT6fQFpoGxA3h6BxBKvIHwAHYB4gewZH5zPCUAwZxsibW46ZhS2qfz9YURmOEYFYB8SpqVY5Kkk5zzJPWXYt/9tPVGBVge5Nuc8yznfETUI1JY8gWxPTGPcIdtjuuhAIvnCMT21/gxJNev5Ew8QuPmMD2PhwIs+QSOFVVabUJUEmNHYqVyJpJjynAnsSaNCUT1JbO7KSQkklj4yP4I/YoxAYnqYh2qNjbD10YBpT/EYo57HmMCkRC2ZF2ITPAdC47ONSIRqDu5K0CCzRKSDl5DSOyBu/C5qG+bk8BNgY48EsqbEgnXlrX2wlczGtsUMxAgwaovybdB6jOwBBugldgmr7o1fif1eIw1AiRZxV1yEnwmmUVoBeHkUQ3IE1cjwNwvFJM8lqZygpJjkqQ+E/qutdlN5am7qkBXvWGbZ7K+H5bVBrlkaxqsFfp1bUm4ulUB4m4T0w9Er8kfkvWZvVcFqEoBt+lb4T/e5l1W/mtyZaqAE7AARQTrR6OoR/ESORztv8hdAH8D/u99K2zey+QDAQMCERvtTpy+hesjeovsVvIPAAAA//+5v3LIAAAABklEQVQDAFMMzjFiZ8i8AAAAAElFTkSuQmCC"/>`;
let icon_pipcontrol_send = `<img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAs0lEQVR4AeyU3Q2AIAyE1UkcRTfTyXQTR8GW5MgFCCQFXwxELD/HfaRpWKaP248AzrnL9WsPMs8p2rDYIa7wYIBfmxubN6FfAqC9LsMBqKaxmCJULVxqc+g4FgEstI6LAFQszGtz6DgWASy0jgegmrkkRVKKq3TzyxoTE4AI9KltfVlv8fFfDqAbN0rSGHc10Z4DHGIaBCpq6TFgF/OzxTA+ywA1D7mLhdZ5AMjNu5vrpV4AAAD//9kfWOoAAAAGSURBVAMAe2CtMQj8RU0AAAAASUVORK5CYII="/>`;
let pip_ws_instance = null;
let pipConfig = {
    fontSize: 18,
    speed: 2.5,
    area: "full",
    trackHeight: 28,
    mergeMode: "combo",
    lowPowerMode: false,
    /** 为 true 时丢弃无 `dms` 字段的 chatmsg（通常为机器人弹幕） */
    filterRobotDanmaku: true,
    opacity: 1,
    danmakuVisible: true,
};
let pipControlbarHook = null;
let pipObservedControlbar = null;
let pipDocObserver = null;
let pipControlbarSyncRaf = null;
let pipDocSyncRaf = null;
let pipNativeTriggerBtn = null;
let pipMenuHideTimer = null;
let pipMenuAnchorBtn = null;
let pipKeepAliveVideo = null;
let pipKeepAliveHandle = null;
let pipKeepAliveCanvas = null;
let pipVisRecoverHandler = null;
let pipFrameStallTimer = null;
let pipFullscreenListenerBound = false;
let pipLaunchPending = false;
let pipCleanupTimer = null;
let pipStopVideoSync = null;
let pipRestoreSource = null;
let pipRestorePower = null;
let pipStopStallFrames = null;

const PIP_NATIVE_TRIGGER = ".icon-7e38e8";
const PIP_NATIVE_TOOLTIP = ".mantine-Tooltip-tooltip, [class^='tooltip-'], [class*=' tooltip-']";

const PIP_MENU_SVG_NATIVE = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="5" width="18" height="12" rx="2" stroke="currentColor" stroke-width="1.5"/><rect x="13" y="13" width="7" height="5" rx="1" stroke="currentColor" stroke-width="1.5"/></svg>`;
const PIP_MENU_SVG_ENHANCED = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="5" width="18" height="12" rx="2" stroke="currentColor" stroke-width="1.5"/><path d="M7 10h5.5M7 13h3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`;
const PIP_BTN_SVG_RELOAD = `<svg width="24" height="24" viewBox="0 0 1024 1024" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><path fill="#fff" d="M513.34 831.74C337.03 831.74 193.6 688.31 193.6 512c0-71.09 23.31-138.85 65.53-194.03v51.61c0 17.67 14.33 32 32 32s32-14.33 32-32V239.45c0-5.87-1.59-11.36-4.34-16.09-0.06-0.1-0.11-0.2-0.17-0.3-0.16-0.28-0.34-0.55-0.51-0.82-0.13-0.2-0.26-0.41-0.39-0.61-0.08-0.13-0.17-0.25-0.26-0.37a35.5 35.5 0 0 0-1.58-2.13c-6.81-8.35-16.96-12.35-26.95-11.69h-130c-17.67 0-32 14.33-32 32s14.33 32 32 32h55.35C159.8 339 129.6 423.35 129.6 512c0 51.79 10.15 102.05 30.17 149.38 19.33 45.7 46.99 86.74 82.23 121.97 35.23 35.23 76.27 62.9 121.97 82.23 47.33 20.02 97.59 30.17 149.38 30.17 17.67 0 32-14.33 32-32s-14.34-32.01-32.01-32.01zM855.38 762.3h-51.23c19.81-23 36.93-48.3 50.75-75.22 27.6-53.74 42.18-114.28 42.18-175.08 0-51.79-10.15-102.05-30.17-149.38-19.33-45.7-46.99-86.73-82.23-121.97-35.23-35.23-76.27-62.9-121.97-82.23-47.33-20.02-97.59-30.17-149.38-30.17-17.67 0-32 14.33-32 32s14.33 32 32 32c176.31 0 319.74 143.44 319.74 319.74 0 78.31-27.68 151.61-77.6 209.05l0.24-56.04c0.08-17.67-14.19-32.06-31.86-32.14h-0.14c-17.61 0-31.92 14.24-32 31.86l-0.55 129.43a31.988 31.988 0 0 0 9.32 22.71 31.68 31.68 0 0 0 5.33 4.3c0.02 0.01 0.04 0.02 0.06 0.04 0.48 0.31 0.97 0.61 1.47 0.89l0.15 0.09c0.5 0.28 1 0.54 1.51 0.8 0.03 0.01 0.05 0.03 0.08 0.04 1.64 0.8 3.34 1.46 5.1 1.98 0.01 0 0.02 0.01 0.03 0.01 0.55 0.16 1.1 0.3 1.66 0.43 0.07 0.02 0.15 0.03 0.22 0.05 0.5 0.11 1 0.21 1.5 0.3 0.1 0.02 0.2 0.04 0.3 0.05 0.48 0.08 0.96 0.15 1.44 0.21 0.11 0.01 0.23 0.03 0.34 0.04 0.48 0.05 0.95 0.09 1.43 0.12l0.34 0.03c0.53 0.03 1.07 0.04 1.61 0.05h132.31c17.67 0 32-14.33 32-32s-14.31-31.99-31.98-31.99z"/></svg>`;

function PictureInPictureControl_getDanmakuOpacity() {
    const v = pipConfig.opacity;
    if (v == null || Number.isNaN(v)) {
        return 1;
    }
    return Math.min(1, Math.max(0.3, v));
}

function PictureInPictureControl_applyDanmakuStyle(pipWindow) {
    const win = pipWindow || window.__pip_window__;
    if (!win || win.closed) {
        return;
    }
    const layer = win.document.getElementById("danmaku");
    const combo = win.document.getElementById("combo-container");
    const opacity = PictureInPictureControl_getDanmakuOpacity();
    const visible = pipConfig.danmakuVisible !== false;
    if (layer) {
        layer.style.opacity = String(opacity);
        layer.style.visibility = visible ? "visible" : "hidden";
        if (!visible) {
            while (layer.firstChild) {
                layer.removeChild(layer.firstChild);
            }
        }
    }
    if (combo) {
        combo.style.opacity = String(opacity);
        combo.style.display = visible ? "" : "none";
        if (!visible) {
            combo.textContent = "";
        }
    }
}

function PictureInPictureControl_updateDanmakuToggleBtn(pipWindow) {
    const win = pipWindow || window.__pip_window__;
    const btn = win?.document.getElementById("pip-danmaku-toggle");
    if (!btn) {
        return;
    }
    const visible = pipConfig.danmakuVisible !== false;
    btn.textContent = "弹";
    btn.title = visible ? "隐藏弹幕" : "显示弹幕";
    btn.classList.toggle("is-off", !visible);
}

function PictureInPictureControl_initPipUiText(pipWindow) {
    const doc = pipWindow.document;
    const inputField = doc.getElementById("pip-input-field");
    const submitBtn = doc.getElementById("pip-submit-btn");
    if (inputField) {
        inputField.setAttribute("placeholder", "发条弹幕吧...");
    }
    if (submitBtn) {
        submitBtn.textContent = "发送";
    }
    const reloadBtn = doc.getElementById("pip-reload");
    if (reloadBtn) {
        reloadBtn.title = "刷新画面（恢复卡屏）";
    }
    const backBtn = doc.getElementById("pip-back-opener");
    if (backBtn) {
        backBtn.textContent = "回到网页";
        backBtn.title = "退出画中画并返回直播页";
    }
    PictureInPictureControl_updateDanmakuToggleBtn(pipWindow);
}

function PictureInPictureControl_cleanupEnhancedPip(pipWindow, pipVideo) {
    if (!pipWindow || window.__pip_window__ !== pipWindow) return;

    window.__pip_is_active__ = false;
    window.__pip_window__ = null;
    clearInterval(pipCleanupTimer);
    pipCleanupTimer = null;
    pipStopVideoSync?.();
    pipStopVideoSync = null;
    PictureInPictureControl_stopTabAntiFreeze();
    PictureInPictureControl_toggleSourcePagePower(false);
    pipRestoreSource?.();
    pipRestoreSource = null;
    PictureInPictureControl_closePipWebSocket();
    PictureInPictureControl_clearWsDedup();
    window.__pip_track_state__ = [];
    clearInterval(comboCleanerTimer);
    comboCleanerTimer = null;
    comboMap.clear();

    if (pipVideo) {
        pipVideo.srcObject?.getTracks().forEach(track => track.stop());
        pipVideo.srcObject = null;
    }
    if (!pipWindow.closed) pipWindow.close();
}

function PictureInPictureControl_returnToOpener(pipWindow, exitPip = true) {
    const win = pipWindow || window.__pip_window__;
    const sourceVideo = PictureInPictureControl_getSourceVideo() || win?.__pip_source_video__;

    if (exitPip && window.__pip_is_active__) {
        const pipVideo = win?.document?.getElementById("pip-video");
        PictureInPictureControl_cleanupEnhancedPip(win, pipVideo);
    }

    try {
        window.focus();
    } catch (e) { }

    if (sourceVideo) {
        try {
            sourceVideo.scrollIntoView({ block: "nearest", behavior: "smooth" });
        } catch (e) { }
        if (!exitPip && window.__pip_is_active__) {
            PictureInPictureControl_wakeSourceVideo(sourceVideo).catch(() => { });
        } else if (exitPip) {
            sourceVideo.play().catch(() => { });
        }
    }
}

function PictureInPictureControl_stopSourceVideoKeepAlive() {
    const video = pipKeepAliveVideo;
    if (pipKeepAliveHandle != null && video && typeof video.cancelVideoFrameCallback === "function") {
        try {
            video.cancelVideoFrameCallback(pipKeepAliveHandle);
        } catch (e) { }
    } else if (pipKeepAliveHandle != null) {
        clearTimeout(pipKeepAliveHandle);
    }
    pipKeepAliveHandle = null;
    pipKeepAliveVideo = null;
}

/** 画中画期间保持源视频解码，减轻后台标签页停帧导致 captureStream 卡死 */
function PictureInPictureControl_startSourceVideoKeepAlive(video) {
    PictureInPictureControl_stopSourceVideoKeepAlive();
    if (!video || !window.__pip_is_active__) {
        return;
    }
    pipKeepAliveVideo = video;
    if (!pipKeepAliveCanvas) {
        pipKeepAliveCanvas = document.createElement("canvas");
        pipKeepAliveCanvas.width = 2;
        pipKeepAliveCanvas.height = 2;
    }
    const ctx = pipKeepAliveCanvas.getContext("2d", { willReadFrequently: true });

    const tick = () => {
        if (!window.__pip_is_active__ || pipKeepAliveVideo !== video) {
            return;
        }
        try {
            if (video.readyState >= 2) {
                ctx.drawImage(video, 0, 0, 2, 2);
            }
        } catch (e) { }

        if (typeof video.requestVideoFrameCallback === "function") {
            pipKeepAliveHandle = video.requestVideoFrameCallback(tick);
        } else {
            pipKeepAliveHandle = setTimeout(tick, 200);
        }
    };
    tick();
}

/** 唤醒源页视频解码（后台标签需短暂聚焦主页面才能恢复出帧） */
async function PictureInPictureControl_wakeSourceVideo(video) {
    if (!video) {
        return false;
    }

    const wasPaused = video.paused;
    await video.play().catch(() => { });

    const hadLowOpacity = video.style.getPropertyValue("opacity") === "0.01";
    if (hadLowOpacity) {
        video.style.removeProperty("opacity");
    }

    try {
        window.focus();
    } catch (e) { }

    await new Promise((resolve) => {
        let done = false;
        const finish = () => {
            if (done) {
                return;
            }
            done = true;
            resolve();
        };
        if (typeof video.requestVideoFrameCallback === "function") {
            video.requestVideoFrameCallback(() => {
                video.requestVideoFrameCallback(finish);
            });
        }
        setTimeout(finish, 150);
    });

    try {
        if (video.readyState >= 2 && pipKeepAliveCanvas) {
            const ctx = pipKeepAliveCanvas.getContext("2d", { willReadFrequently: true });
            ctx.drawImage(video, 0, 0, 2, 2);
        }
    } catch (e) { }

    if (hadLowOpacity) {
        video.style.setProperty("opacity", "0.01", "important");
    }
    if (wasPaused) {
        video.pause();
    }
    return true;
}

async function PictureInPictureControl_reloadPipVideo(pipWindow, pipVideo) {
    const sourceVideo = PictureInPictureControl_getSourceVideo() || pipWindow?.__pip_source_video__;
    if (!sourceVideo || !pipVideo || window.__pip_window__ !== pipWindow) return false;

    await PictureInPictureControl_wakeSourceVideo(sourceVideo);
    if (window.__pip_window__ !== pipWindow || pipWindow.closed) return false;

    const oldStream = pipVideo.srcObject;
    try {
        pipVideo.srcObject = sourceVideo.captureStream();
    } catch (error) {
        console.warn("[FKdouyu] 无法刷新画中画媒体流", error);
        return false;
    }
    oldStream?.getTracks().forEach(track => track.stop());

    if (pipWindow.__pip_source_video__ !== sourceVideo) {
        pipWindow.__pip_source_video__ = sourceVideo;
        if (pipRestorePower) {
            PictureInPictureControl_toggleSourcePagePower(false);
            PictureInPictureControl_toggleSourcePagePower(true);
        }
        PictureInPictureControl_dimSourceVideo(sourceVideo);
        PictureInPictureControl_bindVideoSync(sourceVideo, pipVideo);
        PictureInPictureControl_startTabAntiFreeze(sourceVideo, pipWindow, pipVideo);
    }

    if (sourceVideo.paused) {
        pipVideo.pause();
    } else {
        await pipVideo.play().catch(() => { });
    }

    try {
        if (pipWindow && !pipWindow.closed) {
            pipWindow.focus();
        }
    } catch (e) { }

    return true;
}

function PictureInPictureControl_isTabAntiFreezeEnabled() {
    return typeof isTabSwitchEnabled === "function" && isTabSwitchEnabled();
}

function PictureInPictureControl_startTabAntiFreeze(video, pipWindow, pipVideo) {
    if (!PictureInPictureControl_isTabAntiFreezeEnabled()) {
        return;
    }
    PictureInPictureControl_startSourceVideoKeepAlive(video);
    PictureInPictureControl_bindVisibilityRecover(video, pipWindow, pipVideo);
    PictureInPictureControl_startFrameStallWatch(video, pipWindow, pipVideo);
}

function PictureInPictureControl_stopTabAntiFreeze() {
    PictureInPictureControl_stopSourceVideoKeepAlive();
    pipStopStallFrames?.();
    pipStopStallFrames = null;
    if (pipVisRecoverHandler) {
        document.removeEventListener("visibilitychange", pipVisRecoverHandler);
        pipVisRecoverHandler = null;
    }
    if (pipFrameStallTimer) {
        clearTimeout(pipFrameStallTimer);
        pipFrameStallTimer = null;
    }
}

function PictureInPictureControl_bindVisibilityRecover(video, pipWindow, pipVideo) {
    if (pipVisRecoverHandler) {
        document.removeEventListener("visibilitychange", pipVisRecoverHandler);
        pipVisRecoverHandler = null;
    }
    pipVisRecoverHandler = () => {
        if (!window.__pip_is_active__ || document.visibilityState !== "visible") {
            return;
        }
        PictureInPictureControl_reloadPipVideo(pipWindow, pipVideo);
    };
    document.addEventListener("visibilitychange", pipVisRecoverHandler);
}

function PictureInPictureControl_startFrameStallWatch(video, pipWindow, pipVideo) {
    if (pipFrameStallTimer) {
        clearTimeout(pipFrameStallTimer);
        pipFrameStallTimer = null;
    }
    if (typeof video.requestVideoFrameCallback !== "function") {
        return;
    }

    let lastFrameMs = performance.now();
    let recovering = false;
    pipStopStallFrames?.();

    const onFrame = () => {
        lastFrameMs = performance.now();
        frameHandle = video.requestVideoFrameCallback(onFrame);
    };
    let frameHandle = video.requestVideoFrameCallback(onFrame);
    pipStopStallFrames = () => video.cancelVideoFrameCallback?.(frameHandle);

    const checkStall = () => {
        if (!window.__pip_is_active__) {
            return;
        }
        pipFrameStallTimer = setTimeout(checkStall, 2500);
        if (recovering || video.paused || video.readyState < 2) {
            return;
        }
        if (performance.now() - lastFrameMs < 4500) {
            return;
        }
        recovering = true;
        PictureInPictureControl_reloadPipVideo(pipWindow, pipVideo).finally(() => {
            lastFrameMs = performance.now();
            recovering = false;
        });
    };
    pipFrameStallTimer = setTimeout(checkStall, 2500);
}

function PictureInPictureControl_openPipInputPanel(pipWindow) {
    const win = pipWindow || window.__pip_window__;
    if (!win || win.closed) {
        return;
    }
    const inputPanel = win.document.getElementById("input-panel");
    const inputField = win.document.getElementById("pip-input-field");
    if (!inputPanel || !inputField) {
        return;
    }
    inputPanel.classList.add("active");
    inputField.focus();
}

function PictureInPictureControl_getMenuHtml() {
    return `
        <div class="ex-pip-menu">
            <ul class="ex-pip-menu__list" role="presentation">
                <li>
                    <button type="button" class="ex-pip-opt" data-ex-pip-mode="native">
                        <span class="ex-pip-opt__icon">${PIP_MENU_SVG_NATIVE}</span>
                        <span class="ex-pip-opt__label">原版画中画</span>
                    </button>
                </li>
                <li>
                    <button type="button" class="ex-pip-opt ex-pip-opt--ex" data-ex-pip-mode="enhanced">
                        <span class="ex-pip-opt__icon">${PIP_MENU_SVG_ENHANCED}</span>
                        <span class="ex-pip-opt__body">
                            <span class="ex-pip-opt__row">
                                <span class="ex-pip-opt__label">增强版画中画</span>
                            </span>
                            <span class="ex-pip-opt__hint">带弹幕，可窗口发弹幕</span>
                        </span>
                    </button>
                </li>
            </ul>
        </div>
    `;
}

function initPkg_PictureInPictureControl() {
    initPkg_PictureInPictureControl_Dom();
}

function initPkg_PictureInPictureControl_Dom() {
    PictureInPictureControl_ensureMenuPanel();
    PictureInPictureControl_startDocObserver();
    if (!pipFullscreenListenerBound) {
        pipFullscreenListenerBound = true;
        document.addEventListener("fullscreenchange", PictureInPictureControl_onFullscreenChange, true);
        document.addEventListener("webkitfullscreenchange", PictureInPictureControl_onFullscreenChange, true);
        document.addEventListener("mozfullscreenchange", PictureInPictureControl_onFullscreenChange, true);
        document.addEventListener("MSFullscreenChange", PictureInPictureControl_onFullscreenChange, true);
    }
    PictureInPictureControl_resetControlbarHook();
    PictureInPictureControl_tryBindPipButton();
}

function PictureInPictureControl_refreshControlbar() {
    if (document.getElementById("js-player-controlbar") === pipObservedControlbar) return;
    PictureInPictureControl_hideMenu();
    PictureInPictureControl_resetControlbarHook();
    PictureInPictureControl_syncControlbar();
    PictureInPictureControl_startDocObserver();
}

function PictureInPictureControl_resetControlbarHook() {
    const controlbar = document.getElementById("js-player-controlbar");
    if (controlbar === pipObservedControlbar) return;
    pipControlbarHook?.closeHook();
    pipObservedControlbar = controlbar;
    pipControlbarHook = controlbar
        ? new DomHook("#js-player-controlbar", true, PictureInPictureControl_onControlbarMutation)
        : null;
}

function PictureInPictureControl_isPipBindingValid() {
    const bar = document?.getElementById("js-player-controlbar");
    return !!(pipNativeTriggerBtn && pipNativeTriggerBtn.isConnected && bar && bar.contains(pipNativeTriggerBtn));
}

function PictureInPictureControl_stopDocObserver() {
    if (pipDocObserver) {
        if (typeof pipDocObserver.closeHook === "function") {
            pipDocObserver.closeHook();
        } else {
            pipDocObserver.disconnect?.();
        }
        pipDocObserver = null;
    }
    if (pipDocSyncRaf != null) {
        cancelAnimationFrame(pipDocSyncRaf);
        pipDocSyncRaf = null;
    }
}

function PictureInPictureControl_startDocObserver() {
    if (pipDocObserver || PictureInPictureControl_isPipBindingValid()) {
        return;
    }
    pipDocObserver = new DomHook("body", true, (records) => {
        if (PictureInPictureControl_isPipBindingValid()) {
            PictureInPictureControl_stopDocObserver();
            return;
        }
        let pipTooltipAdded = false;
        for (const rec of records) {
            for (const node of rec.addedNodes) {
                if (PictureInPictureControl_isPipTooltipNode(node)) {
                    pipTooltipAdded = true;
                    PictureInPictureControl_suppressPipTooltipElement(node);
                    break;
                }
                if (node.nodeType !== 1) {
                    continue;
                }
                for (const child of node.children) {
                    if (PictureInPictureControl_isPipTooltipNode(child)) {
                        pipTooltipAdded = true;
                        PictureInPictureControl_suppressPipTooltipElement(child);
                        break;
                    }
                }
                if (pipTooltipAdded) {
                    break;
                }
            }
            if (pipTooltipAdded) {
                break;
            }
        }
        if (!pipTooltipAdded) {
            return;
        }
        PictureInPictureControl_scheduleDocSync();
    });
}

function PictureInPictureControl_isPipTooltipNode(node) {
    return node?.nodeType === 1
        && node.matches(PIP_NATIVE_TOOLTIP)
        && (node.textContent || "").trim() === "开启画中画";
}

function PictureInPictureControl_scheduleDocSync() {
    if (PictureInPictureControl_isPipBindingValid()) {
        return;
    }
    if (pipDocSyncRaf != null) {
        return;
    }
    pipDocSyncRaf = requestAnimationFrame(() => {
        pipDocSyncRaf = null;
        if (PictureInPictureControl_isPipBindingValid()) {
            return;
        }
        PictureInPictureControl_tryBindPipButton();
        PictureInPictureControl_showMenuIfAnchorHovered();
    });
}

function PictureInPictureControl_scheduleControlbarSync() {
    if (PictureInPictureControl_isPipBindingValid()) {
        return;
    }
    if (pipControlbarSyncRaf != null) {
        return;
    }
    pipControlbarSyncRaf = requestAnimationFrame(() => {
        pipControlbarSyncRaf = null;
        PictureInPictureControl_syncControlbar();
    });
}

function PictureInPictureControl_syncControlbar() {
    if (PictureInPictureControl_isPipBindingValid()) {
        PictureInPictureControl_stopDocObserver();
        return;
    }
    if (pipNativeTriggerBtn && !pipNativeTriggerBtn.isConnected) {
        pipNativeTriggerBtn = null;
    }
    PictureInPictureControl_tryBindPipButton();
    if (PictureInPictureControl_isPipBindingValid()) {
        PictureInPictureControl_stopDocObserver();
    }
}

function PictureInPictureControl_onControlbarMutation(mutations) {
    if (PictureInPictureControl_isPipBindingValid()) {
        if (pipMenuAnchorBtn === pipNativeTriggerBtn && mutations.some(record => record.addedNodes.length)) {
            PictureInPictureControl_suppressNativeTooltip(pipNativeTriggerBtn);
        }
        return;
    }
    if (pipNativeTriggerBtn && !pipNativeTriggerBtn.isConnected) {
        pipNativeTriggerBtn = null;
    }
    if (mutations && !PictureInPictureControl_mutationsMayAffectPip(mutations)) {
        return;
    }
    PictureInPictureControl_startDocObserver();
    PictureInPictureControl_scheduleControlbarSync();
}

function PictureInPictureControl_mutationsMayAffectPip(mutations) {
    for (const m of mutations) {
        if (m.type === "childList") {
            for (const node of m.addedNodes) {
                if (PictureInPictureControl_nodeMayBePipRelated(node)) {
                    return true;
                }
            }
            for (const node of m.removedNodes) {
                if (node === pipNativeTriggerBtn) {
                    return true;
                }
                if (node.nodeType === 1 && pipNativeTriggerBtn && node.contains(pipNativeTriggerBtn)) {
                    return true;
                }
            }
        } else if (m.type === "attributes") {
            const target = m.target;
            if (target === pipNativeTriggerBtn) {
                return true;
            }
            if (target.nodeType === 1 && (m.attributeName === "aria-label" || m.attributeName === "title" || m.attributeName === "aria-describedby")) {
                const label = (target.getAttribute("aria-label") || target.title || "").trim();
                if (label.includes("画中画")) {
                    return true;
                }
            }
        }
    }
    return false;
}

function PictureInPictureControl_nodeMayBePipRelated(node) {
    if (node.nodeType !== 1) {
        return false;
    }
    if (node.matches(PIP_NATIVE_TRIGGER) || node.querySelector(PIP_NATIVE_TRIGGER)) return true;
    if (node.matches("button, [role='button']")) {
        const label = (node.getAttribute("aria-label") || node.title || "").trim();
        if (label.includes("画中画")) {
            return true;
        }
    }
    return !!node.querySelector?.("button[aria-label*='画中画'], [role='button'][aria-label*='画中画']");
}

function PictureInPictureControl_findNativePipButton() {
    const bar = document.getElementById("js-player-controlbar");
    if (!bar) {
        return null;
    }
    const currentButton = bar.querySelector(PIP_NATIVE_TRIGGER);
    if (currentButton) return currentButton;

    const candidates = bar.querySelectorAll("button, [role='button']");
    for (const btn of candidates) {
        const label = (btn.getAttribute("aria-label") || btn.title || "").trim();
        if (label.includes("画中画")) {
            return btn;
        }
    }
    return null;
}

function PictureInPictureControl_findNativePipButtonFromTooltip() {
    const tooltips = document.querySelectorAll(PIP_NATIVE_TOOLTIP);
    for (const tooltip of tooltips) {
        if ((tooltip.textContent || "").trim() !== "开启画中画" || !tooltip.id) {
            continue;
        }
        const btn = document.querySelector(`[aria-describedby="${tooltip.id}"]`);
        if (btn) {
            return btn;
        }
    }
    return null;
}

function PictureInPictureControl_tryBindPipButton() {
    let btn = PictureInPictureControl_findNativePipButton();
    if (!btn) {
        btn = PictureInPictureControl_findNativePipButtonFromTooltip();
    }
    if (!btn) return;
    pipNativeTriggerBtn = btn;
    if (btn.dataset.exPipBound === "1") return;
    btn.dataset.exPipBound = "1";
    btn.addEventListener("mouseenter", PictureInPictureControl_onPipBtnEnter);
    btn.addEventListener("mouseleave", PictureInPictureControl_scheduleHideMenu);
    btn.addEventListener("focus", PictureInPictureControl_onPipBtnEnter);
    btn.addEventListener("blur", PictureInPictureControl_scheduleHideMenu);
    PictureInPictureControl_suppressNativeTooltip(btn);
    PictureInPictureControl_stopDocObserver();
    PictureInPictureControl_showMenuIfAnchorHovered();
}

function PictureInPictureControl_showMenuIfAnchorHovered() {
    const btn = pipNativeTriggerBtn;
    if (btn && btn.matches(":hover")) {
        pipMenuAnchorBtn = btn;
        PictureInPictureControl_suppressNativeTooltip(btn);
        PictureInPictureControl_showMenu(btn);
    }
}

function PictureInPictureControl_ensureMenuPanel() {
    if (document.getElementById("ex-pip-menu-panel")) {
        return;
    }
    const panel = document.createElement("div");
    panel.id = "ex-pip-menu-panel";
    panel.className = "ex-pip-menu-root";
    panel.setAttribute("role", "menu");
    panel.innerHTML = PictureInPictureControl_getMenuHtml();
    document.body.appendChild(panel);

    panel.addEventListener("mouseenter", PictureInPictureControl_cancelHideMenu);
    panel.addEventListener("mouseleave", PictureInPictureControl_scheduleHideMenu);

    panel.querySelector('[data-ex-pip-mode="native"]').addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        PictureInPictureControl_hideMenu();
        PictureInPictureControl_launchNative();
    });

    panel.querySelector('[data-ex-pip-mode="enhanced"]').addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        PictureInPictureControl_hideMenu();
        PictureInPictureControl_launchEnhanced();
    });
}

function PictureInPictureControl_onPipBtnEnter(e) {
    pipMenuAnchorBtn = e.currentTarget;
    PictureInPictureControl_suppressNativeTooltip(pipMenuAnchorBtn);
    PictureInPictureControl_showMenu(pipMenuAnchorBtn);
}

function PictureInPictureControl_onFullscreenChange() {
    PictureInPictureControl_ensureMenuPanel();
    PictureInPictureControl_resetControlbarHook();
    PictureInPictureControl_startDocObserver();
    PictureInPictureControl_scheduleDocSync();
    setTimeout(() => {
        PictureInPictureControl_scheduleDocSync();
    }, 250);
}

function PictureInPictureControl_showMenu(anchorBtn) {
    PictureInPictureControl_ensureMenuPanel();
    PictureInPictureControl_cancelHideMenu();
    const panel = document.getElementById("ex-pip-menu-panel");
    if (!panel || !anchorBtn) {
        return;
    }

    panel.classList.add("is-visible", "is-measuring");
    panel.style.removeProperty("visibility");
    panel.style.left = "-9999px";
    panel.style.top = "0";

    const rect = anchorBtn.getBoundingClientRect();
    const pw = panel.offsetWidth;
    const ph = panel.offsetHeight;
    const gap = 4;

    let left = rect.left + rect.width / 2 - pw / 2;
    let top = rect.top - ph - gap;

    left = Math.max(8, Math.min(left, window.innerWidth - pw - 8));
    if (top < 8) {
        top = rect.bottom + gap;
    }

    panel.classList.remove("is-measuring");
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
}

function PictureInPictureControl_hideMenu() {
    const panel = document.getElementById("ex-pip-menu-panel");
    if (panel) {
        panel.classList.remove("is-visible", "is-measuring");
    }
    pipMenuAnchorBtn = null;
}

function PictureInPictureControl_cancelHideMenu() {
    if (pipMenuHideTimer) {
        clearTimeout(pipMenuHideTimer);
        pipMenuHideTimer = null;
    }
}

function PictureInPictureControl_scheduleHideMenu() {
    PictureInPictureControl_cancelHideMenu();
    pipMenuHideTimer = setTimeout(() => {
        const panel = document.getElementById("ex-pip-menu-panel");
        if (!panel || !panel.classList.contains("is-visible")) {
            return;
        }
        if (panel.matches(":hover")) {
            return;
        }
        if (pipMenuAnchorBtn && pipMenuAnchorBtn.matches(":hover")) {
            return;
        }
        PictureInPictureControl_hideMenu();
    }, 180);
}

function PictureInPictureControl_suppressPipTooltipElement(el) {
    if (!el || el.dataset.exPipTooltipHidden === "1") {
        return;
    }
    el.dataset.exPipTooltipHidden = "1";
    el.style.setProperty("display", "none", "important");
}

function PictureInPictureControl_suppressNativeTooltip(btn) {
    if (btn) {
        const tipId = btn.getAttribute("aria-describedby");
        if (tipId) {
            const tip = document.getElementById(tipId);
            if (tip && (tip.textContent || "").trim() === "开启画中画") {
                PictureInPictureControl_suppressPipTooltipElement(tip);
                return;
            }
        }
    }
    document.querySelectorAll(PIP_NATIVE_TOOLTIP).forEach((el) => {
        if ((el.textContent || "").trim() === "开启画中画") {
            PictureInPictureControl_suppressPipTooltipElement(el);
        }
    });
}

function PictureInPictureControl_launchNative() {
    const btn = PictureInPictureControl_isPipBindingValid() ? pipNativeTriggerBtn : PictureInPictureControl_findNativePipButton();
    if (btn) {
        btn.click();
        return;
    }
    const video = PictureInPictureControl_getSourceVideo();
    if (video && typeof video.requestPictureInPicture === "function") {
        video.requestPictureInPicture().catch(() => {
            showMessage("【画中画】无法开启原版画中画", "error");
        });
        return;
    }
    showMessage("【画中画】未找到原版画中画按钮", "error");
}

function PictureInPictureControl_getSourceVideo() {
    return document.querySelector("#js-player-video-case video")
        || document.querySelector(".layout-Player-videoEntity video")
        || document.getElementById("__video2");
}

async function PictureInPictureControl_launchEnhanced() {
    if (pipLaunchPending) return;
    const existing = window.__pip_window__;
    if (existing && !existing.closed) {
        existing.focus();
        return;
    }

    const video = PictureInPictureControl_getSourceVideo();
    if (typeof video?.captureStream !== "function") {
        showMessage("【画中画增强】当前直播间不支持画中画增强功能", "error");
        return;
    }

    const api = unsafeWindow?.documentPictureInPicture ?? window.documentPictureInPicture;
    if (typeof api?.requestWindow !== "function") {
        showMessage("【画中画增强】当前浏览器不支持画中画增强功能，建议使用 Chrome 116+ 或 Edge 116+", "error");
        return;
    }

    pipLaunchPending = true;
    try {
        Object.assign(pipConfig, JSON.parse(localStorage.getItem("ExSave_PipSet")));
    } catch (error) {
        console.warn("[FKdouyu] 无法读取画中画设置", error);
    }
    try {
        await PictureInPictureControl_handle(video, api);
    } catch (error) {
        const pipWindow = window.__pip_window__;
        if (pipWindow) PictureInPictureControl_cleanupEnhancedPip(pipWindow, pipWindow.document.getElementById("pip-video"));
        console.warn("[FKdouyu] 无法开启增强版画中画", error);
        showMessage("【画中画增强】无法开启画中画，请检查直播是否正在播放", "error");
    } finally {
        pipLaunchPending = false;
    }
}

function PictureInPictureControl_overrideStyle(element, property, value) {
    const previous = element.style.getPropertyValue(property);
    const priority = element.style.getPropertyPriority(property);
    element.style.setProperty(property, value, "important");
    return () => element.style.setProperty(property, previous, priority);
}

function PictureInPictureControl_dimSourceVideo(video) {
    pipRestoreSource?.();
    const restoreOpacity = PictureInPictureControl_overrideStyle(video, "opacity", "0.01");
    const restoreEvents = PictureInPictureControl_overrideStyle(video, "pointer-events", "none");
    pipRestoreSource = () => {
        restoreOpacity();
        restoreEvents();
    };
}

function PictureInPictureControl_toggleSourcePagePower(enable) {
    if (!enable) {
        pipRestorePower?.();
        pipRestorePower = null;
        return;
    }
    if (pipRestorePower) return;

    const restore = [];
    const powerHogs = [
        ".layout-Player-video", ".layout-Player-videoEntity", ".room-html5-player",
        ".DiamondsFansRankList", ".wm-view", ".wm-tabv2", ".comment-37342a",
        ".DanmuEffectDom", ".layout-Player-asideMainTop",
    ];
    const sourceVideo = window.__pip_window__?.__pip_source_video__;
    for (const element of document.querySelectorAll(powerHogs.join(","))) {
        // 采集视频流期间保留源播放器的布局，避免浏览器停止解码。
        const property = element.contains(sourceVideo) ? "opacity" : "display";
        restore.push(PictureInPictureControl_overrideStyle(element, property, property === "opacity" ? "0" : "none"));
    }
    for (const element of document.querySelectorAll(".ChatSend-txt, .ChatSend-button")) {
        restore.push(PictureInPictureControl_overrideStyle(element, "opacity", "0.01"));
        restore.push(PictureInPictureControl_overrideStyle(element, "pointer-events", "none"));
    }
    pipRestorePower = () => restore.forEach(restoreStyle => restoreStyle());
}

function PictureInPictureControl_closePipWebSocket() {
    if (!pip_ws_instance) {
        return;
    }
    const ws = pip_ws_instance;
    pip_ws_instance = null;
    ws.msgHandler = () => { };
    try {
        ws.close();
    } catch (e) { }
}

async function PictureInPictureControl_handle(video, api) {
    PictureInPictureControl_closePipWebSocket();
    PictureInPictureControl_clearWsDedup();
    window.__pip_track_state__ = [];

    const pipWindow = await api.requestWindow({
        width: 670,
        height: 380,
        disallowReturnToOpener: true,
        preferInitialWindowPlacement: true
    });

    window.__pip_window__ = pipWindow;
    pipWindow.document.body.innerHTML = PictureInPictureControl_getTemplate();
    pipWindow.__pip_source_video__ = video;

    const pipVideo = pipWindow.document.getElementById("pip-video");
    const danmakuLayer = pipWindow.document.getElementById("danmaku");
    const mainView = pipWindow.document.getElementById("main-view");
    const inputPanel = pipWindow.document.getElementById("input-panel");
    const setBtn = pipWindow.document.getElementById("pip-set");
    const sendBtn = pipWindow.document.getElementById("pip-send");
    const dmToggleBtn = pipWindow.document.getElementById("pip-danmaku-toggle");
    const reloadBtn = pipWindow.document.getElementById("pip-reload");
    const backOpenerBtn = pipWindow.document.getElementById("pip-back-opener");
    const toast = pipWindow.document.getElementById("pip-toast");

    PictureInPictureControl_applyDanmakuStyle(pipWindow);
    PictureInPictureControl_initPipUiText(pipWindow);

    PictureInPictureControl_bindCleanup(pipWindow, pipVideo);
    pipVideo.srcObject = video.captureStream();
    PictureInPictureControl_dimSourceVideo(video);
    if (pipConfig.lowPowerMode === true) PictureInPictureControl_toggleSourcePagePower(true);
    pipVideo.play().catch(error => {
        if (window.__pip_window__ === pipWindow && error.name !== "AbortError") {
            console.warn("[FKdouyu] 画中画视频播放失败", error);
        }
    });

    if (dmToggleBtn) {
        dmToggleBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            pipConfig.danmakuVisible = pipConfig.danmakuVisible === false;
            localStorage.setItem("ExSave_PipSet", JSON.stringify(pipConfig));
            PictureInPictureControl_applyDanmakuStyle(pipWindow);
            PictureInPictureControl_updateDanmakuToggleBtn(pipWindow);
        });
    }

    if (reloadBtn) {
        reloadBtn.addEventListener("click", async (e) => {
            e.stopPropagation();
            const ok = await PictureInPictureControl_reloadPipVideo(pipWindow, pipVideo);
            toast.innerText = ok ? "画面已刷新" : "刷新失败，请检查主页视频";
            toast.classList.add("show");
            clearTimeout(toast._timer);
            toast._timer = setTimeout(() => toast.classList.remove("show"), 2000);
        });
    }

    if (backOpenerBtn) {
        backOpenerBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            PictureInPictureControl_returnToOpener(pipWindow);
        });
    }

    setBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        PictureInPictureControl_returnToOpener(pipWindow, false);
        PictureInPictureControl_openSettingPanel();
        toast.innerText = "已在斗鱼直播页面打开设置面板";
        toast.classList.add("show");
        clearTimeout(toast._timer);
        toast._timer = setTimeout(() => toast.classList.remove("show"), 5000);
    });

    sendBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (inputPanel.classList.contains("active")) {
            inputPanel.classList.remove("active");
        } else {
            PictureInPictureControl_openPipInputPanel(pipWindow);
        }
    });

    const onPipKeydown = (e) => {
        if (e.key !== "Enter") {
            return;
        }
        const inputField = pipWindow.document.getElementById("pip-input-field");
        if (pipWindow.document.activeElement === inputField) {
            return;
        }
        e.preventDefault();
        PictureInPictureControl_openPipInputPanel(pipWindow);
    };
    pipWindow.document.addEventListener("keydown", onPipKeydown);

    mainView.addEventListener("click", () => {
        if (inputPanel.classList.contains("active")) {
            inputPanel.classList.remove("active");
        }
    });

    PictureInPictureControl_bindSendEvents(pipWindow, danmakuLayer);
    PictureInPictureControl_bindVideoSync(video, pipVideo);
    PictureInPictureControl_startTabAntiFreeze(video, pipWindow, pipVideo);
    PictureInPictureControl_startComboCleaner();

    pip_ws_instance = new Ex_WebSocket_UnLogin(rid, (ret) => {
        if (!window.__pip_is_active__) {
            return;
        }
        if (PictureInPictureControl_isDuplicateWsPacket(ret)) {
            return;
        }
        const msg = PictureInPictureControl_parseWSMsg(ret);
        PictureInPictureControl_handleComboAndRender(msg, pipWindow, danmakuLayer);
    });

}

function PictureInPictureControl_bindVideoSync(video, pipVideo) {
    pipStopVideoSync?.();

    function syncVideo() {
        if (video.paused) pipVideo.pause();
        else pipVideo.play().catch(() => { });
    }

    video.addEventListener("play", syncVideo);
    video.addEventListener("pause", syncVideo);
    pipStopVideoSync = () => {
        video.removeEventListener("play", syncVideo);
        video.removeEventListener("pause", syncVideo);
    };
}

function PictureInPictureControl_bindCleanup(pipWindow, pipVideo) {
    window.__pip_is_active__ = true;
    const cleanup = () => PictureInPictureControl_cleanupEnhancedPip(pipWindow, pipVideo);
    pipWindow.addEventListener("pagehide", cleanup, { once: true });
    pipCleanupTimer = setInterval(() => {
        if (pipWindow.closed) cleanup();
    }, 2000);
}