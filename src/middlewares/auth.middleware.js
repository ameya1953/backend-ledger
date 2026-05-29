const userModel = require('../models/user.model');
const jwt = require('jsonwebtoken');
const tokenBlacklistModel = require('../models/blacklist.model');


async function authMiddleware(req, res, next) {

    const token = req.cookies.token || req.headers.authorization?.split(' ')[1];

    if (!token) {
        return res.status(401).json({
            message: 'Unauthorized - No token provided',
            status: "failed"
        });
    }

    const isBlacklisted = await tokenBlacklistModel.findOne({ token });

    if (isBlacklisted) {
        return res.status(401).json({
            message: 'Unauthorized - Token is blacklisted',
        });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await userModel.findById(decoded.userId);

        req.user = user; // Attach user to request object for use in controllers

        return next();

    } catch (error) {
        return res.status(401).json({
            message: 'Unauthorized - Invalid token',
            status: "failed"
        });
    }
}

async function authSystemUserMiddleware(req, res, next) {

    const token = req.cookies.token || req.headers.authorization?.split(' ')[1];

    if (!token) {
        return res.status(401).json({
            message: 'Unauthorized - No token provided',
        });
    }

    const isBlacklisted = await tokenBlacklistModel.findOne({ token});

    if (isBlacklisted) {
        return res.status(401).json({
            message: 'Unauthorized - Token is blacklisted',
        });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await userModel.findById(decoded.userId).select('+systemUser');

        if (!user || !user.systemUser) {
            return res.status(403).json({
                message: 'Forbidden - Not a system user',
            });
        }

        req.user = user;
        return next();

    } catch (error) {
        return res.status(401).json({
            message: 'Unauthorized - Invalid token',
        });
    }
}

module.exports = {
    authMiddleware,
    authSystemUserMiddleware
}
