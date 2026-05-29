const userModel = require('../models/user.model');
const jwt = require('jsonwebtoken');
const emailService = require('../services/email.service');
const tokenBlacklistModel = require('../models/blacklist.model');

/**
 *  - User Registration Controller 
 *  - POST /api/auth/register
*/
async function userRegisterController(req, res) {

    const { email, name, password } = req.body;

    const userExists = await userModel.findOne({ 
        email 
    });

    if (userExists) {
        // 422 Unprocessable Entity - Email already exists
        return res.status(422).json({
            message: 'Email already exists',
            status: "failed"
        });
    }

    const newUser = new userModel({
        email,
        name,
        password
    });

    await newUser.save();

    const token = jwt.sign({ userId: newUser._id }, process.env.JWT_SECRET, { expiresIn: '3d' });

    res.cookie('token', token);

    res.status(201).json({
        message: 'User registered successfully',
        user: {
            _id: newUser._id,
            email: newUser.email,
            name: newUser.name
        },
        token
    });

    // Send registration email
    await emailService.sendRegistrationEmail(newUser.email, newUser.name);
}

/**
 * 
 * - User Login Controller
 * - POST /api/auth/login
 */

async function userLoginController(req, res) {

    const { email, password } = req.body;

    const user = await userModel.findOne({ email }).select('+password'); // Include password for comparison

    if (!user) {
        // 401 Unauthorized - Invalid email or password
        return res.status(401).json({
            message: 'Invalid email or password',
            status: "failed"
        });
    }

    // Check if the provided password matches the user's password
    const isMatch = await user.comparePassword(password);

    if (!isMatch) {
        // 401 Unauthorized - Invalid email or password
        return res.status(401).json({
            message: 'Invalid email or password',
            status: "failed"
        });
    }

    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '3d' });

    res.cookie('token', token);

    res.status(200).json({
        message: 'User logged in successfully',
        user: {
            _id: user._id,
            email: user.email,
            name: user.name
        },
        token
    });
}

/**
 * - User Logout Controller
 * - POST /api/auth/logout 
 */

async function userLogoutController(req, res) {
    const token = req.cookies.token || req.headers.authorization?.split(' ')[1];

    if (!token) {
        return res.status(200).json({
            message: 'User already logged out',
        });
    }

    res.clearCookie('token');

    await tokenBlacklistModel.create({
        token: token
    });

    res.status(200).json({
        message: 'User logged out successfully',
    });
}


module.exports = {
    userRegisterController,
    userLoginController,
    userLogoutController
};