const followListRequests = new WeakSet();
let followListMounted = null;

function initPkg_FollowList() {
    waitForDouyuDom(() => document.querySelector(".Follow"), () => {
        new DomHook(".Follow", true, handleFollowList);
        handleFollowList();
    });
}

function FollowList_getPanel() {
    const follow = document.querySelector(".Follow");
    const active = follow?.querySelector(".Header-follow-tab.is-active");
    const title = active?.textContent.trim();
    if (title === "特别关注" || title === "视频动态") return null;

    const panel = follow?.querySelector(".Header-follow-listWrap");
    const original = panel?.querySelector(".Header-follow-listBox");
    return original ? { panel, original } : null;
}

async function handleFollowList() {
    const view = FollowList_getPanel();
    if (followListMounted && followListMounted.original !== view?.original) {
        for (const node of followListMounted.nodes) node.remove();
        followListMounted.original.style.display = followListMounted.display;
        followListMounted = null;
    }
    if (!view) return;
    const { panel, original } = view;
    if (panel.querySelector("#refreshFollowList") || followListRequests.has(panel)) return;
    followListRequests.add(panel);

    try {
        const [response, loadInCurrentPage] = await Promise.all([
            getFollowList(), GM_getValue("Ex_LoadInCurrentPage", false),
        ]);
        const active = FollowList_getPanel();
        if (!panel.isConnected || active?.panel !== panel || active.original !== original ||
            Number(response.error) !== 0 || !Array.isArray(response.data?.list)) return;

        const rooms = response.data.list.filter(item =>
            String(item.show_status) === "1" && String(item.videoLoop) === "0" && /^\d+$/.test(item.room_id)
        ).slice(0, 10);
        if (!rooms.length) return;

        const header = document.createElement("div");
        header.id = "refreshFollowList";
        header.style.cssText = "color:grey;position:absolute;top:0;cursor:default;display:flex;align-items:center;justify-content:space-between;width:calc(100% - 10px)";
        header.innerHTML = `
            <label style="display:flex;align-items:center;cursor:pointer;">
                <input type="checkbox" id="loadInCurrentPageCheckbox" style="margin-right:5px;">
                在当前页面加载
            </label>
            <span>长按弹出同屏播放</span>`;
        const preference = header.querySelector("input");
        preference.checked = loadInCurrentPage;
        preference.addEventListener("change", async () => {
            const enabled = preference.checked;
            await GM_setValue("Ex_LoadInCurrentPage", enabled);
            showMessage("【关注列表】已" + (enabled ? "开启" : "关闭") + "当前页加载功能（" +
                (enabled ? "当前页面直接加载关注的直播间" : "使用新网页打开关注的直播间") + "）", "info");
        });

        const nodes = [header, ...rooms.map(FollowList_createRoom)];
        followListMounted = { original, nodes, display: original.style.display };
        panel.append(...nodes);
        original.style.display = "none";
    } catch (error) {
        console.warn("[FKdouyu] 关注列表加载失败", error);
    } finally {
        followListRequests.delete(panel);
    }
}

function FollowList_createRoom(room) {
    const id = String(room.room_id);
    const url = "https://www.douyu.com/" + id;
    const item = document.createElement("li");
    item.className = "DropPaneList FollowList ExFollowListItem";
    item.innerHTML = `
        <a>
            <div class="DropPaneList-cover"><div class="LazyLoad is-visible DyImg">
                <img class="DyImg-content is-normal" alt="">
            </div></div>
            <div class="DropPaneList-info">
                <p><span class="DropPaneList-hot"><i></i></span><span class="DropPaneList-title"></span></p>
                <p><span class="DropPaneList-name"></span><span class="DropPaneList-time"></span></p>
            </div>
        </a>`;
    const image = item.querySelector("img");
    const avatar = String(room.avatar_small || "").replace("_big", "_small");
    if (avatar.startsWith("//") || /^https?:\/\//i.test(avatar)) image.src = avatar;
    item.querySelector(".DropPaneList-hot").append(String(room.online ?? ""));
    item.querySelector(".DropPaneList-title").textContent = room.room_name;
    item.querySelector(".DropPaneList-name").textContent = room.nickname;
    item.querySelector(".DropPaneList-time").textContent = "已播" + formatSeconds(Date.now() / 1000 - Number(room.show_time));

    const click = new CClick(item);
    click.longClick(() => {
        createNewVideo(videoPlayerArr.length, id, "Douyu");
        document.querySelector(".Follow .public-DropMenu")?.classList.remove("is-hover");
    });
    click.click(async () => {
        if (await GM_getValue("Ex_LoadInCurrentPage", false)) window.location.href = url;
        else openPage(url, true);
    });
    item.addEventListener("mousedown", event => {
        if (event.button === 1) openPage(url, false);
    });
    return item;
}

async function getFollowList() {
    const response = await fetch("https://www.douyu.com/wgapi/livenc/liveweb/follow/list?sort=1&cid1=0", {
        credentials: "include",
    });
    if (!response.ok) throw new Error("HTTP " + response.status);
    return response.json();
}
