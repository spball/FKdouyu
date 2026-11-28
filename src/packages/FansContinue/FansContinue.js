function initPkg_FansContinue() {
  initPkg_FansContinue_Dom();
  initPkg_FansContinue_Func();
}

function initPkg_FansContinue_Dom() {
  FansContinue_insertIcon();
}
function FansContinue_insertIcon() {
  let a = document.createElement("div");
  a.className = "fans-continue";
  a.innerHTML =
    '<a class="ex-panel__icon" title="一键续牌"><span class="fkdouyu-renew-badge" aria-hidden="true">↻</span><i id="fans-continue__tip" class="ex-panel__tip"></i></a>';

  let b = document.getElementsByClassName("ex-panel__wrap")[0];
  b.insertBefore(a, b.childNodes[0]);
}

function initPkg_FansContinue_Func() {
  document.getElementsByClassName("fans-continue")[0].addEventListener("click", function () {
    const saved = localStorage.getItem("ExSave_FansContinue");
    const defValue = saved != null ? saved : "1";
    PostbirdAlertBox.prompt({
      title: "每个直播间赠送几根荧光棒？(输入0则平均赠送)",
      okBtn: "确定",
      cancelBtn: "取消",
      defaultValue: defValue,
      contentColor: "rgb(51,51,51)",
      onConfirm: function (res) {
        if (res == null) return;
        let sendNum = Number(res);
        if (!Number.isSafeInteger(sendNum) || sendNum < 0) return;
        localStorage.setItem("ExSave_FansContinue", String(res));
        FansContinue_startSend(sendNum);
      },
      onCancel: function () {}
    });
  });
}

let fansContinueInProgress = false;

function FansContinue_startSend(sendNum) {
  if (fansContinueInProgress) return;
  fansContinueInProgress = true;
  getBagGifts(rid, async (result) => {
    try {
      const gifts = result?.data?.list;
      if (!gifts?.length) {
        showMessage("背包礼物为空", "error");
        return;
      }

      const gift = gifts.find(item => [268, 2358].includes(Number(item.id)));
      if (!gift) {
        showMessage("没有足够的道具", "error");
        return;
      }

      const rooms = await getFansBadgeRooms();
      if (!rooms.length) {
        showMessage("未找到可续牌的直播间", "error");
        return;
      }
      const perRoom = sendNum || Math.floor(Number(gift.count) / rooms.length);
      if (perRoom <= 0 || !Number.isFinite(perRoom)) {
        showMessage("没有足够的道具", "error");
        return;
      }

      for (const room of rooms) {
        await sleep(250);
        try {
          const data = await sendGift_bag(gift.id, perRoom, room);
          if (data.msg === "success") {
            showMessage("【续牌】" + room + "赠送荧光棒成功", "success");
          } else {
            showMessage("【续牌】" + room + "赠送失败 " + data.msg, "error");
          }
        } catch (error) {
          showMessage("【续牌】" + room + "赠送失败", "error");
          console.warn("[FKdouyu] 续牌失败", error);
        }
      }
    } catch (error) {
      console.warn("[FKdouyu] 粉丝牌列表加载失败", error);
      showMessage("粉丝牌列表加载失败", "error");
    } finally {
      fansContinueInProgress = false;
    }
  }, () => {
    fansContinueInProgress = false;
    showMessage("背包礼物加载失败", "error");
  });
}

async function sendGift_bag(gid, count, rid) {
  // 送背包里的东西
  // gid: 268是荧光棒
  // count: 数量
  // rid: 房间号
  const res = await fetch("https://www.douyu.com/japi/prop/donate/mainsite/v1", {
    method: "POST",
    mode: "no-cors",
    credentials: "include",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "propId=" + gid + "&propCount=" + count + "&roomId=" + rid + "&bizExt=%7B%22yzxq%22%3A%7B%7D%7D"
  });
  return await res.json();
}
