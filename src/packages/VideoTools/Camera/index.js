let gifWorkerUrl;
function getGifWorkerUrl() {
    gifWorkerUrl ??= URL.createObjectURL(new Blob([gifWorkerSource], { type: "text/javascript" }));
    return gifWorkerUrl;
}

var camera_canvas;
var camera_canvas_img;
var camera_width;
var camera_height;
var camera_anchorName;
const camera_fps = 83; // 12fps

function cameraAddFrame(node, camera_canvas, gif, fps) {
    camera_canvas.getContext('2d').drawImage(node, 0, 0, camera_canvas.width, camera_canvas.height);
    gif.addFrame(camera_canvas, {
        copy: true,
        delay: fps
    });
}