
import jwt from "jsonwebtoken";

function authenticateToken(req, res, next) {
    const authHeader = req.headers.authorization;

    console.log("Authorization header:", authHeader ? "Received" : "Missing");
    console.log("JWT secret loaded:", !!process.env.JWT_SECRET);

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            message: "Bearer token required"
        });
    }

    const token = authHeader.substring(7);

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        console.log("JWT verification successful!");
        console.log("Logged-in user ID:", decoded.id);

        req.user = decoded;
        next();

    } catch (error) {
        console.log("JWT verification error:", error.message);

        return res.status(403).json({
            message: "Invalid or expired token"
        });
    }
}

export default authenticateToken;
