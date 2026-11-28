function initPkg_VolumeMouseScrolling() {
    document.addEventListener("wheel", event => {
        if (!event.target.closest?.("#js-player-controlbar .volume-07c230")) return;
        const video = document.querySelector("#js-player-video-case video, .layout-Player-videoEntity video");
        if (!video) return;
        event.preventDefault();
        event.stopPropagation();
        const delta = event.deltaY < 0 ? 0.05 : -0.05;
        VolumeMouseScrolling_Handler(Math.min(1, Math.max(0, video.volume + delta)), video);
    }, { passive: false, capture: true });

    document.addEventListener("volumechange", event => {
        if (event.target.matches?.("#js-player-video-case video, .layout-Player-videoEntity video")) {
            VolumeMouseScrolling_SyncVolumeUI(event.target.volume);
        }
    }, true);
    waitForDouyuDom(() => document.querySelector("#js-player-video-case video, .layout-Player-videoEntity video"),
        video => VolumeMouseScrolling_SyncVolumeUI(video.volume));
}

function VolumeMouseScrolling_SyncVolumeUI(volume) {
    try {
        const volumeElement = document.querySelector(".volume-07c230");
        const volume_front = document.querySelector(".volume-bar-93f0b0 .front-99e2aa");
        const volume_point = document.querySelector(".volume-bar-93f0b0 .point-6ef744");
        const volume_tips_text = document.querySelector(".volume-bar-93f0b0 .tips2-9bb064");

        if (volume_front) volume_front.style.height = `${volume * 100}px`;
        if (volume_point) volume_point.style.bottom = `${volume * 100 + 7}px`;
        if (volume_tips_text) volume_tips_text.textContent = `音量${Math.round(volume * 100)}%`;

        if (volumeElement) {
            if (volume === 0) {
                volumeElement.classList.add("custom-muted");
                volumeElement.classList.remove("custom-normal");
            } else {
                volumeElement.classList.add("custom-normal");
                volumeElement.classList.remove("custom-muted");
            }
        }
    } catch (e) { }
}

function VolumeMouseScrolling_Handler(volume, video) {

    video.muted = (volume === 0);
    video.volume = volume;

    try {
        const keys = ["volume_muted_before_key", "player_storage_volume_h5p_room"];
        keys.forEach(key => {
            let raw = localStorage.getItem(key);
            if (raw) {
                let data = JSON.parse(raw);
                data.v = volume;
                localStorage.setItem(key, JSON.stringify(data));
            }
        });
    } catch (e) { }
}