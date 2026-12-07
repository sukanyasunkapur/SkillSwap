
import express from "express";

import skillRoutes from "./routes/SkillRoutes.js";
import cors from "cors";
// Import routes
import userRoutes from "./routes/userRoutes.js";

import authRoutes from "./routes/authRoutes.js";

import authenticateToken from "./middleware/authenticateToken.js";

import connectionRoutes from "./routes/connectionRoutes.js";

import sessionRoutes from "./routes/sessionRoutes.js";

import messageRoutes from "./routes/messageRoutes.js";

import reviewRoutes from "./routes/reviewRoutes.js";

import "dotenv/config";

// Import middleware
import logger from "./middleware/logger.js";
import checkUser from "./middleware/CheckUser.js";
import errorHandler from "./middleware/errorHandler.js";
import pool from "./config/db.js";

const app = express();
const PORT = 8000;

// 1. Global middleware
app.use(logger);
app.use(cors());
// Parse incoming JSON request bodies
app.use(express.json());

app.use("/api/auth", authRoutes);

app.use("/api/skills", skillRoutes);

app.use("/api/connections", connectionRoutes);

app.use("/api/sessions", sessionRoutes);

app.use("/api/messages", messageRoutes);

app.use("/api/reviews", reviewRoutes);

// 2. Home route
app.get("/", (req, res) => {
    res.send("Welcome to SkillSwap Backend!");
});

// 3. Profile route (authentication middleware)
app.get("/api/profile", authenticateToken, (req, res) => {
    res.status(200).json({
        message: "Welcome to your SkillSwap profile!",
        user: req.user
    });
});

// 4. User routes
app.use("/api/users", userRoutes);

// 5. Error handling middleware (must be last)
app.use(errorHandler);

// 6. Start server

async function startServer() {
    try {
        // Test PostgreSQL connection
        await pool.query("SELECT NOW()");

        console.log("Database connection successful!");

        app.listen(PORT, () => {
            console.log(`Server is running on http://localhost:${PORT}`);
        });

    } catch (error) {
        console.error("Database connection failed:", error.message);
        process.exit(1);
    }
}

startServer();
