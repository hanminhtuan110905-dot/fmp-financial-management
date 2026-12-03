import pg from "pg";
import {readFile,readdir} from "node:fs/promises";
import {spawnSync} from "node:child_process";

// Provision only a new, explicitly named local benchmark database.
const root = new pg.Client({database:"postgres"});
await root.connect();
try {
  const {rowCount}=await root.query("SELECT 1 FROM pg_database WHERE datname='fmp_test'");
  if(rowCount) throw Error("fmp_test already exists. Existing databases are never reset.");
  await root.query("CREATE DATABASE fmp_test");
} finally {await root.end();}
const client = new pg.Client({database:"fmp_test"});
await client.connect();
try {
  for(const folder of ["db/migrations","db/seeds"]){
    for(const file of (await readdir(folder)).filter(f=>f.endsWith(".sql")).sort()){
      await client.query(await readFile(folder+"/"+file,"utf8"));
    }
  }
} finally {await client.end();}
for(const file of ["seed-demo-users","seed-opening"]){
  const child=spawnSync(process.execPath,["scripts/"+file+".mjs","--test-db"],{stdio:"inherit",env:{...process.env,PGDATABASE:"fmp_test"}});
  if(child.status!==0) throw Error("Failed: "+file);
}
