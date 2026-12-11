// Coordinate lifecycle writes in the local Express process.
const locks = new Map();

async function withPropertyLock(id, work) {
    const key = String(id);
    const previous = locks.get(key);
    let release;
    const current = new Promise(resolve => { release = resolve; });
    locks.set(key, current);

    await previous;
    try {
        return await work();
    } finally {
        release();
        if (locks.get(key) === current) locks.delete(key);
    }
}

module.exports = withPropertyLock;
