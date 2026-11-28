function initPkg_ExpandTool_FullScreen() {
    ExpandTool_FullScreen_insertDom();
    ExpandTool_FullScreen_insertFunc();
    bindHighestVideoQualitySetting();
    initPkg_ExpandTool_FullScreen_Set();
}

function ExpandTool_FullScreen_insertDom() {
    let a = document.createElement("span");
    // a.className = "extool__bsize";
    a.innerHTML = '<label title="自动网页全屏"><input id="extool__fullscreen" type="checkbox">自动网页全屏</label><label title="自动最高画质"><input id="extool__highestvideoquality" type="checkbox">自动最高画质</label>';
    
    let b = document.getElementsByClassName("extool")[0];
    b.insertBefore(a, b.childNodes[0]);
}


function getFullScreen() {
    return document.getElementById("extool__fullscreen").checked;
}
function ExpandTool_FullScreen_insertFunc() {
    document.getElementById("extool__fullscreen").addEventListener("click", function() {
        saveData_FullScreen();
        if (getFullScreen()) {
            showMessage("刷新页面生效", "success");
        }
    });
}

function saveData_FullScreen() {
	let data = {
		isFullScreen: getFullScreen()
	}
	localStorage.setItem("ExSave_FullScreen", JSON.stringify(data));
}
function initPkg_ExpandTool_FullScreen_Set() {
	// 设置初始化
	let ret = localStorage.getItem("ExSave_FullScreen");
	if (ret != null) {
		let retJson = JSON.parse(ret);
        if (retJson.isFullScreen) {
            document.getElementById("extool__fullscreen").checked = retJson.isFullScreen;
        }
	}
}


function initFullScreen() {
	let ret = localStorage.getItem("ExSave_FullScreen");
	if (ret != null) {
		let retJson = JSON.parse(ret);
        if (retJson.isFullScreen) {
            fullScreen();
        }
	}
}

function fullScreen() {
    waitForDouyuDom(getWebFullscreenButton, button => {
        if (!document.fullscreenElement &&
            !button.matches('[aria-pressed="true"], [title*="退出网页全屏"]')) {
            button.click();
        }
    });
}

function getWebFullscreenButton() {
    const bar = document.getElementById("js-player-controlbar");
    const button = (bar || document).querySelector('div.wfs-2a8e83, [title="网页全屏"], [aria-label="网页全屏"]');
    if (button) return button;
    const right = bar?.querySelector(".right-e7ea5d, .right-17e251");
    const icons = right?.querySelectorAll(':scope > .icon-c8be96:not([class*="removed-"])');
    return icons?.length >= 2 ? icons[icons.length - 2] : null;
}

const highestVideoQualityKey = "ExSave_HighestVideoQuality";
let highestVideoQualityTimer = null;
let highestVideoQualityMenu = null;

function isHighestVideoQualityEnabled() {
    try {
        return JSON.parse(localStorage.getItem(highestVideoQualityKey))?.isHighestVideoQuality === true;
    } catch {
        return false;
    }
}

function bindHighestVideoQualitySetting() {
    const checkbox = document.getElementById("extool__highestvideoquality");
    checkbox.checked = isHighestVideoQualityEnabled();
    checkbox.addEventListener("change", () => {
        localStorage.setItem(highestVideoQualityKey, JSON.stringify({
            isHighestVideoQuality: checkbox.checked,
        }));
        if (checkbox.checked) {
            selectVideoQuality();
        } else {
            stopHighestVideoQuality();
        }
    });
}

function initHighestVideoQuality() {
    if (isHighestVideoQualityEnabled()) selectVideoQuality();
}

function stopHighestVideoQuality() {
    clearInterval(highestVideoQualityTimer);
    highestVideoQualityTimer = null;
    const menu = highestVideoQualityMenu;
    highestVideoQualityMenu = null;
    if (menu?.isConnected && !menu.matches(":hover")) {
        menu.dispatchEvent(new MouseEvent("mouseout", {
            bubbles: true,
            relatedTarget: document.body,
        }));
    }
}

function selectVideoQuality({ highest = true } = {}) {
    stopHighestVideoQuality();
    const room = location.pathname;
    const deadline = Date.now() + 60_000;

    function selectQuality() {
        if (location.pathname !== room || Date.now() >= deadline) {
            stopHighestVideoQuality();
            return;
        }

        const controlbar = document.querySelector("#js-player-controlbar") || document;
        const label = controlbar.querySelector('[value^="画质"]');
        const section = label?.closest('[class*="tipItem-"]') || label?.closest('[class*="tip-"]');
        if (!section) return;

        const options = [...section.querySelectorAll("ul > li")];
        if (!options.length) {
            // Douyu mounts the rate options on mouseover. CSS visibility alone leaves the list empty.
            const menu = section.closest('[class*="rate-"]');
            if (menu && menu !== highestVideoQualityMenu) {
                highestVideoQualityMenu = menu;
                menu.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
            }
            return;
        }

        const available = options.filter(item =>
            item.textContent.trim() &&
            !item.matches('[disabled], [aria-disabled="true"], [class*="disabled-"], [class*="locked-"], .is-lock, .is-disabled, .locked, .disabled')
        );
        const option = highest ? available[0] : available.at(-1);
        if (!option) return;

        if (!option.matches('[aria-selected="true"], [class*="selected-"], .selected')) option.click();
        stopHighestVideoQuality();
    }

    highestVideoQualityTimer = setInterval(selectQuality, 250);
    selectQuality();
}
