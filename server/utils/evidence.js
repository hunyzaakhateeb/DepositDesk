const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const sharp = require("sharp");
const cloudinary = require("../config/cloudinary");

const directory =
    process.env.UPLOAD_DIR ||
    path.join(__dirname, "../uploads");

const formats = {
    "image/jpeg": "jpeg",
    "image/png": "png",
    "image/webp": "webp"
};

const folder = "depositdesk/evidence";

function validName(name) {
    return typeof name === "string" &&
        /^[\w-]+\.(jpe?g|png|webp)$/i.test(name);
}

function publicId(name) {
    return `${folder}/${path.parse(name).name}`;
}

function uploadPhoto(contents, name, format) {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                public_id: publicId(name),
                resource_type: "image",
                type: "authenticated",
                format,
                overwrite: false
            },
            (error, result) => {
                if (error) {
                    reject(new Error("Cloud image upload failed"));
                } else {
                    resolve(result);
                }
            }
        );

        stream.on("error", () => {
            reject(new Error("Cloud image upload failed"));
        });

        stream.end(contents);
    });
}

async function removePhotos(names) {
    for (const name of new Set(names)) {
        if (!validName(name)) continue;

        try {
            await cloudinary.uploader.destroy(
                publicId(name),
                {
                    resource_type: "image",
                    type: "authenticated",
                    invalidate: true
                }
            );
        } catch {
            console.error("Cloud evidence cleanup failed");
        }

        try {
            await fs.unlink(path.join(directory, name));
        } catch (error) {
            if (error.code !== "ENOENT") {
                console.error("Local evidence cleanup failed");
            }
        }
    }
}

async function withPhotos(files, save) {
    const names = [];

    try {
        for (const file of files ?? []) {
            const format = formats[file.mimetype];
            let contents;

            try {
                if (!format) throw new Error();

                const image = sharp(file.buffer, {
                    limitInputPixels: 24_000_000,
                    failOn: "warning"
                });

                const metadata = await image.metadata();

                if (
                    metadata.format !== format ||
                    (metadata.pages ?? 1) > 1
                ) {
                    throw new Error();
                }

                contents = await image
                    .autoOrient()
                    .resize({
                        width: 2400,
                        height: 2400,
                        fit: "inside",
                        withoutEnlargement: true
                    })
                    .toFormat(format)
                    .toBuffer();

            } catch {
                throw Object.assign(
                    new Error(
                        "Upload a valid JPG, PNG or WebP photo up to 24 megapixels"
                    ),
                    { status: 400 }
                );
            }

            const name = randomUUID() + "." + format;

            names.push(name);

            await uploadPhoto(contents, name, format);
        }

        return await save(names);

    } catch (error) {
        await removePhotos(names);
        throw error;
    }
}

async function getPhoto(name) {
    if (!validName(name)) {
        throw Object.assign(
            new Error("Photo not found"),
            { status: 404 }
        );
    }

    const format = path.extname(name).slice(1);

    const url = cloudinary.utils.private_download_url(
        publicId(name),
        format,
        {
            resource_type: "image",
            type: "authenticated",
            expires_at: Math.floor(Date.now() / 1000) + 60
        }
    );

    const response = await fetch(url, {
        signal: AbortSignal.timeout(15000)
    });

    if (response.ok) {
        return Buffer.from(await response.arrayBuffer());
    }

    // Support previously uploaded local photographs.
    if (response.status === 404) {
        try {
            return await fs.readFile(
                path.join(directory, name)
            );
        } catch (error) {
            if (error.code !== "ENOENT") throw error;
        }

        throw Object.assign(
            new Error("Photo not found"),
            { status: 404 }
        );
    }

    throw Object.assign(
        new Error("Cloud image retrieval failed"),
        { status: 502 }
    );
}

module.exports = {
    directory,
    removePhotos,
    withPhotos,
    getPhoto
};