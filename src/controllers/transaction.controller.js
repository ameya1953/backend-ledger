const transactionModel = require('../models/transaction.model');
const ledgerModel = require('../models/ledger.model');
const accountModel = require('../models/account.model');
const emailService = require('../services/email.service');
const mongoose = require('mongoose');

/**
 * - Create a new transaction
 * - The 10-step transfer flow:
    * 1. Validate request
    * 2. Validate idempotency key
    * 3. Check account status
    * 4. Derive sender balance from ledger
    * 5. Create transaction with PENDING status
    * 6. Create ledger entry for sender (DEBIT)
    * 7. Create ledger entry for receiver (CREDIT)
    * 8. Update transaction status to COMPLETED
    * 9. Commit MongoDB session
    * 10. send email notification
 */

async function createTransaction(req, res) {

    /**
     * 1. Validate request
     */

    const { fromAccount, toAccount, amount, idempotencyKey } = req.body;

    if (!fromAccount || !toAccount || !amount || !idempotencyKey) {
        return res.status(400).json({
            message: 'Missing required fields',
            status: "failed"
        });
    }

    const fromUserAccount = await accountModel.findOne({
        _id: fromAccount,
    })

    const toUserAccount = await accountModel.findOne({
        _id: toAccount,
    })

    if (!fromUserAccount || !toUserAccount) {
        return res.status(404).json({
            message: 'One or both accounts not found',
            status: "failed"
        });
    }

    /**
     * 2. Validate idempotency key
     */

    const isTransactionWithIdempotencyKeyExists = await transactionModel.findOne({ 
        idempotencyKey:idempotencyKey 
    });
    if (isTransactionWithIdempotencyKeyExists) {
        if (isTransactionWithIdempotencyKeyExists.status === 'COMPLETED') {
            return res.status(200).json({
                message: 'Transaction already completed',
                transaction: isTransactionWithIdempotencyKeyExists
            });
        }
        if(isTransactionWithIdempotencyKeyExists.status === 'PENDING') {
            return res.status(200).json({
                message: 'Transaction is still pending',
            });
        }
        if(isTransactionWithIdempotencyKeyExists.status === 'FAILED') {
            return res.status(500).json({
                message: 'Transaction failed previously. Please try again.',
            });
        }
        if(isTransactionWithIdempotencyKeyExists.status === 'REVERSED') {
            return res.status(500).json({
                message: 'Transaction was reversed previously. Please try again.',
            });
        }
    }

    /**
     * 3. Check account status
     */

    if (fromUserAccount.status !== 'ACTIVE' || toUserAccount.status !== 'ACTIVE') {
        return res.status(400).json({
            message: 'One or both accounts are not active',
        });
    }

    /**
     * 4. Derive sender balance from ledger
     */

    const balance = await fromUserAccount.getBalance();

    if (balance < amount) {
        res.status(400).json({
            message: `Insufficient balance. Current balance is ${balance}. Requested amount is ${amount}.`,
        });
    }
    /**
         * 5. Create transaction with PENDING status
         */
    let transaction;
    try {
        

        const session = await mongoose.startSession();
        session.startTransaction();

        transaction = (await transactionModel.create([{
            fromAccount,
            toAccount,
            amount,
            idempotencyKey,
            status: 'PENDING'
        }], { session }))[0];

        const debitLedgerEntry = await ledgerModel.create([{
            account: fromAccount,
            amount: amount,
            transaction: transaction._id,
            type: 'DEBIT'
        }], { session });

        await (() => {
            return new Promise((resolve) => setTimeout(resolve, 15 * 1000)) // Simulate delay for testing idempotency
        })()

        const creditLedgerEntry = await ledgerModel.create([{
            account: toAccount,
            amount: amount,
            transaction: transaction._id,
            type: 'CREDIT'
        }], { session });

        await transactionModel.findOneAndUpdate(
            { _id: transaction._id },
            { status: 'COMPLETED' },
            { session}
        );

        transaction.status = 'COMPLETED';
        await transaction.save({ session });

        await session.commitTransaction();
        session.endSession();
}   catch (error) {
        return res.status(400).json({
            message: "Transaction is pending due to some issue. Please try again after some time.",
        });
    }

    /**
     * 10. send email notification
     */

    await emailService.sendTransactionEmail(req.user.email, req.user.name, amount, toAccount);

    res.status(201).json({
        message: 'Transaction completed successfully',
        transaction
    });
}

async function createInitialFundsTransaction(req, res) {
    const { toAccount, amount, idempotencyKey } = req.body;

    if (!toAccount || !amount || !idempotencyKey) {
        return res.status(400).json({
            message: 'Missing required fields',
            status: "failed"
        });
    }

    const toUserAccount = await accountModel.findOne({
        _id: toAccount,
    })

    if (!toUserAccount) {
        return res.status(404).json({
            message: 'Target account not found',
        });
    }

    const froUserAccount = await accountModel.findOne({
        // systemUser: true,
        user: req.user._id
    })

    if (!froUserAccount) {
        return res.status(404).json({
            message: 'System account not found for the user',
        });
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    const transaction = new transactionModel({
        fromAccount: froUserAccount._id,
        toAccount,
        amount,
        idempotencyKey,
        status: 'PENDING'
    });

    const debitLedgerEntry = await ledgerModel.create([{
        account: froUserAccount._id,
        amount: amount,
        transaction: transaction._id,
        type: 'DEBIT'
    }], { session });

    const creditLedgerEntry = await ledgerModel.create([{
        account: toAccount,
        amount: amount,
        transaction: transaction._id,
        type: 'CREDIT'
    }], { session });

    transaction.status = 'COMPLETED';
    await session.commitTransaction();
    session.endSession();

    return res.status(201).json({
        message: 'Initial funds transaction completed successfully',
        transaction: transaction
    });
}

module.exports = {
    createTransaction,
    createInitialFundsTransaction
};
