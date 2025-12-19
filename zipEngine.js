const fs = require("fs");
const fse = require("fs-extra");
const path = require("path");
const archiver = require("archiver");

let paused = false;
let canceled = false;

const ZIP_OVERHEAD = 0.08; // 🔥 8% hao phí zip (header + metadata)

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ===================== UTILS ===================== */

async function getAllFiles(dir) {
    const entries = await fse.readdir(dir, { withFileTypes: true });
    let files = [];
    for (const e of entries) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) files.push(...await getAllFiles(p));
        else files.push(p);
    }
    return files;
}

function formatMB(bytes) {
    return (bytes / 1024 / 1024).toFixed(2);
}

function zipFolder(src, zipPath) {
    return new Promise((resolve, reject) => {
        const output = fs.createWriteStream(zipPath);
        const archive = archiver("zip", { zlib: { level: 9 } });

        output.on("close", resolve);
        archive.on("error", reject);

        archive.pipe(output);
        archive.directory(src, false);
        archive.finalize();
    });
}

/* ===================== CORE ===================== */

async function splitZip({
    source,
    output,
    maxMB,
    baseName,
    onLog,
    onProgress
}) {
    paused = false;
    canceled = false;

    const USER_MAX_BYTES = maxMB * 1024 * 1024;
    const MAX_SOURCE_BYTES = USER_MAX_BYTES * (1 - ZIP_OVERHEAD);

    let part = 1;
    let currentSize = 0;
    let processedSize = 0;

    const startTime = Date.now();

    const TEMP_ROOT = path.join(output, "__temp_zip__");
    let tempPartPath = path.join(TEMP_ROOT, `part_${part}`);

    await fse.ensureDir(output);
    await fse.remove(TEMP_ROOT);
    await fse.ensureDir(tempPartPath);

    const files = await getAllFiles(source);
    const stats = await Promise.all(files.map(f => fse.stat(f)));
    const totalSize = stats.reduce((s, x) => s + x.size, 0);

    onLog(`📦 Tổng dung lượng file gốc: ${formatMB(totalSize)} MB`);
    onLog(
        `⚙️ Giới hạn zip: ${maxMB} MB → Giới hạn file gốc/part ≈ ${formatMB(MAX_SOURCE_BYTES)} MB`
    );

    for (let i = 0; i < files.length; i++) {
        if (canceled) break;
        while (paused) await sleep(300);

        const file = files[i];
        const stat = stats[i];

        /* Nếu file đơn lẻ vượt ngưỡng */
        if (stat.size > MAX_SOURCE_BYTES) {
            onLog(
                `⚠️ File quá lớn: ${path.basename(file)} (${formatMB(stat.size)} MB) → zip riêng`
            );
        }

        /* Nếu vượt ngưỡng → zip part hiện tại */
        if (currentSize + stat.size > MAX_SOURCE_BYTES && currentSize > 0) {
            const estimatedZip = currentSize * (1 + ZIP_OVERHEAD);

            onLog(
                `📊 Part ${part} | File gốc: ${formatMB(currentSize)} MB → Zip dự kiến: ${formatMB(estimatedZip)} MB`
            );

            const zipPath = path.join(
                output,
                `${baseName}_part_${String(part).padStart(3, "0")}.zip`
            );

            await zipFolder(tempPartPath, zipPath);

            const realZipSize = (await fse.stat(zipPath)).size;
            onLog(
                `✅ Zip xong: ${path.basename(zipPath)} | Thực tế: ${formatMB(realZipSize)} MB`
            );

            await fse.remove(tempPartPath);
            part++;
            currentSize = 0;
            tempPartPath = path.join(TEMP_ROOT, `part_${part}`);
            await fse.ensureDir(tempPartPath);
        }

        /* Copy file */
        const rel = path.relative(source, file);
        const dest = path.join(tempPartPath, rel);
        await fse.ensureDir(path.dirname(dest));
        await fse.copy(file, dest);

        processedSize += stat.size;
        currentSize += stat.size;

        /* Progress */
        const percent = Math.floor((processedSize / totalSize) * 100);
        const elapsed = (Date.now() - startTime) / 1000;
        const speed = processedSize / elapsed;
        const eta = speed > 0
            ? Math.ceil((totalSize - processedSize) / speed)
            : 0;

        onProgress({ percent, eta });
    }

    /* Zip part cuối */
    if (!canceled && currentSize > 0) {
        const estimatedZip = currentSize * (1 + ZIP_OVERHEAD);

        onLog(
            `📊 Part ${part} | File gốc: ${formatMB(currentSize)} MB → Zip dự kiến: ${formatMB(estimatedZip)} MB`
        );

        const zipPath = path.join(
            output,
            `${baseName}_part_${String(part).padStart(3, "0")}.zip`
        );

        await zipFolder(tempPartPath, zipPath);

        const realZipSize = (await fse.stat(zipPath)).size;
        onLog(
            `✅ Zip xong: ${path.basename(zipPath)} | Thực tế: ${formatMB(realZipSize)} MB`
        );
    }

    await fse.remove(TEMP_ROOT);

    if (canceled) {
        onLog("❌ Đã hủy tiến trình");
    } else {
        onProgress({ percent: 100, eta: 0 });
        onLog("🎉 Hoàn tất chia zip");
    }
}

/* ===================== EXPORT ===================== */

module.exports = {
    splitZip,
    pause: () => (paused = true),
    resume: () => (paused = false),
    cancel: () => (canceled = true)
};
