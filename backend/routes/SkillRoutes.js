
import express from "express";
import pool from "../config/db.js";
import authenticateToken from "../middleware/authenticateToken.js";

const router = express.Router();


// =================================
// 1. GET ALL AVAILABLE SKILLS
// =================================

router.get("/", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM skills ORDER BY id"
        );

        res.status(200).json(result.rows);

    } catch (error) {
        console.error("Fetch skills error:", error.message);

        res.status(500).json({
            message: "Failed to fetch skills"
        });
    }
});


// =================================
// 2. CREATE A NEW SKILL DYNAMICALLY
// =================================

router.post("/", authenticateToken, async (req, res) => {
    try {
        const { name, category } = req.body;

        // Validate input
        if (
            typeof name !== "string" ||
            typeof category !== "string" ||
            !name.trim() ||
            !category.trim()
        ) {
            return res.status(400).json({
                message: "Valid skill name and category are required"
            });
        }

        const skillName = name.trim();
        const skillCategory = category.trim();

        // Check duplicate skill (case-insensitive)
        const existingSkill = await pool.query(
            `SELECT * FROM skills
             WHERE LOWER(name) = LOWER($1)`,
            [skillName]
        );

        if (existingSkill.rows.length > 0) {
            return res.status(409).json({
                message: "This skill already exists",
                skill: existingSkill.rows[0]
            });
        }

        // Insert new skill
        const result = await pool.query(
            `INSERT INTO skills (name, category)
             VALUES ($1, $2)
             RETURNING *`,
            [skillName, skillCategory]
        );

        res.status(201).json({
            message: "New skill created successfully",
            skill: result.rows[0]
        });

    } catch (error) {
        // Handle database duplicate constraint
        if (error.code === "23505") {
            return res.status(409).json({
                message: "This skill already exists"
            });
        }

        console.error("Create skill error:", error.message);

        res.status(500).json({
            message: "Failed to create skill"
        });
    }
});


// =================================
// 3. ADD SKILL TO LOGGED-IN USER
// =================================

router.post("/my-skills", authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const { skill_id, skill_type } = req.body;

        if (!skill_id || !skill_type) {
            return res.status(400).json({
                message: "Skill ID and skill type are required"
            });
        }

        if (!["teach", "learn"].includes(skill_type)) {
            return res.status(400).json({
                message: "Skill type must be teach or learn"
            });
        }

        const skillResult = await pool.query(
            "SELECT id FROM skills WHERE id = $1",
            [skill_id]
        );

        if (skillResult.rows.length === 0) {
            return res.status(404).json({
                message: "Skill not found"
            });
        }

        const result = await pool.query(
            `INSERT INTO user_skills (user_id, skill_id, skill_type)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [userId, skill_id, skill_type]
        );

        res.status(201).json({
            message: "Skill added to your profile successfully",
            userSkill: result.rows[0]
        });

    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                message: "This skill is already added to your profile"
            });
        }

        console.error("Add user skill error:", error.message);

        res.status(500).json({
            message: "Failed to add skill to profile"
        });
    }
});


// =================================
// 4. GET LOGGED-IN USER'S SKILLS
// =================================

router.get("/my-skills", authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;

        const result = await pool.query(
            `SELECT
                us.id,
                s.id AS skill_id,
                s.name,
                s.category,
                us.skill_type
             FROM user_skills us
             JOIN skills s ON us.skill_id = s.id
             WHERE us.user_id = $1
             ORDER BY us.id`,
            [userId]
        );

        res.status(200).json(result.rows);

    } catch (error) {
        console.error("Fetch my skills error:", error.message);

        res.status(500).json({
            message: "Failed to fetch your skills"
        });
    }
});


// =================================
// 5. DELETE SKILL FROM USER PROFILE
// =================================

router.delete("/my-skills/:id", authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const userSkillId = req.params.id;

        const result = await pool.query(
            `DELETE FROM user_skills
             WHERE id = $1 AND user_id = $2
             RETURNING *`,
            [userSkillId, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Skill not found in your profile"
            });
        }

        res.status(200).json({
            message: "Skill removed from your profile successfully"
        });

    } catch (error) {
        console.error("Delete my skill error:", error.message);

        res.status(500).json({
            message: "Failed to remove skill"
        });
    }
});


// =================================
// 6. GET LEARNERS WITH SKILLS AND REVIEWS
// =================================

router.get("/learners", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                u.id,
                u.name,
                u.email,

                COALESCE(
                    (
                        SELECT JSON_AGG(
                            JSON_BUILD_OBJECT(
                                'name', s.name,
                                'category', s.category,
                                'skill_type', us.skill_type
                            )
                        )
                        FROM user_skills us
                        JOIN skills s ON us.skill_id = s.id
                        WHERE us.user_id = u.id
                    ),
                    '[]'::json
                ) AS skills,

                COALESCE(
                    (
                        SELECT ROUND(AVG(r.rating), 1)
                        FROM reviews r
                        WHERE r.reviewee_id = u.id
                    ),
                    0
                ) AS average_rating,

                (
                    SELECT COUNT(*)::int
                    FROM reviews r
                    WHERE r.reviewee_id = u.id
                ) AS total_reviews,

                COALESCE(
                    (
                        SELECT JSON_AGG(
                            JSON_BUILD_OBJECT(
                                'rating', r.rating,
                                'feedback', r.feedback,
                                'reviewer_name', reviewer.name,
                                'created_at', r.created_at
                            )
                            ORDER BY r.created_at DESC
                        )
                        FROM reviews r
                        JOIN users reviewer
                            ON reviewer.id = r.reviewer_id
                        WHERE r.reviewee_id = u.id
                    ),
                    '[]'::json
                ) AS reviews

            FROM users u
            ORDER BY u.id`
        );

        res.status(200).json(result.rows);

    } catch (error) {
        console.error("Fetch learners error:", error.message);

        res.status(500).json({
            message: "Failed to fetch learner profiles"
        });
    }
});


// =================================
// EXPORT ROUTER
// =================================

export default router;
