const express=require('express');
const cors=require('cors');
const bcrypt=require('bcryptjs');
const jwt=require('jsonwebtoken');
const {Pool}=require('pg');
const crypto=require('crypto');
const app=express();
const PORT=process.env.PORT||10000;
const JWT_SECRET=process.env.JWT_SECRET||process.env.DATABASE_URL;
if(!process.env.DATABASE_URL||!JWT_SECRET) throw new Error('DATABASE_URL e JWT_SECRET são obrigatórios');
const pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.DATABASE_URL.includes('localhost')?false:{rejectUnauthorized:false},max:5,idleTimeoutMillis:10000,connectionTimeoutMillis:10000});
app.use(cors({origin:true,methods:['GET','POST','DELETE','OPTIONS'],allowedHeaders:['Content-Type','Authorization']}));
app.use(express.json({limit:'20kb'}));
const clean=s=>String(s||'').trim();
async function init(){await pool.query(`
CREATE TABLE IF NOT EXISTS demo_users(
 id UUID PRIMARY KEY,
 username VARCHAR(32) UNIQUE NOT NULL,
 password_hash TEXT NOT NULL,
 display_name VARCHAR(80) NOT NULL,
 balance NUMERIC(12,2) NOT NULL DEFAULT 2450.00,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS demo_recipients(
 id UUID PRIMARY KEY,
 user_id UUID NOT NULL REFERENCES demo_users(id) ON DELETE CASCADE,
 recipient_name VARCHAR(90) NOT NULL,
 institution VARCHAR(90) NOT NULL,
 pix_key VARCHAR(120) NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 UNIQUE(user_id,pix_key)
);
CREATE TABLE IF NOT EXISTS demo_transfers(
 id UUID PRIMARY KEY,
 user_id UUID NOT NULL REFERENCES demo_users(id) ON DELETE CASCADE,
 recipient_name VARCHAR(90) NOT NULL,
 institution VARCHAR(90) NOT NULL,
 pix_key_masked VARCHAR(120) NOT NULL,
 amount NUMERIC(12,2) NOT NULL,
 receipt_code VARCHAR(32) UNIQUE NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`)}
