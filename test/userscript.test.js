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
