
import express from "express";
import pool from "../config/db.js";
import authenticateToken from "../middleware/authenticateToken.js";

const router = express.Router();


// 1. Send a message
router.post("/", authenticateToken, async (req, res) => {
    try {
        const senderId = req.user.id;
        const { connection_id, receiver_id, message } = req.body;

        // Validate input
        if (!connection_id || !receiver_id || typeof message !== "string" || !message.trim()) {
            return res.status(400).json({
                message: "Connection ID, receiver ID and message are required"
            });
        }

        if (
            !Number.isInteger(Number(connection_id)) ||
            Number(connection_id) <= 0 ||
            !Number.isInteger(Number(receiver_id)) ||
            Number(receiver_id) <= 0
        ) {
            return res.status(400).json({
                message: "Invalid connection ID or receiver ID"
            });
        }

        if (message.trim().length > 2000) {
            return res.status(400).json({
                message: "Message cannot exceed 2000 characters"
            });
        }

        // Prevent sending a message to yourself
        if (Number(receiver_id) === senderId) {
            return res.status(400).json({
                message: "You cannot send a message to yourself"
            });
        }

        // Verify accepted connection and receiver
        const connection = await pool.query(
            `SELECT id FROM connection_requests
             WHERE id = $1
             AND status = 'accepted'
             AND (
                (sender_id = $2 AND receiver_id = $3)
                OR
                (sender_id = $3 AND receiver_id = $2)
             )`,
            [connection_id, senderId, receiver_id]
        );

        if (connection.rows.length === 0) {
            return res.status(403).json({
                message: "You can message only your accepted connections"
            });
        }

        // Insert message
        const result = await pool.query(
            `INSERT INTO messages
             (connection_id, sender_id, receiver_id, message)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [connection_id, senderId, receiver_id, message.trim()]
        );

        res.status(201).json({
            message: "Message sent successfully",
            chat: result.rows[0]
        });

    } catch (error) {
        console.error("Send message error:", error.message);
        res.status(500).json({
            message: "Failed to send message"
        });
    }
});


// 2. Get unread message count
// IMPORTANT: This route must come before GET /:connectionId
router.get("/unread/count", authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;

        const result = await pool.query(
            `SELECT
                cr.id AS connection_id,
                COUNT(m.id)::INTEGER AS unread_count
             FROM connection_requests cr
             LEFT JOIN messages m
                ON m.connection_id = cr.id
                AND m.receiver_id = $1
                AND m.is_read = FALSE
             WHERE cr.status = 'accepted'
             AND (cr.sender_id = $1 OR cr.receiver_id = $1)
             GROUP BY cr.id
             ORDER BY cr.id`,
            [userId]
        );

        res.status(200).json(result.rows);

    } catch (error) {
        console.error("Unread count error:", error.message);
        res.status(500).json({
            message: "Failed to fetch unread message count"
        });
    }
});


// 3. Mark received messages as read
router.patch("/:connectionId/read", authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const connectionId = req.params.connectionId;

        if (!/^\d+$/.test(connectionId) || Number(connectionId) <= 0) {
            return res.status(400).json({
                message: "Invalid connection ID"
            });
        }

        // Verify connection
        const connection = await pool.query(
            `SELECT id FROM connection_requests
             WHERE id = $1
             AND status = 'accepted'
             AND (sender_id = $2 OR receiver_id = $2)`,
            [connectionId, userId]
        );

        if (connection.rows.length === 0) {
            return res.status(403).json({
                message: "You cannot access this conversation"
            });
        }

        // Update unread messages received by this user
        const result = await pool.query(
            `UPDATE messages
             SET is_read = TRUE
             WHERE connection_id = $1
             AND receiver_id = $2
             AND is_read = FALSE
             RETURNING id`,
            [connectionId, userId]
        );

        res.status(200).json({
            message: "Messages marked as read",
            updatedCount: result.rowCount
        });

    } catch (error) {
        console.error("Mark messages as read error:", error.message);
        res.status(500).json({
            message: "Failed to update message status"
        });
    }
});


// 4. Get conversation history
router.get("/:connectionId", authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const connectionId = req.params.connectionId;

        if (!/^\d+$/.test(connectionId) || Number(connectionId) <= 0) {
            return res.status(400).json({
                message: "Invalid connection ID"
            });
        }

        // Verify connection
        const connection = await pool.query(
            `SELECT id FROM connection_requests
             WHERE id = $1
             AND status = 'accepted'
             AND (sender_id = $2 OR receiver_id = $2)`,
            [connectionId, userId]
        );

        if (connection.rows.length === 0) {
            return res.status(403).json({
                message: "You cannot access this conversation"
            });
        }

        // Fetch messages
        const result = await pool.query(
            `SELECT
                m.id,
                m.sender_id,
                m.receiver_id,
                m.message,
                m.is_read,
                m.created_at,
                u.name AS sender_name
             FROM messages m
             JOIN users u ON m.sender_id = u.id
             WHERE m.connection_id = $1
             ORDER BY m.created_at ASC`,
            [connectionId]
        );

        res.status(200).json(result.rows);

    } catch (error) {
        console.error("Fetch messages error:", error.message);
        res.status(500).json({
            message: "Failed to fetch messages"
        });
    }
});


export default router;
