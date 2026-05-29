const express = require('express');
const authMiddleware = require('../middlewares/auth.middleware');
const accountController = require('../controllers/account.controller');

const router = express.Router();

/**
 * - POST /api/accounts/
 * - Create a new account
 * - Protected Route - Requires Authentication
 */
router.post('/', authMiddleware.authMiddleware, accountController.createAccountController);


/**
 * - GET /api/accounts/
 * - Get all accounts for the authenticated user
 * - Protected Route - Requires Authentication
 */
router.get('/', authMiddleware.authMiddleware, accountController.getUserAccountsController);

/**
 * -GET /api/accounts/balance/:accountId
 */
router.get('/balance/:accountId', authMiddleware.authMiddleware, accountController.getAccountBalanceController);

module.exports = router;