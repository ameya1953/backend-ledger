const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
    email: {
        type: String,
        required: [ true, 'Email is required'],
        trim: true,
        lowercase: true,
        match: [ /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Please fill a valid email address' ],
        unique: [   true, 'Email already exists' ]
    },
    name: {
        type: String,
        required: [ true, 'Name is required']
    },
    password: {
        type: String,
        required: [ true, 'Password is required'],
        minlength: [ 6, 'Password must be at least 6 characters long' ],
        select: false  // Do not return password by default
    },
    systemUser: {
        type: Boolean,
        default: false,
        immutable: true, // Once set, the systemUser field cannot be changed
        select: false  // Do not return systemUser field by default
    },
}, { timestamps: true });  // Automatically add createdAt and updatedAt fields

userSchema.pre('save', async function() {
    // Hash the password before saving
    if (!this.isModified('password')) return next();

    this.password = await bcrypt.hash(this.password, 10);
    return;
});

// Method to compare password for login
userSchema.methods.comparePassword = async function(candidatePassword) {
    return await bcrypt.compare(candidatePassword, this.password);
};

const userModel = mongoose.model('user', userSchema);

module.exports = userModel;