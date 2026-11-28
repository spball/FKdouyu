const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const { JSDOM, VirtualConsole } = require("jsdom");

const dist = path.join(__dirname, "..", "dist");
const compact = fs.readFileSync(path.join(dist, "fkdouyu.user.js"), "utf8");
const readable = fs.readFileSync(path.join(dist, "fkdouyu.js"), "utf8");
const room = "https://www.douyu.com/6657";
const rateMarkup = `
    <div class="rate-ec9440">
        <div class="tip-cd016b">
            <div class="tipItem-e17801"><input readonly value="线路 "><ul><li>线路1</li></ul></div>
            <div class="tipItem-e17801"><input readonly value="画质 "><ul></ul></div>
        </div>
        <div class="text-6e175a"><div class="textLabel-429176">蓝光4M</div></div>
    </div>`;
const chatMarkup = `
    <div class="layout-Player-chat">
        <div class="layout-Player-rankAll"><div class="layout-Player-rank"></div></div>
        <div class="Barrage"><div class="Barrage-toolbar"></div>
            <div class="Barrage-main"><ul id="js-barrage-list" class="Barrage-list"></ul></div>
        </div>
        <div class="ChatToolBar"><div class="ChatToolBar__left"></div><div class="ChatBarrageCollect"></div></div>
        <textarea class="ChatSend-txt"></textarea><button class="ChatSend-button"></button>
    </div>`;
const playerMarkup = `
    <div class="room-Player-Box">
        <div id="js-player-dialog"></div>
        <div id="js-player-video-case" class="layout-Player-videoEntity"><video></video></div>
        <div id="js-player-controlbar">
            <div class="left-bfab3b"></div>
            <div class="right-17e251"><div class="volume-07c230"></div>${rateMarkup}</div>
            <ul class="menu-da2a9e"></ul>
        </div>
    </div>
    <div id="js-player-toolbar"><div class="ToolbarGiftArea-container"><div id="js-backpack-enter"></div></div></div>`;

function environment(t, html = "", url = room) {
    const virtualConsole = new VirtualConsole();
    const errors = [];
    const warnings = [];
    virtualConsole.on("jsdomError", error => errors.push(error));
    virtualConsole.on("warn", (...args) => warnings.push(args));
    const dom = new JSDOM(`<!doctype html><title>6657</title><link rel="canonical" href="${room}">${html}`, {
        url, runScripts: "outside-only", virtualConsole, pretendToBeVisual: true,
    });
    const window = dom.window;
    const { document } = window;
    let timerId = 0;
    const intervals = new Map();
    const calls = [];
    const openedTabs = [];
    Object.assign(window, {
        unsafeWindow: window,
        fetch: async (url, options = {}) => {
            calls.push([String(url), options.method || "GET"]);
            return {
                ok: true, status: 200,
                json: async () => ({ error: 1 }),
                text: async () => "",
            };
        },
        WebSocket: class {
            constructor(url) { calls.push([String(url), "WEBSOCKET"]); }
            close() {}
        },
        GM_getValue: (_, fallback) => fallback,
        GM_setValue() {},
        GM_registerMenuCommand() {},
        GM_xmlhttpRequest(options) {
            calls.push([options.url, options.method]);
            options.onerror?.(new Error("Mock unavailable"));
        },
        GM_openInTab(url) { openedTabs.push(url); },
        GM_cookie(_, __, callback) { callback?.([]); },
        setInterval(callback, delay) {
            intervals.set(++timerId, { callback, delay });
            return timerId;
        },
        clearInterval(id) { intervals.delete(id); },
    });
    t.after(async () => {
        await new Promise(resolve => setImmediate(resolve));
        dom.window.close();
    });
    function tick(delay) {
        for (const [id, timer] of [...intervals]) {
            if (intervals.has(id) && (delay === undefined || timer.delay === delay)) timer.callback();
        }
    }
    return { window, document, calls, openedTabs, intervals, errors, warnings, tick };
}

function mountRate(window, host, options) {
    const list = host.querySelector('[value^="画质"]').parentElement.querySelector("ul");
    let opens = 0;
    let clicks = [];
    host.addEventListener("mouseover", () => { opens++; });
    function insert() {
        for (const [text, css] of options) {
            const option = window.document.createElement("li");
            option.textContent = text;
            option.className = css;
            option.addEventListener("click", () => {
                clicks.push(text);
                host.querySelector('[class^="textLabel-"]').textContent = text;
            });
            list.appendChild(option);
        }
    }
    return { insert, list, clicks, get opens() { return opens; } };
}

