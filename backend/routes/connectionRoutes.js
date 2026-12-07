
import express from "express";
import pool from "../config/db.js";
import authenticateToken from "../middleware/authenticateToken.js";

const router = express.Router();

// 1. Send a connection request
router.post("/", authenticateToken, async (req, res) => {
    try {
        const senderId = req.user.id;
        const { receiver_id } = req.body;

        if (!receiver_id) {
            return res.status(400).json({
                message: "Receiver ID is required"
            });
        }

        if (!Number.isInteger(Number(receiver_id)) || Number(receiver_id) <= 0) {
            return res.status(400).json({
                message: "Receiver ID must be a valid positive number"
            });
        }

        if (Number(receiver_id) === senderId) {
            return res.status(400).json({
                message: "You cannot send a request to yourself"
            });
        }

        // Check whether receiver exists
        const receiver = await pool.query(
            "SELECT id FROM users WHERE id = $1",
            [receiver_id]
        );

        if (receiver.rows.length === 0) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        // Check existing requests in either direction
        const existingRequest = await pool.query(
            `SELECT id, status
             FROM connection_requests
             WHERE (
                (sender_id = $1 AND receiver_id = $2)
                OR
                (sender_id = $2 AND receiver_id = $1)
             )
             AND status IN ('pending', 'accepted')`,
            [senderId, receiver_id]
        );

        if (existingRequest.rows.length > 0) {
            return res.status(409).json({
                message: existingRequest.rows[0].status === "accepted"
                    ? "You are already connected with this user"
                    : "A connection request already exists"
            });
        }

        // Create new request
        const result = await pool.query(
            `INSERT INTO connection_requests
             (sender_id, receiver_id)
             VALUES ($1, $2)
             RETURNING *`,
            [senderId, receiver_id]
        );

        res.status(201).json({
            message: "Connection request sent successfully",
            request: result.rows[0]
        });

    } catch (error) {
        console.error("Send request error:", error.message);

        res.status(500).json({
            message: "Failed to send connection request"
        });
    }
});


// 2. Get incoming connection requests
router.get("/received", authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;

        const result = await pool.query(
            `SELECT
                cr.id AS request_id,
                cr.sender_id,
                u.name AS sender_name,
                u.email AS sender_email,
                cr.status,
                cr.created_at
             FROM connection_requests cr
             JOIN users u ON cr.sender_id = u.id
             WHERE cr.receiver_id = $1
             ORDER BY cr.created_at DESC`,
            [userId]
        );

        res.status(200).json(result.rows);

    } catch (error) {
        console.error("Fetch requests error:", error.message);

        res.status(500).json({
            message: "Failed to fetch connection requests"
        });
    }
});


// 3. Accept or reject a connection request
router.patch("/:id", authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const requestId = req.params.id;
        const { status } = req.body;

        if (!["accepted", "rejected"].includes(status)) {
            return res.status(400).json({
                message: "Status must be accepted or rejected"
            });
        }

        const result = await pool.query(
            `UPDATE connection_requests
             SET status = $1
             WHERE id = $2
             AND receiver_id = $3
             AND status = 'pending'
             RETURNING *`,
            [status, requestId, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Pending connection request not found"
            });
        }

        res.status(200).json({
            message: `Connection request ${status} successfully`,
            request: result.rows[0]
        });

    } catch (error) {
        console.error("Update request error:", error.message);

        res.status(500).json({
            message: "Failed to update connection request"
        });
    }
});


// 4. Get all accepted connections
router.get("/my-connections", authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;

        const result = await pool.query(
            `SELECT
                cr.id AS connection_id,
                u.id AS user_id,
                u.name,
                u.email,
                cr.created_at
             FROM connection_requests cr
             JOIN users u
                ON (
                    CASE
                        WHEN cr.sender_id = $1
                        THEN cr.receiver_id
                        ELSE cr.sender_id
                    END
                ) = u.id
             WHERE (
                cr.sender_id = $1 OR cr.receiver_id = $1
             )
             AND cr.status = 'accepted'
             ORDER BY cr.created_at DESC`,
            [userId]
        );

        res.status(200).json(result.rows);

    } catch (error) {
        console.error("Fetch connections error:", error.message);

        res.status(500).json({
            message: "Failed to fetch connections"
        });
    }
});


// 5. Get connection requests sent by logged-in user
router.get("/sent", authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;

        const result = await pool.query(
            `SELECT
                cr.id AS request_id,
                u.id AS receiver_id,
                u.name AS receiver_name,
                u.email AS receiver_email,
                cr.status,
                cr.created_at
             FROM connection_requests cr
             JOIN users u ON cr.receiver_id = u.id
             WHERE cr.sender_id = $1
             ORDER BY cr.created_at DESC`,
            [userId]
        );

        res.status(200).json(result.rows);

    } catch (error) {
        console.error("Fetch sent requests error:", error.message);

        res.status(500).json({
            message: "Failed to fetch sent requests"
        });
    }
});

export default router;
