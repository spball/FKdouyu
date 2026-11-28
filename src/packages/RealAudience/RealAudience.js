let nobleCount = "";
let roomStart = null;
let watchedSeconds = null;

function formatNobleCount(vn) {
	const n = Number(vn);
	if (isNaN(n)) return vn;
	if (n >= 10000) {
		const wan = n / 10000;
		if (Number.isInteger(wan)) return wan + "万";
		return parseFloat(wan.toFixed(1)) + "万";
	}
	return String(n);
}

function initPkg_RealAudience() {
    const host = getValidDom([".layout-Player-announce", ".layout-Player-rankAll"]);
    if (!host || document.querySelector(".real-audience")) return;

    const panel = document.createElement("div");
    panel.className = "real-audience";
    panel.innerHTML = `
        <span id="real-audience__noble-wrap" title="贵宾数" hidden><svg t="1779268394045" class="icon" viewBox="0 0 1170 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="5245" width="16" height="16"><path d="M270.579175 30.138897S391.031549-36.125391 427.208548 36.176998c36.125391 18.062695 114.46588 463.798407 132.528575 548.176999 18.062695 90.365084 60.226187 120.452374 84.326983 84.326983s114.46588-126.490475 174.692068-265.057152-18.062695-156.629372-42.163492-150.591271c-24.100796 6.038101-150.591271 12.024594-108.427779-42.163491 48.201593-54.188086 156.629372-150.591271 186.716661-162.615866 54.188086-36.125391 138.566677-84.326983 210.817458-6.038101 42.163492 30.138897 144.55317 150.591271 48.201593 319.245238-96.403185 174.692067-475.874609 614.389678-475.87461 614.389678s-138.566677 90.365084-192.754762 0c-54.188086-84.326983-240.956355-554.163492-246.994456-614.389678 0-60.226187-18.062695-72.302389-48.201593-60.226187-30.138897 18.062695-90.365084 102.389678-96.403185 78.288882-5.986493-24.100796-60.174579-60.277795-24.049189-114.465881 30.138897-48.201593 216.855559-216.855559 240.956355-234.918254z" fill="#CCB88F" p-id="5246"></path></svg>
            <span id="real-audience__noble"></span>
        </span>
        <span id="real-audience__time" hidden></span>
        <span id="real-audience__watchtime" hidden></span>
    `;
    host.prepend(panel);
    renderNobleCount();
    updateRoomTimes();
    setInterval(updateRoomTimes, 150_000);
    setInterval(() => {
        renderRoomTimes();
        const live = document.getElementById("real-audience__time");
        const watched = document.getElementById("real-audience__watchtime");
        if (live && watched && roomStart !== null && watchedSeconds !== null) {
            live.hidden = !live.hidden;
            watched.hidden = !live.hidden;
        }
    }, 5_000);
    setAvatarVideo();
}

async function updateRoomTimes() {
    if (!rid) return;
    await Promise.allSettled([
        fetch("/swf_api/h5room/" + rid).then(response => response.json()).then(({data}) => {
            if (!data) return;
            const start = Number(data.show_time);
            roomStart = Number(data.show_status) === 2 ? 0 : (start > 1428 ? start : null);
            renderRoomTimes();
        }),
        fetch("/japi/interactnc/web/fsjk/getCardTaskInfo?rid=" + rid)
            .then(response => response.json()).then(({error, data}) => {
                const watched = Number(data?.todayWatch);
                watchedSeconds = error === 0 && Number.isFinite(watched) ? watched : null;
                renderRoomTimes();
            }),
    ]);
}

function renderRoomTimes() {
    const live = document.getElementById("real-audience__time");
    const watched = document.getElementById("real-audience__watchtime");
    if (!live || !watched) return;
    if (roomStart !== null) {
        const elapsed = roomStart ? Math.max(0, Math.floor(Date.now() / 1000) - roomStart) : 0;
        live.textContent = "已播 " + formatSeconds(elapsed);
        live.title = roomStart ? dateFormat("yyyy年MM月dd日hh时mm分ss秒", new Date(roomStart * 1000)) : "";
    }
    if (watchedSeconds !== null) watched.textContent = "已观看 " + formatSeconds(watchedSeconds);
    if (roomStart === null || watchedSeconds === null || (live.hidden && watched.hidden)) {
        live.hidden = roomStart === null;
        watched.hidden = roomStart !== null || watchedSeconds === null;
    }
}

function setAvatarVideo() {
    const home = document.querySelector(".VideoEntry-tabItem > a");
    const avatar = document.querySelector(".Title-anchorPicBack");
    if (!home || !avatar) return;

    const original = document.querySelector(".Title-anchorPic-bottom");
    const menu = original || document.createElement("div");
    if (!original) {
        menu.className = "Title-anchorPic-bottom";
        avatar.prepend(menu);
    }
    const options = [
        ["投稿", () => openPage(home.href + "?type=video", true)],
        ["回看", () => openPage(home.href + "?type=liveReplay", true)],
        ["打开鱼吧", async () => {
            try {
                const result = await getBindYuba(rid);
                if (result.data?.group_url) openPage(result.data.group_url, true);
            } catch (error) {
                console.warn("[FKdouyu] 鱼吧地址加载失败", error);
            }
        }],
    ];
    for (const [label, action] of options) {
        const item = document.createElement("div");
        item.className = "Title-anchorPic-bottomItem";
        const text = document.createElement("span");
        text.textContent = label;
        item.appendChild(text);
        item.addEventListener("click", action);
        menu.appendChild(item);
    }
    menu.style.display = "none";
    menu.style.height = "66px";
    avatar.addEventListener("mouseenter", () => { menu.style.display = "block"; });
    avatar.addEventListener("mouseleave", () => { menu.style.display = "none"; });
    const videoEntry = document.querySelector(".VideoEntry");
    if (videoEntry) videoEntry.style.display = "none";
}

function getBindYuba(rid) {
  return new Promise((resolve, reject) => {
    fetch("https://www.douyu.com/wgapi/yubanc/api/group/getBindGroup?room_id=" + rid)
      .then((response) => response.json())
      .then((data) => {
        resolve(data);
      })
      .catch((error) => {
        reject(error);
      });
  });
}

function initPkg_RealAudience_Handle(message) {
    if (getType(message) !== "oni") return;
    const count = getStrMiddle(message, "vn@=", "/");
    if (!count) return;
    nobleCount = count;
    renderNobleCount();
}

function renderNobleCount() {
    const count = document.getElementById("real-audience__noble");
    if (!count || nobleCount === "") return;
    count.textContent = formatNobleCount(nobleCount);
    count.parentElement.hidden = false;
}
