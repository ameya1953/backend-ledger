const mongoose = require('mongoose');
const ledgerModel = require('./ledger.model');

const accountSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'user',
        required:[ true, 'Account must belong to a user' ],
        index: true  // Works on the principle of B+ tree, which allows for efficient querying and sorting of data. 
        // It is particularly beneficial for fields that are frequently used in search queries or as foreign keys, 
        // as it can significantly speed up the retrieval of related documents.
    },
    status: {
        type: String,
        enum: {
            values: [ 'ACTIVE', 'FROZEN', 'CLOSED' ],
            message: 'Status must be either ACTIVE, FROZEN, or CLOSED',
        },
        default: 'ACTIVE'
    },
    currency: {
        type: String,
        required: [ true, 'Currency is required' ],
        default: 'INR'
    }
},{ 
    timestamps: true // Automatically add createdAt and updatedAt fields
});

// Create a compound index on the user and status fields to optimize queries that filter by both fields
accountSchema.index({ user: 1, status: 1 }); // Create an index on the user and status fields for faster queries

accountSchema.methods.getBalance = async function() {

    const balanceData = await ledgerModel.aggregate([
        { $match: { account: this._id } }, // Match ledger entries for this account
        {
            $group: {
                _id:null,
                totalDebit: {
                    $sum: {
                        $cond: [ 
                            { $eq: [ '$type', 'DEBIT' ] }, 
                            '$amount', 
                            0 
                        ] // Sum amounts where type is DEBIT
                 }
                },
                totalCredit: {
                    $sum: {
                        $cond: [ 
                            { $eq: [ '$type', 'CREDIT' ] }, 
                            '$amount', 
                            0 
                        ] // Sum amounts where type is CREDIT
                    }
                }
            }
        },
        {
            $project: {
                _id: 0,
                balance: { $subtract: [ '$totalCredit', '$totalDebit' ] } // Calculate balance as totalCredit - totalDebit
            }
        }
    ])

    return balanceData.length > 0 ? balanceData[0].balance : 0; // Return the calculated balance or 0 if no entries
};

const accountModel = mongoose.model('account', accountSchema);

module.exports = accountModel;