import {readFileSync} from 'node:fs'
import {Pool} from 'pg'
const url=process.env.ADMIN_DATABASE_URL||process.env.DATABASE_URL
if(!url)throw new Error('Set ADMIN_DATABASE_URL to a database-owner connection.')
const pool=new Pool({connectionString:url,...(process.env.PG_CA_CERT?{ssl:{ca:process.env.PG_CA_CERT.replace(/\\n/g,'\n'),rejectUnauthorized:true}}:{})})
const c=await pool.connect()
try{await c.query('BEGIN');await c.query(readFileSync('db/schema.sql','utf8'));await c.query(readFileSync('db/postgres.sql','utf8'));await c.query('COMMIT');console.log('Schema v1 migration complete.')}
catch(e){await c.query('ROLLBACK');throw e}
finally{c.release();await pool.end()}
