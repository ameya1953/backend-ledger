const mongoose = require('mongoose');


const ledgerSchema = new mongoose.Schema({
    account: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'account',
        required: [ true, 'Ledger must have an account' ],
        index: true,
        immutable: true // Once set, the account field cannot be changed
    },
    amount: {
        type: Number,
        required: [ true, 'Amount is required' ],
        immutable: true, // Once set, the amount field cannot be changed
        // min: [ 0, 'Amount must be a positive number' ]
    },
    transaction: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'transaction',
        required: [ true, 'Ledger must be associated with a transaction' ],
        index: true,
        immutable: true // Once set, the transaction field cannot be changed
    },
    type: {
        type: String,
        enum: {
            values: [ 'DEBIT', 'CREDIT' ],
            message: 'Type must be either DEBIT or CREDIT'
        },
        required: [ true, 'Type is required' ],
        immutable: true // Once set, the type field cannot be changed
    }
});

function preventLedgerModification() {
    throw new Error('Ledger entries cannot be modified after creation');
}

ledgerSchema.pre('findOneAndUpdate', preventLedgerModification);
ledgerSchema.pre('updateOne', preventLedgerModification);
ledgerSchema.pre('deleteOne', preventLedgerModification);
ledgerSchema.pre('remove', preventLedgerModification);  
ledgerSchema.pre('deleteMany', preventLedgerModification);
ledgerSchema.pre('updateMany', preventLedgerModification);
ledgerSchema.pre('findOneAndDelete', preventLedgerModification);
ledgerSchema.pre('findOneAndReplace', preventLedgerModification);

const ledgerModel = mongoose.model('ledger', ledgerSchema);

module.exports = ledgerModel;
