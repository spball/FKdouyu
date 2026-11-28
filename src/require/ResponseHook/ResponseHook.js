const responseHookCallbacks = [];
const hookedRequests = new WeakMap();

function initResponseHook() {
    const prototype = unsafeWindow.XMLHttpRequest.prototype;
    const send = prototype.send;
    const original = Object.getOwnPropertyDescriptor(prototype, "responseText");

    prototype.send = function(body) {
        hookedRequests.set(this, { body, processed: false });
        return send.call(this, body);
    };

    Object.defineProperty(prototype, "responseText", {
        ...original,
        get() {
            const request = hookedRequests.get(this);
            if (request?.processed) return request.text;
            const originalText = original.get.call(this);
            if (!request || this.readyState !== 4 || !originalText || !this.responseURL) {
                return originalText;
            }

            request.text = originalText;
            request.processed = true;
            for (const callback of responseHookCallbacks) {
                try {
                    const text = callback(this.responseURL, request.text, request.body);
                    if (typeof text === "string") request.text = text;
                } catch (error) {
                    console.warn("[FKdouyu] 处理接口响应失败", error);
                }
            }
            return request.text;
        },
    });
}

function responseHook(callback) {
    responseHookCallbacks.push(callback);
}
