const assert = require("node:assert/strict");
const { test, before, after } = require("node:test");
const { randomUUID } = require("node:crypto");
const { mkdtemp, readdir, rm } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const path = require("node:path");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const sharp = require("sharp");

const uri = process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017";
const dbName = `depositdesk_test_${randomUUID().replaceAll("-", "")}`;
const password = "Test-password-123";
let app, listener, origin, uploadDir, image;
let landlord, tenant, outsider, landlordId, property, tenancy, moveIn, moveOut, deduction, roomPhoto, deductionPhoto;

async function listen() {
    listener = await new Promise((resolve, reject) => {
        const server = app.listen(0, "127.0.0.1", () => resolve(server));
        server.on("error", reject);
    });
    origin = `http://127.0.0.1:${listener.address().port}/api`;
}

async function close() {
    if (listener?.listening) await new Promise((resolve, reject) =>
        listener.close(error => error ? reject(error) : resolve()));
}

async function request(method, endpoint, token, body, status = 200) {
    const multipart = body instanceof FormData;
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body && !multipart) headers["Content-Type"] = "application/json";
    const response = await fetch(origin + endpoint, {
        method, headers, body: body && !multipart ? JSON.stringify(body) : body
    });
    const json = response.headers.get("Content-Type")?.includes("application/json");
    const data = json ? await response.json() : Buffer.from(await response.arrayBuffer());
    if (Array.isArray(status)) assert.ok(status.includes(response.status), `${endpoint}: ${response.status}`);
    else assert.equal(response.status, status, `${method} ${endpoint}: ${JSON.stringify(json ? data : "[binary]")}`);
    return { data, status: response.status };
}

function photos(body, contents = image, mime = "image/png") {
    const form = new FormData();
    Object.entries(body).forEach(([field, value]) => form.append(field, value));
    form.append("photos", new Blob([contents], { type: mime }), "evidence.png");
    return form;
}

before(async () => {
    uploadDir = await mkdtemp(path.join(tmpdir(), "depositdesk-test-photos-"));
    process.env.JWT_SECRET = randomUUID();
    process.env.UPLOAD_DIR = uploadDir;
    app = require("../app");

    await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 3500 });
    await Promise.all(Object.values(mongoose.models).map(model => model.init()));
    await listen();
    image = await sharp({ create: { width: 30, height: 20, channels: 3, background: "#507962" } }).png().toBuffer();
});

after(async () => {
    await close();
    if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName) {
        await mongoose.connection.dropDatabase();
    }
    await mongoose.disconnect();
    if (uploadDir) await rm(uploadDir, { recursive: true, force: true });
});