test("builds two standalone scripts with matching metadata and platform permissions", () => {
    for (const build of [compact, readable]) {
        new vm.Script(build);
        assert.match(build, /^\/\/ ==UserScript==\n\/\/ @name\s+FKdouyu\n/);
        assert.match(build, /@downloadURL\s+none/);
        assert.doesNotMatch(build, /\/\/ @(?:require|resource|updateURL|antifeature)\b/);
        assert.doesNotMatch(build, /hm\.baidu\.com|douyuex\.com|doseeing\.com|shadiao\.app|fz996\.com|jsdelivr\.net|npmmirror\.com/i);
        const connect = Array.from(build.matchAll(/^\/\/ @connect\s+(\S+)/gm), match => match[1]);
        assert.deepEqual(connect, ["douyu.com", "douyucdn.cn", "qq.com", "bilibili.com", "huya.com"]);
    }
    assert.equal(compact.split("// ==/UserScript==")[0], readable.split("// ==/UserScript==")[0]);
});

test("automatic quality opens the native menu, waits for rates and skips the locked rate", t => {
    const { window, document, tick } = environment(t, playerMarkup);
    const native = mountRate(window, document.querySelector(".rate-ec9440"), [
        ["原画1080P60", "locked-foo"], ["蓝光8M", ""], ["蓝光4M", "selected-ab049e"],
    ]);
    window.localStorage.setItem("ExSave_HighestVideoQuality", '{"isHighestVideoQuality":true}');
    window.eval(compact);
    assert.equal(native.opens, 1);
    assert.equal(native.list.children.length, 0);
    tick(250);
    assert.equal(native.opens, 1);
    window.history.replaceState({}, "", "/6657?source=room");
    native.insert();
    tick(250);
    tick(250);
    assert.deepEqual(native.clicks, ["蓝光8M"]);
});

test("automatic quality keeps the current highest rate and cancels after manual disable", t => {
    const { window, document, tick } = environment(t, playerMarkup + chatMarkup);
    window.eval(compact);
    const checkbox = document.querySelector("#extool__highestvideoquality");
    const native = mountRate(window, document.querySelector(".rate-ec9440"), [["原画1080P60", "selected-ab049e"]]);
    checkbox.click();
    native.insert();
    tick(250);
    assert.equal(native.opens, 1);
    assert.deepEqual(native.clicks, []);
    assert.equal(window.localStorage.getItem("ExSave_HighestVideoQuality"), '{"isHighestVideoQuality":true}');

    native.list.replaceChildren();
    checkbox.click();
    checkbox.click();
    checkbox.click();
    native.insert();
    tick(250);
    assert.deepEqual(native.clicks, []);
    assert.equal(window.localStorage.getItem("ExSave_HighestVideoQuality"), '{"isHighestVideoQuality":false}');
});

test("automatic quality abandons the old room after navigation", t => {
    const { window, document, tick } = environment(t, playerMarkup);
    const native = mountRate(window, document.querySelector(".rate-ec9440"), [["原画1080P60", ""]]);
    window.localStorage.setItem("ExSave_HighestVideoQuality", '{"isHighestVideoQuality":true}');
    window.eval(compact);
    window.history.pushState({}, "", "/123");
    native.insert();
    tick(250);
    assert.deepEqual(native.clicks, []);
});

test("toolbar mounts before chat and survives player rebuilds without duplicate controls", async t => {
    const { window, document, tick, errors, warnings } = environment(t, playerMarkup);
    window.eval(compact);
    const toolbar = document.querySelector("#ex-vtoolbar-menu");
    assert.ok(toolbar);
    assert.equal(document.querySelector(".ex-panel"), null);
    document.body.insertAdjacentHTML("beforeend", chatMarkup);
    tick(250);
    const panel = document.querySelector(".ex-panel");
    assert.ok(panel);
    toolbar.querySelector("#vtoolbar-menu-expanel").click();
    assert.equal(panel.style.display, "block");
    assert.equal(document.querySelectorAll("#fkdouyu-styles").length, 1);

    const right = document.querySelector(".right-17e251");
    right.outerHTML = '<div class="right-17e251"></div>';
    const contextMenu = document.querySelector(".menu-da2a9e");
    contextMenu.outerHTML = '<ul class="menu-da2a9e"></ul>';
    tick(1000);
    tick(1000);
    assert.equal(document.querySelector("#ex-vtoolbar-menu"), toolbar);
    assert.equal(document.querySelectorAll("#ex-videospeed").length, 1);
    assert.equal(document.querySelectorAll("#filter__mirror").length, 1);
    assert.equal(document.querySelectorAll(".ex-panel").length, 1);
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(errors, []);
    assert.deepEqual(warnings, []);
});

