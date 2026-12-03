import { randomBytes, scrypt as scryptCallback } from 'node:crypto';
import { promisify } from 'node:util';
import pg from 'pg';

const scrypt = promisify(scryptCallback);
const makerPassword = process.env.FMP_DEMO_MAKER_PASSWORD;
const checkerPassword = process.env.FMP_DEMO_CHECKER_PASSWORD;
if (process.env.PGDATABASE !== (process.argv.includes('--test-db') ? 'fmp_test' : 'fmp_demo')) throw new Error('Demo user seed runs only on fmp_demo.');
if (!makerPassword || !checkerPassword || makerPassword.length < 12 || checkerPassword.length < 12 || makerPassword === checkerPassword || makerPassword.startsWith('choose_') || checkerPassword.startsWith('choose_')) {
  throw new Error('Set distinct FMP_DEMO_MAKER_PASSWORD and FMP_DEMO_CHECKER_PASSWORD (at least 12 characters) in .env.local.');
}

const client = new pg.Client({
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT || 5432),
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  database: process.env.PGDATABASE,
});

async function hashPassword(password) {
  const salt = randomBytes(16);
  const digest = await scrypt(password, salt, 64);
  return `scrypt:${salt.toString('hex')}:${digest.toString('hex')}`;
}

await client.connect();
try {
  await client.query('BEGIN');
  for (const [code, username, name] of [
    ['HN','maker_hn','Người lập Hà Nội'],
    ['HCM','maker_hcm','Người lập TP.HCM'],
  ]) {
    const branch = await client.query("SELECT id FROM branches WHERE code=$1", [code]);
    if (!branch.rowCount) throw Error("Missing branch: " + code);
    await client.query(
      "INSERT INTO app_users(username,display_name,password_hash,role,branch_id) VALUES($1,$2,$3,'maker',$4) ON CONFLICT(username) DO NOTHING",
      [username,name,await hashPassword(makerPassword),branch.rows[0].id],
    );
  }
  await client.query(
    `INSERT INTO app_users (username, display_name, password_hash, role, branch_id)
     VALUES ($1, $2, $3, 'checker', NULL) ON CONFLICT (username) DO NOTHING`,
    ['checker_all', 'Người duyệt toàn công ty', await hashPassword(checkerPassword)],
  );
  const adminPassword=process.env.FMP_DEMO_ADMIN_PASSWORD;
  if(adminPassword){
    if(adminPassword.length<12 || [makerPassword,checkerPassword].includes(adminPassword)) throw Error('Use a separate admin password of at least 12 characters.');
    await client.query("INSERT INTO app_users(username,display_name,password_hash,role,manages_users) VALUES ('admin_fmp','Quản trị FMP',$1,'viewer',true) ON CONFLICT(username) DO NOTHING",[await hashPassword(adminPassword)]);
  }
  await client.query('COMMIT');
  console.log('Demo users ready: maker_hn, maker_hcm, checker_all. Existing users and sessions unchanged.');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  await client.end();
}
