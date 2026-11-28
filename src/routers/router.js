function initRouter(href) {
    const { hostname, pathname, searchParams } = new URL(href);
    const clean = searchParams.has("exClean");
    const extensionPage = searchParams.get("exid") === "chun";

    switch (hostname) {
        case "yuba.douyu.com":
            if (searchParams.has("exRestore")) initPkg_RestoreYuba_restore();
            else if (clean) initRouter_CleanYuba();
            else initRouter_Yuba();
            return;
        case "passport.douyu.com":
            if (extensionPage) initRouter_Passport();
            return;
        case "msg.douyu.com":
            if (clean) initRouter_CleanMsg();
            else initRouter_Motorcade();
            return;
        case "v.douyu.com":
            if (clean) initRouter_CleanVideo();
            else if (pathname.startsWith("/show/")) initRouter_Video();
            return;
        case "cz.douyu.com":
            if (clean) initRouter_CleanCz();
            return;
        default:
            if (pathname === "/member/cp/getFansBadgeList") initRouter_FansBadgeList();
            else if (extensionPage) initRouter_DouyuRoom_Popup();
            else if (!pathname.includes("/template/") && !pathname.includes("/h5/")) initRouter_DouyuRoom_Main();
    }
}

function initRouter_Motorcade() {
    // 车队
    if (getQueryString("exid") == "chun") {
        signMotorcade_Sign();
    }
}

function initRouter_DouyuRoom_Popup() {
    removeAD();
    waitForDouyuDom(getWebFullscreenButton, button => {
        button.click();
        document.querySelector("label.layout-Player-asidetoggleButton")?.click();
        selectVideoQuality({ highest: false });
    });
}

function initRouter_DouyuRoom_Main() {
    init();
    waitForDouyuDom(() => document.querySelector("#js-player-controlbar, .Barrage-main"), () => {
        initStyles();
        initPkg_VideoTools();
    });
    waitForDouyuDom(() => {
        const chat = document.querySelector(".layout-Player-chat");
        return chat && document.querySelector(".Barrage-main");
    }, () => {
        initStyles();
        initPkg();
        initTimer();
    });
}

function waitForDouyuDom(find, onReady) {
    const deadline = Date.now() + 60_000;
    function check() {
        const element = find();
        if (element || Date.now() >= deadline) {
            clearInterval(timer);
            if (element) onReady(element);
        }
    }
    const timer = setInterval(check, 250);
    check();
}

function initRouter_Yuba() {
    RestoreYuba_checkRedirect();
}

function accountFrameParentOrigin() {
    if (window.parent === window) return null;
    try {
        const parent = new URL(new URLSearchParams(location.search).get("domain"));
        if (parent.protocol !== "https:" || parent.hostname !== "www.douyu.com") return null;
        const senderOrigin = location.ancestorOrigins?.[0] ||
            (document.referrer ? new URL(document.referrer).origin : "");
        return senderOrigin === parent.origin ? parent.origin : null;
    } catch {
        return null;
    }
}

function initRouter_Passport() {
    const origin = accountFrameParentOrigin();
    if (!origin) return;
    const params = new URLSearchParams(location.search);
    const cmd = params.get("cmd");
    const uid = params.get("uid");
    if (!/^([0-9]+|null)$/.test(uid)) return;

    switch (cmd) {
        case "null":
            addAccountPassport(uid);
            break;
        case "clean":
            cleanCookie(() => window.parent.postMessage("cleanOver", origin));
            break;
        case "switch":
            switchAccountPassport(uid, () => window.parent.postMessage("switchOver", origin));
            break;
        case "delete":
            deleteAccountPassport(uid, () => window.parent.postMessage("deleteOver", origin));
            break;
    }
}

function cleanAccountFrame(message) {
    const origin = accountFrameParentOrigin();
    if (origin) cleanCookie(() => window.parent.postMessage(message, origin));
}

function initRouter_CleanMsg() { cleanAccountFrame("msgCleanOver"); }
function initRouter_CleanYuba() { cleanAccountFrame("yubaCleanOver"); }
function initRouter_CleanVideo() { cleanAccountFrame("videoCleanOver"); }
function initRouter_CleanCz() { cleanAccountFrame("czCleanOver"); }

function initRouter_Video() {
    waitForDouyuDom(() => unsafeWindow.$DATA && "ROOM" in unsafeWindow.$DATA, () => {
        initStyles();
        runInitializers([
            initPkg_VideoTime,
            initPkg_VideoTools_Camera_Video,
            initPkg_DyVideoDownload,
            initPkg_DyVideoBarrageLine,
        ]);
    });
}

function initRouter_FansBadgeList() {
    initPkg_FansBadgeList();
}