test("volume wheel controls the active video after playback node replacement", t => {
    const { window, document } = environment(t, playerMarkup + chatMarkup);
    window.eval(compact);
    const control = document.querySelector(".volume-07c230");
    const original = document.querySelector("video");
    original.outerHTML = "<video></video>";
    const video = document.querySelector("video");
    video.volume = 0.5;
    control.dispatchEvent(new window.WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: -1 }));
    assert.equal(video.volume, 0.55);
    assert.equal(original.volume, 1);
});

test("automatic barrage color waits for the panel and honors cancel on a match room", t => {
    const { window, document, tick } = environment(t, playerMarkup + chatMarkup, "https://www.douyu.com/topic/match");
    document.querySelector(".layout-Player-chat").insertAdjacentHTML("beforeend", '<button class="MatchSystemFansBarrageSwitcher"></button>');
    const button = document.querySelector(".MatchSystemFansBarrageSwitcher");
    let opened = 0;
    button.addEventListener("click", () => { opened++; });
    window.localStorage.setItem("ExSave_AutoBarrageColor", '{"isAutoBarrageColor":true}');
    window.eval(compact);
    tick(500);
    assert.equal(opened, 1);
    const checkbox = document.querySelector("#extool__autobarragecolor");
    checkbox.click();
    button.insertAdjacentHTML("afterend", `
        <button id="low" class="MatchSystemFansBarrageColor-item"></button>
        <button id="high" class="MatchSystemFansBarrageColor-item"></button>
        <button id="locked" class="MatchSystemFansBarrageColor-item is-lock"></button>`);
    const clicked = [];
    for (const node of document.querySelectorAll(".MatchSystemFansBarrageColor-item")) {
        node.addEventListener("click", () => clicked.push(node.id));
    }
    tick(500);
    assert.deepEqual(clicked, []);
    checkbox.click();
    tick(500);
    assert.deepEqual(clicked, ["high"]);
});

test("room times update from Douyu when the watch-time request fails", async t => {
    const { window, document } = environment(t, playerMarkup + chatMarkup);
    const calls = [];
    window.fetch = async url => {
        calls.push(String(url));
        if (String(url).startsWith("/swf_api/h5room/")) {
            return { json: async () => ({ data: { show_time: Math.floor(Date.now() / 1000) - 70, show_status: 1 } }) };
        }
        throw new Error("Mock response unavailable");
    };
    window.eval(compact);
    await new Promise(resolve => setImmediate(resolve));
    const live = document.querySelector("#real-audience__time");
    const watched = document.querySelector("#real-audience__watchtime");
    assert.match(live.textContent, /^已播 1分1\d秒$/);
    assert.equal(live.hidden, false);
    assert.equal(watched.hidden, true);
    assert.deepEqual(calls.sort(), ["/japi/interactnc/web/fsjk/getCardTaskInfo?rid=6657", "/swf_api/h5room/6657"]);
});

test("bundled libraries initialize in browser scope and export a workbook locally", t => {
    const { window } = environment(t, "", "https://passport.douyu.com/");
    const end = readable.lastIndexOf("})();");
    const probe = `window.bundled = { flvjs, GIF, THREE, XLSX, DOMPurify, gifWorkerSource };\n`;
    window.eval(readable.slice(0, end) + probe + readable.slice(end));
    const { flvjs, GIF, THREE, XLSX, DOMPurify, gifWorkerSource } = window.bundled;
    assert.equal(typeof flvjs.createPlayer, "function");
    assert.equal(typeof GIF, "function");
    assert.equal(typeof THREE.WebGLRenderer, "function");
    assert.doesNotThrow(() => new vm.Script(gifWorkerSource));
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([["弹幕"]]), "弹幕");
    const buffer = XLSX.write(book, { type: "array", bookType: "xlsx" });
    assert.equal(Buffer.from(buffer).subarray(0, 2).toString(), "PK");
    assert.equal(DOMPurify.sanitize('<img src="example.png" onerror="x()"><b>弹幕</b>'),
        '<img src="example.png"><b>弹幕</b>');
    for (const key of ["flvjs", "GIF", "THREE", "XLSX", "DOMPurify"]) assert.equal(window[key], undefined);
});

