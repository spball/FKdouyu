function initPkg_Refresh() {
    waitForDouyuDom(() => document.querySelector(".Barrage-toolbar"), () => {
        runInitializers([initPkg_Refresh_BarrageFrame, initPkg_Refresh_Barrage]);
    });
}

function saveData_Refresh(changed) {
    let settings;
    try {
        settings = JSON.parse(localStorage.getItem("ExSave_Refresh")) || {};
    } catch {
        settings = {};
    }
    if (!changed || changed === "barrageFrame") settings.barrageFrame = { status: refresh_BarrageFrame_getStatus() };
    if (!changed || changed === "video") settings.video = { status: refresh_Video_getStatus() };
    if (!changed || changed === "barrage") settings.barrage = { status: refresh_Barrage_getStatus() };
    localStorage.setItem("ExSave_Refresh", JSON.stringify(settings));
}
