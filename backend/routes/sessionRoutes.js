
import express from "express";
import pool from "../config/db.js";
import authenticateToken from "../middleware/authenticateToken.js";

const router = express.Router();


// =================================
// 1. SCHEDULE A LEARNING SESSION
// =================================

router.post("/", authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;

        const {
            connection_id,
            title,
            description,
            scheduled_at,
            duration
        } = req.body;

        // Validate required fields
        if (!connection_id || !title || !scheduled_at) {
            return res.status(400).json({
                message: "Connection ID, title and scheduled date are required"
            });
        }

        // Validate date
        const sessionDate = new Date(scheduled_at);

        if (
            Number.isNaN(sessionDate.getTime()) ||
            sessionDate <= new Date()
        ) {
            return res.status(400).json({
                message: "Please provide a valid future date and time"
            });
        }

        // Validate duration
        const sessionDuration = duration ?? 60;

        if (
            !Number.isInteger(Number(sessionDuration)) ||
            Number(sessionDuration) <= 0 ||
            Number(sessionDuration) > 480
        ) {
            return res.status(400).json({
                message: "Duration must be between 1 and 480 minutes"
            });
        }

        // Verify accepted connection
        const connection = await pool.query(
            `SELECT id FROM connection_requests
             WHERE id = $1
             AND status = 'accepted'
             AND (sender_id = $2 OR receiver_id = $2)`,
            [connection_id, userId]
        );

        if (connection.rows.length === 0) {
            return res.status(403).json({
                message: "You can schedule sessions only with accepted connections"
            });
        }

        // Insert session
        const result = await pool.query(
            `INSERT INTO sessions
             (connection_id, title, description, scheduled_at, duration)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING *`,
            [
                connection_id,
                title.trim(),
                description || null,
                sessionDate,
                Number(sessionDuration)
            ]
        );

        res.status(201).json({
            message: "Session scheduled successfully",
            session: result.rows[0]
        });

    } catch (error) {
        console.error("Schedule session error:", error.message);

        res.status(500).json({
            message: "Failed to schedule session"
        });
    }
});


// =================================
// 2. GET ALL USER SESSIONS
// =================================

router.get("/", authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;

        const result = await pool.query(
            `SELECT
                s.id AS session_id,
                s.title,
                s.description,
                s.scheduled_at,
                s.duration,
                s.status,
                cr.id AS connection_id,
                CASE
                    WHEN cr.sender_id = $1 THEN receiver.name
                    ELSE sender.name
                END AS connected_user
             FROM sessions s
             JOIN connection_requests cr
                ON s.connection_id = cr.id
             JOIN users sender
                ON cr.sender_id = sender.id
             JOIN users receiver
                ON cr.receiver_id = receiver.id
             WHERE cr.sender_id = $1 OR cr.receiver_id = $1
             ORDER BY s.scheduled_at ASC`,
            [userId]
        );

        res.status(200).json(result.rows);

    } catch (error) {
        console.error("Fetch sessions error:", error.message);

        res.status(500).json({
            message: "Failed to fetch sessions"
        });
    }
});


// =================================
// 3. EDIT / RESCHEDULE SESSION
// =================================

router.patch("/:id", authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const sessionId = req.params.id;

        const {
            title,
            description,
            scheduled_at,
            duration
        } = req.body;

        // Validate session ID
        if (!/^\d+$/.test(sessionId)) {
            return res.status(400).json({
                message: "Invalid session ID"
            });
        }

        // Validate title
        if (!title || !title.trim()) {
            return res.status(400).json({
                message: "Session title is required"
            });
        }

        // Validate scheduled date
        const sessionDate = new Date(scheduled_at);

        if (
            !scheduled_at ||
            Number.isNaN(sessionDate.getTime()) ||
            sessionDate <= new Date()
        ) {
            return res.status(400).json({
                message: "Please provide a valid future date and time"
            });
        }

        // Validate duration
        if (
            !Number.isInteger(Number(duration)) ||
            Number(duration) < 1 ||
            Number(duration) > 480
        ) {
            return res.status(400).json({
                message: "Duration must be between 1 and 480 minutes"
            });
        }

        // Update only scheduled sessions belonging to the user
        const result = await pool.query(
            `UPDATE sessions s
             SET
                title = $1,
                description = $2,
                scheduled_at = $3,
                duration = $4
             FROM connection_requests cr
             WHERE s.connection_id = cr.id
             AND s.id = $5
             AND (cr.sender_id = $6 OR cr.receiver_id = $6)
             AND s.status = 'scheduled'
             RETURNING s.*`,
            [
                title.trim(),
                description?.trim() || null,
                sessionDate,
                Number(duration),
                sessionId,
                userId
            ]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Session not found or cannot be edited"
            });
        }

        res.status(200).json({
            message: "Session updated successfully",
            session: result.rows[0]
        });

    } catch (error) {
        console.error("Edit session error:", error.message);

        res.status(500).json({
            message: "Failed to edit session"
        });
    }
});


// =================================
// 4. UPDATE SESSION STATUS
// =================================

router.patch("/:id/status", authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const sessionId = req.params.id;

        // Validate session ID
        if (!/^\d+$/.test(sessionId)) {
            return res.status(400).json({
                message: "Invalid session ID"
            });
        }

        const { status } = req.body;

        // Validate status
        if (!["completed", "cancelled"].includes(status)) {
            return res.status(400).json({
                message: "Status must be completed or cancelled"
            });
        }

        // Update session status
        const result = await pool.query(
            `UPDATE sessions s
             SET status = $1
             FROM connection_requests cr
             WHERE s.connection_id = cr.id
             AND s.id = $2
             AND (cr.sender_id = $3 OR cr.receiver_id = $3)
             AND s.status = 'scheduled'
             RETURNING s.*`,
            [status, sessionId, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Session not found or cannot be updated"
            });
        }

        res.status(200).json({
            message: `Session ${status} successfully`,
            session: result.rows[0]
        });

    } catch (error) {
        console.error("Update session error:", error.message);

        res.status(500).json({
            message: "Failed to update session"
        });
    }
});


export default router;
