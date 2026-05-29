const mongoose = require('mongoose');


const tokenBlacklistSchema = new mongoose.Schema({
    token: {
        type: String,
        required: [ true, 'Token is required' ],
        unique: [ true, 'Token already exists in blacklist' ],
    }
},{
    timestamps: true // Automatically add createdAt and updatedAt fields
})

tokenBlacklistSchema.index({ createdAt: 1 }, {
    expireAfterSeconds: 60 * 60 * 24 * 3 // Automatically remove documents after 3 days (token expiration time)
});

const tokenBlacklistModel = mongoose.model('tokenBlacklist', tokenBlacklistSchema);

module.exports = tokenBlacklistModel;