export async function register(){
  if(process.env.NEXT_RUNTIME==="nodejs" && process.env.NEXT_PHASE!=="phase-production-build"){
    for(const key of ["PGHOST","PGUSER","PGDATABASE","PGPASSWORD"])if(!process.env[key]) throw Error("Missing database configuration: "+key);
    const port=Number(process.env.PGPORT||5432);
    if(!Number.isInteger(port)||port<1||port>65535)throw Error("Invalid PGPORT");
  }
}