test("existing local collections survive an API failure and save a full-cloud reply once", t => {
    const { window } = environment(t, playerMarkup + chatMarkup);
    class MockRequest {
        constructor(url, reply) {
            this.responseURL = url;
            this.reply = reply;
            this.readyState = 0;
        }
        send() { this.readyState = 4; }
        get responseText() { return JSON.stringify(this.reply); }
    }
    window.XMLHttpRequest = MockRequest;
    window.localStorage.setItem("ExSave_DanmakuCollect", '[{"id":123,"content":"旧收藏"}]');
    window.eval(compact);

    const query = new MockRequest("https://www.douyu.com/bulletscreen/query", { error: 0, data: { list: [] } });
    query.send();
    assert.equal(JSON.parse(query.responseText).data.list[0].content, "旧收藏");

    const loginError = new MockRequest("https://www.douyu.com/bulletscreen/add", { error: 1, msg: "请先登录" });
    loginError.send('{"content":"未保存"}');
    assert.equal(JSON.parse(loginError.responseText).msg, "请先登录");

    const full = new MockRequest("https://www.douyu.com/bulletscreen/add", { error: 2, msg: "收藏达到上限" });
    full.send('{"content":"新增收藏"}');
    assert.equal(JSON.parse(full.responseText).msg, "云收藏已满，已保存到本地");
    assert.equal(JSON.parse(full.responseText).msg, "云收藏已满，已保存到本地");
    const collection = JSON.parse(window.localStorage.getItem("ExSave_DanmakuCollect"));
    assert.deepEqual(collection.map(item => item.content), ["新增收藏", "旧收藏"]);
});

test("video download waits for the delayed toolbar shadow root", t => {
    const { window, document, tick } = environment(t, "", "https://v.douyu.com/show/video-test");
    window.$DATA = { ROOM: { vid: "video-test" } };
    window.eval(compact);
    tick(250);
    const toolbar = document.createElement("demand-video-toolbar");
    document.body.appendChild(toolbar);
    const shadow = toolbar.attachShadow({ mode: "open" });
    shadow.innerHTML = '<ul class="ToolBar-positiveUl"></ul><share-hover hashid="video-test"></share-hover>';
    tick(250);
    tick(250);
    assert.equal(shadow.querySelectorAll("#btn-download").length, 1);
    assert.ok(shadow.querySelector("#download__barrageass"));
});

test("account iframe uses the current cookie API and completes when there are no cookies", t => {
    const domain = encodeURIComponent(room);
    const { window } = environment(t, "", "https://msg.douyu.com/web/index.html?exClean&domain=" + domain);
    const received = [];
    Object.defineProperty(window.document, "referrer", { value: room });
    Object.defineProperty(window, "parent", { value: { postMessage: (...args) => received.push(args) } });
    window.GM_cookie = {
        list(details, callback) {
            assert.equal(details.path, "/");
            callback([]);
        },
        delete() { assert.fail("empty cookie list"); },
    };
    window.eval(compact);
    assert.deepEqual(received, [["msgCleanOver", "https://www.douyu.com"]]);
});

test("top-level account links and unexpected parent origins cannot run cookie commands", t => {
    const domain = encodeURIComponent(room);
    const url = "https://passport.douyu.com/index/error/show404?exid=chun&cmd=clean&uid=null&domain=";
    const direct = environment(t, "", url + domain);
    direct.window.GM_cookie = { list() { assert.fail("top-level cookie command"); } };
    direct.window.eval(compact);
    const wrongParent = environment(t, "", url + encodeURIComponent("https://example.org/"));
    Object.defineProperty(wrongParent.window, "parent", {
        value: { postMessage() { assert.fail("unexpected parent"); } },
    });
    wrongParent.window.GM_cookie = { list() { assert.fail("unexpected parent cookie command"); } };
    wrongParent.window.eval(compact);
});

