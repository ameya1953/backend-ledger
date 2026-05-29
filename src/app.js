const express = require('express');
const cookieParser = require('cookie-parser');

const app = express();


app.use(express.json());
app.use(cookieParser());

/**
 * - Import Routes
 */
const authRouter = require('./routes/auth.routes');
const accountRouter = require('./routes/account.routes');
const transactionRoutes = require('./routes/transaction.routes');



/**
 * - Use Routes
 */

app.get('/', (req, res) => {
    res.send('Welcome to the Banking API');
});


app.use('/auth', authRouter);
app.use('/api/auth', authRouter);
app.use('/api/accounts', accountRouter);
app.use('/api/transactions', transactionRoutes);


module.exports = app;