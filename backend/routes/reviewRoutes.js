
import express from "express";
import pool from "../config/db.js";
import authenticateToken from "../middleware/authenticateToken.js";

const router = express.Router();


// =================================
// 1. CHECK REVIEW STATUS
// =================================

router.get(
    "/session/:sessionId/status",
    authenticateToken,
    async (req, res) => {

        try {

            const sessionId = Number(req.params.sessionId);
            const reviewerId = req.user.id;

            if (!Number.isInteger(sessionId) || sessionId <= 0) {
                return res.status(400).json({
                    message: "Invalid session ID"
                });
            }

            const result = await pool.query(
                `SELECT id
                 FROM reviews
                 WHERE session_id = $1
                   AND reviewer_id = $2`,
                [sessionId, reviewerId]
            );

            res.status(200).json({
                has_reviewed: result.rows.length > 0
            });

        } catch (error) {

            console.error("Review status error:", error.message);

            res.status(500).json({
                message: "Failed to check review status"
            });

        }

    }
);


// =================================
// 2. SUBMIT A REVIEW
// =================================

router.post("/", authenticateToken, async (req, res) => {

    try {

        const reviewerId = req.user.id;
        const { session_id, rating, feedback } = req.body;


        // Validate required fields

        if (!session_id || !rating) {
            return res.status(400).json({
                message: "Session ID and rating are required"
            });
        }


        // Validate rating

        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            return res.status(400).json({
                message: "Rating must be an integer between 1 and 5"
            });
        }


        // Validate feedback

        if (
            feedback &&
            (typeof feedback !== "string" || feedback.length > 1000)
        ) {
            return res.status(400).json({
                message: "Feedback must be text with at most 1000 characters"
            });
        }


        // Check completed session and participation

        const sessionResult = await pool.query(
            `SELECT
                s.id,
                cr.sender_id,
                cr.receiver_id
             FROM sessions s
             JOIN connection_requests cr
                ON s.connection_id = cr.id
             WHERE s.id = $1
               AND s.status = 'completed'
               AND $2 IN (cr.sender_id, cr.receiver_id)`,
            [session_id, reviewerId]
        );


        if (sessionResult.rows.length === 0) {
            return res.status(403).json({
                message: "You can review only completed sessions you participated in"
            });
        }


        const session = sessionResult.rows[0];


        // Find the other participant

        const revieweeId =
            Number(session.sender_id) === Number(reviewerId)
                ? session.receiver_id
                : session.sender_id;


        // Insert review into database

        const result = await pool.query(
            `INSERT INTO reviews
                (session_id, reviewer_id, reviewee_id, rating, feedback)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING *`,
            [
                session_id,
                reviewerId,
                revieweeId,
                rating,
                feedback?.trim() || null
            ]
        );


        res.status(201).json({
            message: "Review submitted successfully",
            review: result.rows[0]
        });

    } catch (error) {

        if (error.code === "23505") {
            return res.status(409).json({
                message: "You have already reviewed this session"
            });
        }

        console.error("Review submission error:", error.message);

        res.status(500).json({
            message: "Failed to submit review"
        });

    }

});


// =================================
// 3. GET REVIEWS RECEIVED BY A USER
// =================================

router.get("/user/:userId", async (req, res) => {

    try {

        const userId = Number(req.params.userId);

        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({
                message: "Invalid user ID"
            });
        }


        const result = await pool.query(
            `SELECT
                r.id,
                r.rating,
                r.feedback,
                r.created_at,
                u.name AS reviewer_name
             FROM reviews r
             JOIN users u ON r.reviewer_id = u.id
             WHERE r.reviewee_id = $1
             ORDER BY r.created_at DESC`,
            [userId]
        );


        res.status(200).json(result.rows);

    } catch (error) {

        console.error("Fetch reviews error:", error.message);

        res.status(500).json({
            message: "Failed to fetch reviews"
        });

    }

});


// =================================
// 4. GET AVERAGE RATING
// =================================

router.get("/user/:userId/summary", async (req, res) => {

    try {

        const userId = Number(req.params.userId);

        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({
                message: "Invalid user ID"
            });
        }


        const result = await pool.query(
            `SELECT
                ROUND(AVG(rating), 1) AS average_rating,
                COUNT(*) AS total_reviews
             FROM reviews
             WHERE reviewee_id = $1`,
            [userId]
        );


        res.status(200).json(result.rows[0]);

    } catch (error) {

        console.error("Rating summary error:", error.message);

        res.status(500).json({
            message: "Failed to fetch rating summary"
        });

    }

});


// =================================
// EXPORT ROUTER
// =================================

export default router;
