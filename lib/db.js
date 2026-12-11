import mongoose from 'mongoose';

const cached = global._mongoose || (global._mongoose = { conn: null, promise: null });

export async function connectDB() {
  if (cached.conn) return cached.conn;
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set');
  if (!cached.promise) cached.promise = mongoose.connect(uri).catch((e) => { cached.promise = null; throw e; });
  cached.conn = await cached.promise;
  return cached.conn;
}
