
import express from "express";
import pool from "../config/db.js";
import authenticateToken from "../middleware/authenticateToken.js";

const router = express.Router();


// =================================
// 1. GET ALL USERS (AUTHENTICATED)
// =================================

router.get("/", authenticateToken, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, name, email, created_at
             FROM users
             ORDER BY id`
        );

        res.status(200).json(result.rows);

    } catch (error) {
        console.error("Fetch users error:", error.message);

        res.status(500).json({
            message: "Failed to fetch users"
        });
    }
});


// =================================
// 2. GET LOGGED-IN USER'S PROFILE
// =================================

router.get("/profile", authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;

        const result = await pool.query(
            `SELECT id, name, email, created_at
             FROM users
             WHERE id = $1`,
            [userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.status(200).json({
            message: "Profile fetched successfully",
            user: result.rows[0]
        });

    } catch (error) {
        console.error("Profile error:", error.message);

        res.status(500).json({
            message: "Failed to fetch profile"
        });
    }
});


// =================================
// 3. UPDATE LOGGED-IN USER'S PROFILE
// =================================

router.patch("/profile", authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const { name, email } = req.body;

        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            !name.trim() ||
            !email.trim()
        ) {
            return res.status(400).json({
                message: "Valid name and email are required"
            });
        }

        const result = await pool.query(
            `UPDATE users
             SET name = $1, email = $2
             WHERE id = $3
             RETURNING id, name, email, created_at`,
            [name.trim(), email.trim(), userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.status(200).json({
            message: "Profile updated successfully",
            user: result.rows[0]
        });

    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                message: "Email already registered"
            });
        }

        console.error("Update profile error:", error.message);

        res.status(500).json({
            message: "Failed to update profile"
        });
    }
});

export default router;
