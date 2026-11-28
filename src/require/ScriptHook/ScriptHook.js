/**
 * 拦截并修改特定 Script 标签的内容
 * 数组结构：
 * [
 *  { url: "", callback: (content: string) => string },
 *  { inline: true, callback: (content: string) => string }
 * ]
 * 支持多个 callback，会按注册顺序依次执行，前一个 callback 的输出作为下一个 callback 的输入
 */
let scriptHookCallbackList = [];

function applyInlineScriptHooks(node) {
  if (node.tagName !== "SCRIPT" || node.src || !node.textContent) {
    return node;
  }

  const inlineCallbacks = scriptHookCallbackList.filter((item) => item.inline);
  if (inlineCallbacks.length === 0) {
    return node;
  }

  let content = node.textContent;
  for (let i = 0; i < inlineCallbacks.length; i++) {
    content = inlineCallbacks[i].callback(content);
  }

  if (content !== node.textContent) {
    node.textContent = content;
  }

  return node;
}

function handleExternalScript(node, insert) {
  if (node.integrity) return false;
  const src = node.src;
  const callbacks = [];

  for (let k = 0; k < scriptHookCallbackList.length; k++) {
    const item = scriptHookCallbackList[k];
    if (!item.inline && src.includes(item.url)) {
      callbacks.push(item);
    }
  }

  if (callbacks.length === 0) {
    return false;
  }

  fetchAndReplace(node, callbacks, insert);
  return true;
}

function initScriptHook() {
  const originalAppendChild = Node.prototype.appendChild;
  const originalInsertBefore = Node.prototype.insertBefore;

  Node.prototype.appendChild = function (node) {
    if (node.tagName === "SCRIPT") {
      if (node.src && handleExternalScript(node, script => originalAppendChild.call(this, script))) {
        return document.createDocumentFragment();
      }
      node = applyInlineScriptHooks(node);
    }

    return originalAppendChild.call(this, node);
  };

  Node.prototype.insertBefore = function (node, referenceNode) {
    if (node.tagName === "SCRIPT") {
      if (node.src && handleExternalScript(node, script => {
        const reference = referenceNode?.parentNode === this ? referenceNode : null;
        return originalInsertBefore.call(this, script, reference);
      })) {
        return document.createDocumentFragment();
      }
      node = applyInlineScriptHooks(node);
    }

    return originalInsertBefore.call(this, node, referenceNode);
  };
}

function fetchAndReplace(node, callbacks, insert) {
  let completed = false;
  function finish(script) {
    if (completed) return;
    completed = true;
    insert(script);
  }

  try {
    GM_xmlhttpRequest({
      method: "GET",
      url: node.src,
      timeout: 5000,
      onload(response) {
        if (response.status < 200 || response.status >= 300 || !response.responseText) {
          finish(node);
          return;
        }

        let content;
        try {
          content = callbacks.reduce((source, { callback }) => callback(source), response.responseText);
        } catch (error) {
          console.warn("[FKdouyu] 无法处理播放器脚本", error);
          finish(node);
          return;
        }
        if (typeof content !== "string" || content === response.responseText) {
          finish(node);
          return;
        }

        const replacement = node.cloneNode(false);
        replacement.removeAttribute("src");
        if (node.nonce) replacement.nonce = node.nonce;
        replacement.textContent = content;
        finish(replacement);
      },
      onerror: () => finish(node),
      ontimeout: () => finish(node),
      onabort: () => finish(node),
    });
  } catch (error) {
    if (completed) throw error;
    finish(node);
  }
}

function scriptHook(callback) {
  scriptHookCallbackList.push(callback);
}
