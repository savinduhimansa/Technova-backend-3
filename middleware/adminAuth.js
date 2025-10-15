// middleware/adminAuth.js
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
dotenv.config();

/**
 * Verify JWT specifically for admins
 */
export const verifyAdminJWT = (req, res, next) => {
  const header = req.headers.authorization || req.header("Authorization");
  if (!header) return res.status(401).json({ message: "Missing token" });

  const token = header.startsWith("Bearer ") ? header.slice(7) : header;

  try {
    const decoded = jwt.verify(token, process.env.JWT_KEY);
    if (!decoded) return res.status(401).json({ message: "Invalid token" });

    req.user = {
      id: decoded.userId ?? decoded._id ?? decoded.id,
      email: decoded.email,
      role: decoded.role || "customer",
    };

    // Only allow admins
    if (req.user.role !== "admin") {
      return res.status(403).json({ message: "Admin access required" });
    }

    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};