test("Landlord and tenant complete the handover against isolated MongoDB data", async t => {
    await t.test("register, hash passwords, authenticate and restrict profile updates", async () => {
        for (const [name, role] of [["Landlord", "landlord"], ["Tenant", "tenant"], ["Outsider", "tenant"]]) {
            await request("POST", "/auth/register", null, { name, email: `${name}@example.test`, role, password }, 201);
        }
        await request("POST", "/auth/register", null, {
            name: "Duplicate", email: "landlord@example.test", role: "landlord", password
        }, 409);
        await request("POST", "/auth/register", null, {
            name: "Invalid", email: {}, password: 123, role: "admin"
        }, 400);
        const record = await mongoose.model("User").findOne({ email: "landlord@example.test" }).select("+password");
        assert.notEqual(record.password, password);
        assert.match(record.password, /^\$2[ab]\$/);
        landlordId = record.id;
        await request("POST", "/auth/login", null, { email: record.email, password: "wrong" }, 401);
        ({ data: { token: landlord } } = await request("POST", "/auth/login", null, { email: record.email, password }));
        ({ data: { token: tenant } } = await request("POST", "/auth/login", null, { email: "tenant@example.test", password }));
        ({ data: { token: outsider } } = await request("POST", "/auth/login", null, { email: "outsider@example.test", password }));
        const expired = jwt.sign({ id: landlordId }, process.env.JWT_SECRET, { expiresIn: -1 });
        await request("GET", "/dashboard", expired, undefined, 401);
        await request("GET", "/properties", null, undefined, 401);
        const { data: profile } = await request("PATCH", "/auth/profile", landlord, {
            name: "Updated Landlord", phone: "+91 9999999999", role: "tenant", email: "other@example.test"
        });
        assert.equal(profile.name, "Updated Landlord");
        assert.equal(profile.role, "landlord");
        assert.equal(profile.email, record.email);
        assert.ok(profile.createdAt);
        assert.equal(profile.password, undefined);
    });

    await t.test("change a profile password and authenticate with the replacement", async () => {
        const endpoint = "/auth/profile/password";
        const credentials = { currentPassword: password, newPassword: "Updated-password-456" };
        await request("PATCH", endpoint, null, credentials, 401);
        await request("PATCH", endpoint, tenant, { ...credentials, currentPassword: "incorrect" }, 400);
        for (const newPassword of ["short", "é".repeat(37), password]) {
            await request("PATCH", endpoint, tenant, { ...credentials, newPassword }, 400);
        }
        await request("PATCH", endpoint, tenant, credentials);
        const email = "tenant@example.test";
        await request("POST", "/auth/login", null, { email, password }, 401);
        await request("POST", "/auth/login", null, { email, password: credentials.newPassword });
    });

    await t.test("validate property CRUD and prevent concurrent tenancy assignment", async () => {
        const body = { name: "Cedar House", address: "12 Test Road", type: "House", monthlyRent: 12000, bedrooms: 2 };
        await request("POST", "/properties", tenant, body, 403);
        await request("POST", "/properties", landlord, { ...body, monthlyRent: -1 }, 400);
        ({ data: property } = await request("POST", "/properties", landlord, body, 201));
        const { data: editable } = await request("POST", "/properties", landlord, { ...body, name: "Editable" }, 201);
        await request("PUT", `/properties/${editable._id}`, landlord, { ...body, name: "Edited" });
        await request("DELETE", `/properties/${editable._id}`, landlord);
        await request("GET", `/properties/${property._id}`, outsider, undefined, 404);
        const assignment = { propertyId: property._id, email: "tenant@example.test",
            startDate: "2026-01-01", endDate: "2026-06-01", amount: 50000 };
        await request("POST", "/tenants", landlord, { ...assignment, startDate: "2026-02-30" }, 400);
        await request("POST", "/tenants", landlord, { ...assignment, endDate: "2025-01-01" }, 400);
        await request("POST", "/tenants", landlord, { ...assignment, amount: -1 }, 400);
        const attempts = await Promise.all([1, 2].map(() => request("POST", "/tenants", landlord, assignment, [201, 409])));
        assert.deepEqual(attempts.map(result => result.status).sort(), [201, 409]);
        tenancy = attempts.find(result => result.status === 201).data;
        const { data: details } = await request("GET", `/properties/${property._id}`, tenant);
        assert.equal(details.property.status, "Occupied");
        assert.equal(details.tenancies.length, 1);
        await request("DELETE", `/properties/${property._id}`, landlord, undefined, 409);
        const { data: deposit } = await request("GET", `/deposits/${tenancy._id}`, tenant);
        assert.equal(deposit.amount, 50000);
    });

    await t.test("revert assignment after a failed occupancy update", async subtest => {
        const body = { name: "Rollback rental", address: "8 Test Road", type: "House", monthlyRent: 9000 };
        const { data } = await request("POST", "/properties", landlord, body, 201);
        const properties = mongoose.model("Property");
        const deposits = mongoose.model("Deposit");
        const count = await deposits.countDocuments();
        const original = properties.prototype.updateOne;
        const patch = subtest.mock.method(properties.prototype, "updateOne", async function (...args) {
            await original.apply(this, args);
            throw new Error("Simulated acknowledgement failure after updating occupancy");
        });
        await request("POST", "/tenants", landlord, {
            propertyId: data._id, email: "tenant@example.test", startDate: "2026-01-01", amount: 5000
        }, 500);
        patch.mock.restore();
        assert.equal(await deposits.countDocuments(), count);
        const { data: details } = await request("GET", `/properties/${data._id}`, landlord);
        assert.equal(details.property.status, "Available");
        assert.equal(details.tenancies.length, 0);
        await request("DELETE", `/properties/${data._id}`, landlord);
    });

    await t.test("validate evidence and require the other party to approve each inspection", async () => {
        const inspections = `/inspections/${tenancy._id}`;
        const room = { type: "Move-in", roomName: "Living Room", condition: "Good", description: "Clean and empty" };
        await request("POST", inspections, landlord, photos({ ...room, type: "Move-out" }), 409);
        await request("POST", inspections, landlord, photos(room, Buffer.from("not an image")), 400);
        await request("POST", inspections, landlord, photos(room, image, "image/jpeg"), 400);
        await request("POST", inspections, landlord, photos(room, Buffer.alloc(5 * 1024 ** 2 + 1)), 400);
        const partiallyInvalid = photos(room);
        partiallyInvalid.append("photos", new Blob(["invalid"], { type: "image/png" }), "second.png");
        await request("POST", inspections, landlord, partiallyInvalid, 400);
        assert.deepEqual(await readdir(uploadDir), []);
        const multiple = photos(room);
        multiple.append("photos", new Blob([image], { type: "image/png" }), "second.png");
        ({ data: moveIn } = await request("POST", inspections, landlord, multiple, 201));
        assert.equal(moveIn.rooms[0].photos.length, 2);
        roomPhoto = moveIn.rooms[0].photos[0];
        const review = `${inspections}/${moveIn._id}/review`;
        await request("PATCH", review, landlord, { status: "Approved" }, 403);
        await request("PATCH", review, tenant, { status: "Disputed" }, 400);
        await request("PATCH", review, tenant, { status: "Disputed", note: "Update condition notes" });
        const { data: corrected } = await request("POST", inspections, landlord,
            { ...room, roomName: "living room", description: "Updated notes" }, 201);
        assert.equal(corrected.rooms.length, 1);
        assert.equal(corrected.status, "Pending");
        assert.equal(corrected.rooms[0].photos[0], roomPhoto);
        await request("PATCH", review, tenant, { status: "Approved" });
        await request("PATCH", review, tenant, { status: "Disputed", note: "Locked" }, 409);
        const { data: bytes } = await request("GET", `${inspections}/photo/${roomPhoto}`, tenant);
        assert.equal((await sharp(bytes).metadata()).format, "png");
        await request("GET", `${inspections}/photo/${roomPhoto}`, outsider, undefined, 403);
        await request("GET", `${inspections}/photo/${roomPhoto}`, null, undefined, 401);
        await request("POST", `/deposits/${tenancy._id}/deductions`, landlord, { reason: "Early", amount: 100 }, 409);
        ({ data: moveOut } = await request("POST", inspections, landlord, photos({
            ...room, type: "Move-out", condition: "Damaged", description: "Damage to flooring"
        }), 201));
        await request("PATCH", `${inspections}/${moveOut._id}/review`, tenant, { status: "Approved" });
    });

    await t.test("settle a disputed ₹4,000 deduction and recover a ₹46,000 refund update", async subtest => {
        const deposit = `/deposits/${tenancy._id}`;
        const add = `${deposit}/deductions`;
        await request("POST", add, tenant, { amount: 100, reason: "Not allowed" }, 403);
        await request("POST", add, landlord, { amount: 50001, reason: "Excessive" }, 400);
        await request("POST", add, landlord, { amount: 0.001, reason: "Invalid precision" }, 400);
        const { data } = await request("POST", add, landlord, photos({ amount: 4000, reason: "Floor repair" }), 201);
        [deduction] = data.deductions;
        [deductionPhoto] = deduction.evidence;
        assert.equal(data.refundAmount, 50000);
        const review = `${add}/${deduction._id}`;
        await request("PATCH", `${deposit}/refund`, landlord, { status: "Processing" }, 409);
        const { data: disputed } = await request("PATCH", review, tenant, { status: "Disputed", note: "Confirm repair cost" });
        assert.equal(disputed.refundAmount, 50000);
        await request("PATCH", `${deposit}/refund`, landlord, { status: "Processing" }, 409);

        const { data: extra } = await request("POST", add, landlord, photos({ amount: 500, reason: "Withdrawn" }), 201);
        const second = extra.deductions[1];
        await request("DELETE", `${add}/${second._id}`, landlord);
        assert.ok(!(await readdir(uploadDir)).includes(second.evidence[0]));

        const { data: accepted } = await request("PATCH", review, tenant, { status: "Accepted" });
        assert.equal(accepted.refundAmount, 46000);
        assert.equal(accepted.totalDeductions, 4000);
        await request("DELETE", review, landlord, undefined, 409);
        await request("PATCH", `${deposit}/refund`, landlord, { status: "Refunded", paymentReference: "DEMO-46000" }, 409);
        await request("PATCH", `${deposit}/refund`, landlord, { status: "Processing" });
        await request("PATCH", `${deposit}/refund`, landlord, { status: "Refunded" }, 400);
        const payment = { status: "Refunded", paymentReference: "DEMO-46000" };
        const deposits = mongoose.model("Deposit");
        const original = deposits.prototype.save;
        const patch = subtest.mock.method(deposits.prototype, "save", async function (...args) {
            if (this.refundStatus === "Refunded") throw new Error("Simulated final deposit write failure");
            return original.apply(this, args);
        });
        await request("PATCH", `${deposit}/refund`, landlord, payment, 500);
        patch.mock.restore();
        const { data: interrupted } = await request("GET", deposit, landlord);
        assert.equal(interrupted.refundStatus, "Processing");
        assert.equal(interrupted.paymentReference, "DEMO-46000");
        await request("POST", "/tenants", landlord, {
            propertyId: property._id, email: "tenant@example.test", startDate: "2026-07-01", amount: 5000
        }, 409);
        await request("PATCH", `${deposit}/refund`, landlord, payment);
        await request("PATCH", `${deposit}/refund`, landlord, payment);
        const { data: details } = await request("GET", `/properties/${property._id}`, landlord);
        assert.equal(details.property.status, "Available");
        assert.equal(details.tenancies[0].status, "Completed");
        const { data: stats } = await request("GET", "/dashboard", landlord);
        assert.equal(stats.available, 1);
        assert.equal(stats.occupied, 0);
        assert.equal(stats.deductions, 4000);
        assert.equal(stats.completedRefunds, 1);
        assert.equal(stats.refunded, 46000);
        assert.ok(stats.activity.length);
    });

    await t.test("report, refund and protected photos persist across a server and database reconnect", async () => {
        await close();
        await mongoose.disconnect();
        await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 3500 });
        await listen();
        const endpoint = `/tenants/${tenancy._id}/report`;
        for (const token of [landlord, tenant]) {
            const { data: report } = await request("GET", endpoint, token);
            assert.equal(report.tenancy.status, "Completed");
            assert.equal(report.deposit.refundStatus, "Refunded");
            assert.equal(report.deposit.refundAmount, 46000);
            assert.equal(report.deposit.paymentReference, "DEMO-46000");
            assert.ok(report.deposit.refundDate);
            assert.equal(report.inspections.length, 2);
            assert.equal(report.landlord.password, undefined);
            assert.equal(report.tenant.password, undefined);
        }
        await request("GET", endpoint, outsider, undefined, 403);
        await request("GET", "/tenants/invalid/report", tenant, undefined, 400);
        await request("GET", "/nonexistent", tenant, undefined, 404);
        const photo = `/inspections/${tenancy._id}/photo/${deductionPhoto}`;
        await request("GET", photo, tenant);
        await request("GET", photo, outsider, undefined, 403);
    });

    await t.test("complete a zero-balance settlement without inventing a payment reference", async () => {
        const { data: rental } = await request("POST", "/tenants", landlord, {
            propertyId: property._id, email: "tenant@example.test", startDate: "2026-07-01", amount: 0
        }, 201);
        const inspections = `/inspections/${rental._id}`;
        for (const type of ["Move-in", "Move-out"]) {
            const { data } = await request("POST", inspections, landlord, {
                type, roomName: "Living room", condition: "Good"
            }, 201);
            await request("PATCH", `${inspections}/${data._id}/review`, tenant, { status: "Approved" });
        }
        const refund = `/deposits/${rental._id}/refund`;
        await request("PATCH", refund, landlord, { status: "Processing" });
        const { data: settled } = await request("PATCH", refund, landlord, { status: "Refunded" });
        assert.equal(settled.refundAmount, 0);
        assert.equal(settled.paymentReference, undefined);
        assert.equal(settled.refundStatus, "Refunded");
        await request("PATCH", refund, landlord, { status: "Refunded" });
    });
});