test("renewal distributes backpack gifts across valid rooms with mocked requests", async t => {
    const { window, document } = environment(t, playerMarkup + chatMarkup);
    const urls = [];
    const writes = [];
    window.fetch = async (url, options = {}) => {
        urls.push(url);
        if (url.includes("backpack")) {
            return { json: async () => ({ data: { list: [{ id: 268, count: 9 }] } }) };
        }
        if (url.includes("getFansBadgeList")) {
            return { ok: true, text: async () => `
              <div class="fans-badge-list">
                 <span data-fans-room="123"></span><span data-fans-room="123"></span>
                 <span data-fans-room="456"></span><span data-fans-room="invalid"></span>
              </div>` };
        }
        assert.equal(options.method, "POST");
        const data = new URLSearchParams(options.body);
        writes.push([data.get("roomId"), data.get("propCount")]);
        return { json: async () => ({ msg: "success" }) };
    };
    window.eval(compact);
    function confirmRenewal() {
        document.querySelector(".fans-continue").click();
        const dialog = document.querySelector(".postbird-box-container.active");
        dialog.querySelector(".postbird-prompt-input").value = "0";
        dialog.querySelector(".btn-footer-ok").click();
    }
    confirmRenewal();
    confirmRenewal();
    for (let attempt = 0; writes.length < 2 && attempt < 30; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 25));
    }
    assert.deepEqual(writes, [["123", "4"], ["456", "4"]]);
    assert.equal(urls.filter(url => url.includes("backpack")).length, 1);
});


test("the current Douyu PiP icon offers both modes and rebinds after a controlbar rebuild", async t => {
    const { window, document, tick } = environment(t, playerMarkup);
    const nativeIcon = '<div class="icon-7e38e8"></div>';
    document.querySelector(".right-17e251").insertAdjacentHTML("beforeend", nativeIcon);
    window.eval(compact);
    const panel = document.querySelector("#ex-pip-menu-panel");
    let icon = document.querySelector(".icon-7e38e8");
    icon.dispatchEvent(new window.MouseEvent("mouseenter"));
    assert.ok(panel.classList.contains("is-visible"));
    icon.insertAdjacentHTML("afterend", '<div class="tooltip-c7ea3d">开启画中画</div>');
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(document.querySelector(".tooltip-c7ea3d").style.display, "none");

    let nativeClicks = 0;
    icon.addEventListener("click", () => { nativeClicks++; });
    panel.querySelector('[data-ex-pip-mode="native"]').click();
    assert.equal(nativeClicks, 1);

    document.querySelector("#js-player-controlbar").outerHTML =
        '<div id="js-player-controlbar"><div class="right-17e251">' + nativeIcon + '</div></div>';
    tick(1000);
    icon = document.querySelector(".icon-7e38e8");
    icon.dispatchEvent(new window.MouseEvent("mouseenter"));
    assert.ok(panel.classList.contains("is-visible"));
    assert.equal(icon.dataset.exPipBound, "1");
});

function mockPipWindow(t) {
    const dom = new JSDOM("<!doctype html>", { pretendToBeVisual: true });
    const window = dom.window;
    const close = window.close.bind(window);
    let closed = false;
    let closeCount = 0;
    let playbackCount = 0;
    window.HTMLMediaElement.prototype.play = () => {
        playbackCount++;
        return Promise.resolve();
    };
    window.HTMLMediaElement.prototype.pause = () => {};
    window.focus = () => {};
    Object.defineProperty(window, "closed", { get: () => closed });
    window.close = () => {
        if (closed) return;
        closed = true;
        closeCount++;
        window.dispatchEvent(new window.Event("pagehide"));
    };
    t.after(close);
    return { window, get playbackCount() { return playbackCount; }, get closeCount() { return closeCount; } };
}

