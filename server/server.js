require("dotenv").config();
const app = require("./app");
const connectDB = require("./config/db");

const port = process.env.PORT || 5005;

async function start() {
    if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is required");
    await connectDB();
    app.listen(port, () => console.log(`Server running on http://localhost:${port}`));
}

start().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