function auth(req,res,next){try{const h=req.headers.authorization||'';const token=h.startsWith('Bearer ')?h.slice(7):'';req.user=jwt.verify(token,JWT_SECRET);next()}catch{res.status(401).json({error:'Sessão demonstrativa inválida. Entre novamente.'})}}
app.get('/health',(_req,res)=>res.json({ok:true,app:'Recomeça Demo API',mode:'DEMO'}));
app.post('/api/register',async(req,res)=>{try{const username=clean(req.body.username).toLowerCase(),displayName=clean(req.body.displayName),password=String(req.body.password||'');if(!/^[a-z0-9_.-]{3,32}$/.test(username))return res.status(400).json({error:'Usuário: use 3 a 32 caracteres (letras, números, ponto, hífen ou _).'});if(displayName.length<2||displayName.length>80)return res.status(400).json({error:'Informe um nome de exibição válido.'});if(password.length<8||password.length>72)return res.status(400).json({error:'A senha deve ter de 8 a 72 caracteres.'});const id=crypto.randomUUID(),hash=await bcrypt.hash(password,12);const q=await pool.query('INSERT INTO demo_users(id,username,password_hash,display_name) VALUES($1,$2,$3,$4) RETURNING id,username,display_name,balance',[id,username,hash,displayName]);const user=q.rows[0],token=jwt.sign({id:user.id,username:user.username},JWT_SECRET,{expiresIn:'7d'});res.status(201).json({token,user})}catch(e){if(e.code==='23505')return res.status(409).json({error:'Esse usuário já está cadastrado.'});console.error(e);res.status(500).json({error:'Não foi possível criar a conta demo.'})}});
app.post('/api/login',async(req,res)=>{try{const username=clean(req.body.username).toLowerCase(),password=String(req.body.password||'');const q=await pool.query('SELECT id,username,display_name,balance,password_hash FROM demo_users WHERE username=$1',[username]);if(!q.rowCount||!await bcrypt.compare(password,q.rows[0].password_hash))return res.status(401).json({error:'Usuário ou senha incorretos.'});const u=q.rows[0],token=jwt.sign({id:u.id,username:u.username},JWT_SECRET,{expiresIn:'7d'});delete u.password_hash;res.json({token,user:u})}catch(e){console.error(e);res.status(500).json({error:'Falha ao entrar na conta.'})}});
app.get('/api/me',auth,async(req,res)=>{const q=await pool.query('SELECT id,username,display_name,balance FROM demo_users WHERE id=$1',[req.user.id]);if(!q.rowCount)return res.status(404).json({error:'Conta não encontrada.'});res.json(q.rows[0])});
app.get('/api/recipients',auth,async(req,res)=>{const q=await pool.query('SELECT id,recipient_name,institution,pix_key,created_at FROM demo_recipients WHERE user_id=$1 ORDER BY created_at DESC',[req.user.id]);res.json(q.rows)});
app.post('/api/recipients',auth,async(req,res)=>{try{const name=clean(req.body.name),institution=clean(req.body.institution),key=clean(req.body.key);if(name.length<2||name.length>90||institution.length<2||institution.length>90)return res.status(400).json({error:'Confira nome e instituição.'});if(key.length<6||key.length>120||!(/@recomeca\.demo$/i.test(key)||/^demo-[a-z0-9-]{4,}$/i.test(key)))return res.status(400).json({error:'Use somente uma chave fictícia: final @recomeca.demo ou início demo-. Não cadastre chaves reais.'});const q=await pool.query('INSERT INTO demo_recipients(id,user_id,recipient_name,institution,pix_key) VALUES($1,$2,$3,$4,$5) RETURNING id,recipient_name,institution,pix_key,created_at',[crypto.randomUUID(),req.user.id,name,institution,key]);res.status(201).json(q.rows[0])}catch(e){if(e.code==='23505')return res.status(409).json({error:'Essa chave demo já está cadastrada na sua conta.'});console.error(e);res.status(500).json({error:'Não foi possível salvar o destinatário.'})}});
app.delete('/api/recipients/:id',auth,async(req,res)=>{const q=await pool.query('DELETE FROM demo_recipients WHERE id=$1 AND user_id=$2 RETURNING id',[req.params.id,req.user.id]);if(!q.rowCount)return res.status(404).json({error:'Destinatário não encontrado.'});res.json({ok:true})});
app.post('/api/transfers',auth,async(req,res)=>{const amount=Number(req.body.amount),recipientId=clean(req.body.recipientId),pin=String(req.body.pin||'');if(pin!=='0000')return res.status(400).json({error:'Senha numérica demo incorreta. Use 0000.'});if(!Number.isFinite(amount)||amount<=0||amount>100000)return res.status(400).json({error:'Valor demo inválido.'});const client=await pool.connect();try{await client.query('BEGIN');const r=await client.query('SELECT id,recipient_name,institution,pix_key FROM demo_recipients WHERE id=$1 AND user_id=$2 FOR UPDATE',[recipientId,req.user.id]);if(!r.rowCount){await client.query('ROLLBACK');return res.status(404).json({error:'Destinatário não encontrado na sua conta.'})}const u=await client.query('SELECT balance FROM demo_users WHERE id=$1 FOR UPDATE',[req.user.id]);if(Number(u.rows[0].balance)<amount){await client.query('ROLLBACK');return res.status(400).json({error:'Saldo fictício insuficiente.'})}const p=r.rows[0],id=crypto.randomUUID(),code='RC-'+crypto.randomBytes(5).toString('hex').toUpperCase(),masked=p.pix_key.length>10?p.pix_key.slice(0,4)+'••••'+p.pix_key.slice(-4):p.pix_key;await client.query('UPDATE demo_users SET balance=balance-$1 WHERE id=$2',[amount,req.user.id]);const q=await client.query('INSERT INTO demo_transfers(id,user_id,recipient_name,institution,pix_key_masked,amount,receipt_code) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,recipient_name,institution,pix_key_masked,amount,receipt_code,created_at',[id,req.user.id,p.recipient_name,p.institution,masked,amount,code]);await client.query('COMMIT');res.status(201).json({...q.rows[0],mode:'SIMULAÇÃO — SEM VALOR FINANCEIRO'})}catch(e){await client.query('ROLLBACK');console.error(e);res.status(500).json({error:'Não foi possível concluir a simulação.'})}finally{client.release()}});
app.get('/api/transfers',auth,async(req,res)=>{const q=await pool.query('SELECT id,recipient_name,institution,pix_key_masked,amount,receipt_code,created_at FROM demo_transfers WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50',[req.user.id]);res.json(q.rows)});
app.get('/api/balance',auth,async(req,res)=>{const q=await pool.query('SELECT balance FROM demo_users WHERE id=$1',[req.user.id]);res.json({balance:q.rows[0]?.balance||0})});
init().then(()=>app.listen(PORT,'0.0.0.0',()=>console.log('Recomeça Demo API listening on '+PORT))).catch(e=>{console.error(e);process.exit(1)});
