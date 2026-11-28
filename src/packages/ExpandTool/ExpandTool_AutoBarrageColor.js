const autoBarrageColorKey = "ExSave_AutoBarrageColor";
let autoBarrageColorTimer = null;

function initPkg_ExpandTool_AutoBarrageColor() {
    ExpandTool_AutoBarrageColor_insertDom();
    const checkbox = document.getElementById("extool__autobarragecolor");
    try {
        checkbox.checked = JSON.parse(localStorage.getItem(autoBarrageColorKey))?.isAutoBarrageColor === true;
    } catch {}

    checkbox.addEventListener("change", () => {
        localStorage.setItem(autoBarrageColorKey, JSON.stringify({
            isAutoBarrageColor: checkbox.checked,
        }));
        if (checkbox.checked) selectHighestUnlockedBarrageColor(checkbox);
        else stopAutoBarrageColor();
    });
    if (checkbox.checked) selectHighestUnlockedBarrageColor(checkbox);
}

function ExpandTool_AutoBarrageColor_insertDom() {
    let a = document.createElement("span");
    a.innerHTML = '<label title="进入直播间后自动选择当前已解锁的最高档粉丝弹幕颜色"><input id="extool__autobarragecolor" type="checkbox">自动最高弹幕色</label>';
    let b = document.getElementsByClassName("extool")[0];
    // 插到勾选项末尾（防页签冻结之后），避免落到送礼等模块下面
    let tabInput = document.getElementById("extool__tabSwitch");
    let anchor = tabInput ? tabInput.parentElement : null;
    while (anchor && anchor.parentElement !== b) {
        anchor = anchor.parentElement;
    }
    if (anchor) {
        if (anchor.nextSibling) {
            b.insertBefore(a, anchor.nextSibling);
        } else {
            b.appendChild(a);
        }
    } else {
        b.insertBefore(a, b.childNodes[0]);
    }
}

function stopAutoBarrageColor() {
    clearInterval(autoBarrageColorTimer);
    autoBarrageColorTimer = null;
}

function selectHighestUnlockedBarrageColor(checkbox) {
    stopAutoBarrageColor();
    const deadline = Date.now() + 50_000;
    const room = location.pathname;
    let opened = null;

    autoBarrageColorTimer = setInterval(() => {
        if (!checkbox.isConnected || !checkbox.checked || location.pathname !== room || Date.now() >= deadline) {
            stopAutoBarrageColor();
            return;
        }
        const normalSwitcher = document.querySelector(".FansBarrageSwitcher");
        const switcher = normalSwitcher || document.querySelector(".MatchSystemFansBarrageSwitcher");
        if (!switcher) return;

        const selector = normalSwitcher ? ".FansBarrageColor-item" : ".MatchSystemFansBarrageColor-item";
        const options = Array.from(document.querySelectorAll(selector));
        if (!options.length) {
            if (opened !== switcher) {
                opened = switcher;
                switcher.click();
            }
            return;
        }
        const highest = options.findLast(item =>
            !item.matches('.is-lock, [disabled], [aria-disabled="true"]')
        );
        if (!highest) {
            stopAutoBarrageColor();
            return;
        }

        stopAutoBarrageColor();
        if (!highest.matches('.is-selected, [aria-selected="true"]')) highest.click();
    }, 500);
}
