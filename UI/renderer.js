const source = document.getElementById("source");
const output = document.getElementById("output");
const size = document.getElementById("size");
const zipName = document.getElementById("zipName");

const progress = document.getElementById("progress");
const status = document.getElementById("status");
const progressWrapper = document.getElementById("progressWrapper");

const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");
const cancelBtn = document.getElementById("cancelBtn");

const logEl = document.getElementById("log");


let paused = false;

function log(msg) {
    logEl.textContent += msg + "\n";
    logEl.scrollTop = logEl.scrollHeight;
}

function showProgress() {
    progressWrapper.style.display = "block";
    progress.value = 0;
    status.textContent = "0% | ETA: --";
}

function hideProgress() {
    progressWrapper.style.display = "none";
}

async function pick(id) {
    document.getElementById(id).value = await window.api.selectFolder();
}

async function start() {
    const missing = [];

    if (!source.value.trim()) missing.push("Folder nguồn");
    if (!output.value.trim()) missing.push("Folder output");
    if (!zipName.value.trim()) missing.push("Tên file zip");

    if (missing.length > 0) {
        alert(
            "Vui lòng nhập các trường sau:\n- " +
            missing.join("\n- ")
        );
        return;
    }

    showProgress();

    startBtn.disabled = true;
    pauseBtn.disabled = false;
    cancelBtn.disabled = false;

    await window.api.start({
        source: source.value,
        output: output.value,
        maxMB: Number(size.value),
        baseName: zipName.value.trim()
    });

    hideProgress();

    startBtn.disabled = false;
    pauseBtn.disabled = true;
    cancelBtn.disabled = true;
}


function pause() {
    paused = !paused;
    paused ? window.api.pause() : window.api.resume();
    pauseBtn.textContent = paused ? "▶ Resume" : "⏸ Pause";
}

function cancel() {
    window.api.cancel();
    hideProgress();
    log("❌ Cancel requested");
}

window.api.onProgress(({ percent, eta }) => {
    progress.value = percent;
    status.textContent = `${percent}% | ETA: ${eta}s`;
});

window.api.onLog(log);