test("enhanced PiP opens from the page API, captures the active video and cleans up on close", async t => {
    const { window, document } = environment(t, playerMarkup);
    const video = document.querySelector("#js-player-video-case video");
    assert.equal(video.id, "");
    video.style.setProperty("opacity", "0.6", "important");
    const wrapper = video.parentElement;
    wrapper.style.display = "flex";
    window.localStorage.setItem("ExSave_PipSet", '{"lowPowerMode":true}');
    const pip = mockPipWindow(t);
    let requests = 0;
    let stopped = 0;
    const stream = { getTracks: () => [{ stop() { stopped++; } }] };
    video.captureStream = () => stream;
    const api = {
        async requestWindow() {
            assert.equal(this, api);
            requests++;
            return pip.window;
        },
    };
    window.unsafeWindow = { XMLHttpRequest: window.XMLHttpRequest, documentPictureInPicture: api };
    window.eval(compact);

    const button = document.querySelector("#vtoolbar-menu-enhanced-pip");
    button.click();
    button.click();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(requests, 1);
    assert.equal(window.__pip_window__, pip.window);
    assert.equal(window.__pip_is_active__, true);
    const player = pip.window.document.querySelector("#pip-video");
    assert.equal(player.srcObject, stream);
    assert.ok(pip.window.document.querySelector("#danmaku"));
    assert.equal(wrapper.style.display, "flex");
    assert.equal(wrapper.style.opacity, "0");
    assert.equal(video.style.opacity, "0.01");

    pip.window.close();
    assert.equal(window.__pip_window__, null);
    assert.equal(stopped, 1);
    assert.equal(player.srcObject, null);
    assert.equal(wrapper.style.opacity, "");
    assert.equal(wrapper.style.display, "flex");
    assert.equal(video.style.opacity, "0.6");
    assert.equal(video.style.getPropertyPriority("opacity"), "important");
    assert.equal(pip.playbackCount, 1);
});

test("a failed capture closes the PiP window and allows another attempt", async t => {
    const { window, document } = environment(t, playerMarkup);
    const video = document.querySelector("video");
    video.captureStream = () => { throw new Error("Capture failed"); };
    const windows = [mockPipWindow(t), mockPipWindow(t)];
    let requests = 0;
    window.documentPictureInPicture = { requestWindow: async () => windows[requests++].window };
    window.eval(compact);

    const button = document.querySelector("#vtoolbar-menu-enhanced-pip");
    button.click();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(windows[0].closeCount, 1);
    assert.equal(window.__pip_window__, null);
    assert.match(document.querySelector(".noticejs-content").textContent, /无法开启画中画/);
    assert.equal(video.style.opacity, "");

    video.captureStream = () => ({ getTracks: () => [] });
    button.click();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(window.__pip_window__, windows[1].window);
    windows[1].window.close();
});


test("reloading PiP switches to a replacement player only after capturing it", async t => {
    const { window, document } = environment(t, playerMarkup);
    const pip = mockPipWindow(t);
    let oldStopped = 0;
    let newStopped = 0;
    const oldStream = { getTracks: () => [{ stop() { oldStopped++; } }] };
    const newStream = { getTracks: () => [{ stop() { newStopped++; } }] };
    const oldVideo = document.querySelector("video");
    oldVideo.captureStream = () => oldStream;
    window.focus = () => {};
    window.documentPictureInPicture = { requestWindow: async () => pip.window };
    window.eval(compact);
    document.querySelector("#vtoolbar-menu-enhanced-pip").click();
    await new Promise(resolve => setImmediate(resolve));

    const newVideo = document.createElement("video");
    newVideo.play = () => Promise.resolve();
    newVideo.pause = () => {};
    newVideo.requestVideoFrameCallback = callback => window.queueMicrotask(callback);
    newVideo.captureStream = () => { throw new Error("New video is still loading"); };
    oldVideo.replaceWith(newVideo);
    const pipVideo = pip.window.document.querySelector("#pip-video");
    const reload = pip.window.document.querySelector("#pip-reload");
    reload.click();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(pipVideo.srcObject, oldStream);
    assert.equal(oldStopped, 0);

    newVideo.captureStream = () => newStream;
    reload.click();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(pipVideo.srcObject, newStream);
    assert.equal(oldVideo.style.opacity, "");
    assert.equal(newVideo.style.opacity, "0.01");
    assert.equal(oldStopped, 1);
    pip.window.close();
    assert.equal(newStopped, 1);
    assert.equal(newVideo.style.opacity, "");
});


