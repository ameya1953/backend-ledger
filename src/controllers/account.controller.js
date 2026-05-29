const accountModel = require('../models/account.model');

async function createAccountController(req, res) {

    const user = req.user; // Get authenticated user from request

    const account = await accountModel.create({
        user: user._id, // Associate account with authenticated user
    });

    res.status(201).json({
        message: 'Account created successfully',
        account
    });
}

async function getUserAccountsController(req, res) {

    const accounts = await accountModel.find({ user: req.user._id }); // Find accounts for authenticated user

    res.status(200).json({
        message: 'Accounts retrieved successfully',
        accounts
    });
}

async function getAccountBalanceController(req, res) {

    const {accountId} = req.params;

    const account = await accountModel.findOne({ 
        _id: accountId,
        user: req.user._id // Ensure the account belongs to the authenticated user
    });

    if (!account) {
        return res.status(404).json({
            message: 'Account not found'
        });
    }

    const balance = await account.getBalance(); // Use the getBalance method defined in the account model

    res.status(200).json({
        message: 'Account balance retrieved successfully',
        balance
    });
}

module.exports = {
    createAccountController,
    getUserAccountsController,
    getAccountBalanceController
}