import 'dotenv/config';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import api from './routes/api.js';
import { attachSocket } from './socket.js';

const app = express();
const server = http.createServer(app);
const port = Number(process.env.PORT || 4000);
app.set('trust proxy', 1);
app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(',') || true }));
app.use(express.json({ limit: '64kb' }));
app.use('/api', api);
app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(error.status || 400).json({ error: error.message || 'Request failed.' });
});

await attachSocket(server, { origin: process.env.CLIENT_ORIGIN });
if (process.env.MONGODB_URI) {
  try { await mongoose.connect(process.env.MONGODB_URI); console.log('MongoDB connected'); }
  catch (error) { console.warn('MongoDB unavailable; API remains up but database routes need a connection:', error.message); }
}
server.listen(port, () => console.log(`Godavari Response API listening on http://localhost:${port}`));