test("gift mode collapses the backdrop, keeps controls available, and survives a redraw", t => {
    const markup = playerMarkup.replace('<ul class="menu-da2a9e"></ul>', "")
        .replace('<div id="js-player-toolbar">', '<div class="interactive__8Ht4-" style="background-color:white;height:108px"><div id="js-player-toolbar">')
        + "</div>";
    const { window, document, tick } = environment(t, markup);
    window.localStorage.setItem("ExSave_Refresh", '{"barrage":{"status":true},"barrageFrame":{"status":true}}');
    const shell = document.querySelector(".interactive__8Ht4-");
    const video = document.getElementById("js-player-video-case");
    const controlbar = document.getElementById("js-player-controlbar");
    const originalZIndex = window.getComputedStyle(video).zIndex;
    window.eval(compact);
    const toggle = document.querySelector("#refresh-video3");

    toggle.click();
    assert.equal(window.getComputedStyle(shell).display, "none");
    assert.equal(window.getComputedStyle(toggle).pointerEvents, "auto");
    assert.equal(window.getComputedStyle(video).zIndex, originalZIndex);
    assert.notEqual(window.getComputedStyle(controlbar).display, "none");
    assert.equal(shell.style.height, "108px");
    assert.ok(video.classList.contains("fkdouyu-video-expanded"));
    assert.deepEqual(JSON.parse(window.localStorage.getItem("ExSave_Refresh")), {
        barrage: { status: true }, barrageFrame: { status: true }, video: { status: true },
    });

    shell.outerHTML = '<div class="interactive__latest" style="height:64px"><div id="js-player-toolbar"></div></div>';
    controlbar.insertAdjacentHTML("beforeend", '<ul class="menu-da2a9e"></ul>');
    tick(1000);
    const newShell = document.querySelector(".interactive__latest");
    assert.equal(window.getComputedStyle(newShell).display, "none");
    const menu = document.querySelector("#refresh-video");
    assert.match(menu.textContent, /^✓/);
    menu.click();
    assert.notEqual(window.getComputedStyle(newShell).display, "none");
    assert.equal(newShell.style.height, "64px");
    assert.equal(video.classList.contains("fkdouyu-video-expanded"), false);
});

test("the closed FKdouyu panel is moved out of the hidden gift bar and can return", t => {
    const markup = playerMarkup.replace('<div class="ToolbarGiftArea-container">', '<div class="PlayerToolbar-ContentRow">');
    const { window, document } = environment(t, markup + chatMarkup);
    window.eval(compact);
    const giftBar = document.getElementById("js-player-toolbar");
    const panel = document.querySelector(".ex-panel");
    const toggle = document.querySelector("#refresh-video3");
    assert.equal(giftBar.contains(panel), true);

    toggle.click();
    assert.equal(giftBar.contains(panel), false);
    document.querySelector("#vtoolbar-menu-expanel").click();
    assert.equal(panel.style.display, "block");
    assert.equal(window.getComputedStyle(panel).position, "fixed");

    toggle.click();
    assert.equal(giftBar.contains(panel), true);
    assert.equal(window.getComputedStyle(panel).position, "absolute");
    assert.equal(panel.style.bottom, "76px");
});

test("a stored gift mode never hides a shared player ancestor and can be disabled without gifts", t => {
    const { window, document, tick } = environment(t, '<div class="interactive__shared">' + playerMarkup + '</div>');
    const shared = document.querySelector(".interactive__shared");
    const toolbar = document.getElementById("js-player-toolbar");
    window.localStorage.setItem("ExSave_Refresh", '{"video":{"status":true},"barrage":{"status":true}}');
    window.eval(compact);
    assert.notEqual(window.getComputedStyle(shared).display, "none");
    assert.equal(window.getComputedStyle(toolbar).display, "none");

    toolbar.remove();
    tick(1000);
    const toggle = document.querySelector("#refresh-video3");
    assert.equal(window.getComputedStyle(toggle).pointerEvents, "auto");
    toggle.click();
    assert.deepEqual(JSON.parse(window.localStorage.getItem("ExSave_Refresh")), {
        video: { status: false }, barrage: { status: true },
    });
});

test("follow list waits for a lazy dropdown and keeps the native list during requests", async t => {
    const { window, document, tick } = environment(t, playerMarkup + '<div class="Follow"></div>');
    let finish;
    let requests = 0;
    window.fetch = () => {
        requests++;
        return new Promise(resolve => { finish = resolve; });
    };
    window.eval(compact);
    tick(1000);
    const follow = document.querySelector(".Follow");
    follow.innerHTML = '<div class="Header-follow-content"><div class="Header-follow-tab is-active">全部关注</div>' +
        '<div class="Header-follow-listWrap"><div class="Header-follow-listBox">原列表</div></div></div>';
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(requests, 1);
    const original = follow.querySelector(".Header-follow-listBox");
    assert.equal(original.style.display, "");
    finish({ ok: true, json: async () => ({ error: 0, data: { list: [{
        show_status: 1, videoLoop: 0, room_id: 6657, room_name: "直播房间", nickname: "主播", show_time: 1,
    }] } }) });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(original.style.display, "none");
    assert.equal(follow.querySelectorAll(".ExFollowListItem").length, 1);
    follow.querySelector(".Header-follow-tab").textContent = "特别关注";
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(original.style.display, "");
    assert.equal(follow.querySelectorAll(".ExFollowListItem").length, 0);
});

