const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
    fromAccount: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'account',
        required: [ true, 'Transaction must have a fromAccount' ],
        index: true  // Indexing the fromAccount field for faster queries
    },
    toAccount: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'account',
        required: [ true, 'Transaction must have a toAccount' ],
        index: true  // Indexing the toAccount field for faster queries
    },
    status: {
        type: String,
        enum: {
            values: [ 'PENDING', 'COMPLETED', 'FAILED', 'REVERSED' ],
            message: 'Status must be either PENDING, COMPLETED, FAILED, or REVERSED',
        },
        default: 'PENDING'
    },
    amount: {
        type: Number,
        required: [ true, 'Amount is required' ],
        min: [ 0, 'Amount must be a positive number' ]
    },
    idempotencyKey: {
        type: String,
        required: [ true, 'Idempotency key is required' ],
        index: true, // Indexing the idempotencyKey field for faster queries
        unique: true // Ensure that the idempotencyKey is unique to prevent duplicate transactions
    }
},{ 
    timestamps: true // Automatically add createdAt and updatedAt fields
});

const transactionModel = mongoose.model('transaction', transactionSchema);

module.exports = transactionModel;