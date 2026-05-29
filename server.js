require('dotenv').config();
const app = require('./src/app');
const dns = require('dns');
const connectDB = require('./src/config/db');

// Change DNS
dns.setServers(['8.8.8.8', '1.1.1.1']);

// Connect to MongoDB
connectDB();



app.listen(3000, () => {
  console.log('Server is running on port 3000');
}); 

