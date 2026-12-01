import {readFile} from 'node:fs/promises';
import {pool} from './src/db.js';
try {
 await pool.query(await readFile(new URL('../database/002_sessions.sql',import.meta.url),'utf8'));
 console.log('Sessions migration applied; existing data preserved.');
} finally {await pool.end()}
