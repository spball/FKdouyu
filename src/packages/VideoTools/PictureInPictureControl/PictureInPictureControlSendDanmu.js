// 弹幕发送事件绑定与接口调用逻辑

// 绑定画中画输入框、发送按钮的键盘与鼠标事件，处理本地即时渲染
function PictureInPictureControl_bindSendEvents(pipWindow, danmakuLayer) {
    const inputField = pipWindow.document.getElementById("pip-input-field");
    const submitBtn = pipWindow.document.getElementById("pip-submit-btn");
    const panel = pipWindow.document.getElementById("input-panel");

    async function doSubmit() {
        const content = inputField.value.trim();
        if (!content) return;

        const toast = pipWindow.document.getElementById("pip-toast");
        const sent = PictureInPictureControl_SendDanmaku(content);
        toast.textContent = sent ? "发送成功" : "发送失败，请检查直播间弹幕输入框";
        toast.classList.add("show");
        clearTimeout(toast._timer);
        toast._timer = setTimeout(() => toast.classList.remove("show"), 2000);

        if (!sent) return;
        inputField.value = "";
        panel.classList.remove("active");
        PictureInPictureControl_renderDanmaku({
            text: content,
            color: 0
        }, pipWindow, danmakuLayer, true);
    }

    inputField.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            doSubmit();
        }
    });

    submitBtn.addEventListener("click", () => {
        doSubmit();
    });
}

function PictureInPictureControl_SendDanmaku(text) {
    const input = document.querySelector(".ChatSend-txt");
    if (!input || !document.querySelector(".ChatSend-button")) return false;
    const previous = getBarrageValue();
    setBarrageValue(text, input);

    const button = document.querySelector(".ChatSend-button");
    if (!button || button.matches(":disabled, [aria-disabled='true']")) {
        setBarrageValue(previous, input);
        return false;
    }
    button.click();
    return true;
}