test("a failed follow request leaves the site's current list usable", async t => {
    const { window, document } = environment(t, playerMarkup + '<div class="Follow">' +
        '<div class="Header-follow-listWrap"><div class="Header-follow-listBox">原列表</div></div></div>');
    window.fetch = async () => { throw new Error("offline"); };
    window.eval(compact);
    await new Promise(resolve => setImmediate(resolve));
    const original = document.querySelector(".Header-follow-listBox");
    assert.equal(original.style.display, "");
    assert.equal(document.querySelector("#refreshFollowList"), null);
});

test("PiP sends via the native input event and preserves the draft if the room input is missing", async t => {
    const inputMarkup = chatMarkup.replace('<textarea class="ChatSend-txt"></textarea>',
        '<div class="ChatSend-txt" contenteditable="plaintext-only"></div>');
    const { window, document } = environment(t, playerMarkup + inputMarkup);
    const pip = mockPipWindow(t);
    window.documentPictureInPicture = { requestWindow: async () => pip.window };
    document.querySelector("video").captureStream = () => ({ getTracks: () => [] });
    window.eval(compact);
    document.querySelector("#vtoolbar-menu-enhanced-pip").click();
    await new Promise(resolve => setImmediate(resolve));
    const input = document.querySelector(".ChatSend-txt");
    const draft = pip.window.document.querySelector("#pip-input-field");
    const send = pip.window.document.querySelector("#pip-submit-btn");
    const steps = [];
    const mainSend = document.querySelector(".ChatSend-button");
    mainSend.disabled = true;
    input.addEventListener("input", () => {
        steps.push(["input", input.textContent]);
        mainSend.disabled = false;
    });
    mainSend.addEventListener("click", () => steps.push(["submit", input.textContent]));
    draft.value = "测试弹幕";
    send.click();
    assert.deepEqual(steps, [["input", "测试弹幕"], ["submit", "测试弹幕"]]);
    assert.equal(draft.value, "");

    input.remove();
    draft.value = "保留草稿";
    send.click();
    assert.equal(draft.value, "保留草稿");
    assert.match(pip.window.document.querySelector("#pip-toast").textContent, /发送失败/);
    assert.equal(steps.length, 2);
    pip.window.close();
});

test("an unavailable player script enhancement leaves the original script in its original position", t => {
    const { window, document } = environment(t, playerMarkup);
    let request;
    window.GM_xmlhttpRequest = options => { request = options; };
    window.eval(compact);
    const parent = document.createElement("div");
    const reference = document.createElement("span");
    parent.appendChild(reference);
    const original = document.createElement("script");
    original.src = "https://www.douyu.com/firstqueue/main.js";
    parent.insertBefore(original, reference);
    assert.equal(parent.firstChild, reference);
    assert.equal(typeof request.ontimeout, "function");
    request.ontimeout();
    request.onerror();
    assert.equal(parent.firstChild, original);
    assert.equal(original.nextSibling, reference);
    assert.equal(parent.childNodes.length, 2);
});

test("backpack stats preserve the native controls when gifts arrive before their nodes", async t => {
    const panel = '<div class="BackpackExpandPanel"><div class="BackpackExpandPanel-backpackHeader">' +
        '<button id="native-backpack-control">关闭</button></div></div>';
    const { window, document } = environment(t, playerMarkup + chatMarkup + panel);
    const native = document.querySelector("#native-backpack-control");
    let nativeClicks = 0;
    native.addEventListener("click", () => { nativeClicks++; });
    window.fetch = async url => ({ ok: true, json: async () => url.includes("/backpack/") ? {
        data: { list: [{ id: 268, count: 2, isValuable: 1, price: 100, intimate: 3, expiry: 4 }] },
    } : ({ error: 1 }) });
    window.eval(compact);
    document.querySelector("#js-backpack-enter").click();
    await new Promise(resolve => setTimeout(resolve, 550));
    assert.equal(document.querySelector("#native-backpack-control"), native);
    assert.match(document.querySelector(".fkdouyu-bag-summary").textContent, /￥2\.00/);
    native.click();
    assert.equal(nativeClicks, 1);
});
