
import {mkdir,writeFile} from 'node:fs/promises';
import {pool} from './src/db.js';
const out=new URL('../docs/database/',import.meta.url);
try{
 const [[server]]=await pool.query('SELECT DATABASE() AS name,VERSION() AS version');
 const [tables]=await pool.execute('SELECT TABLE_NAME AS name,TABLE_TYPE AS type,ENGINE AS engine,TABLE_COLLATION AS collation FROM information_schema.TABLES WHERE TABLE_SCHEMA=? ORDER BY TABLE_NAME',[server.name]);
 const schema={server,tables:[]};
 for(const table of tables){
  const [columns]=await pool.execute('SELECT COLUMN_NAME AS name,COLUMN_TYPE AS type,IS_NULLABLE AS nullable,COLUMN_DEFAULT AS defaultValue,EXTRA AS extra FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? ORDER BY ORDINAL_POSITION',[server.name,table.name]);
  const [keys]=await pool.execute('SELECT CONSTRAINT_NAME AS constraintName,COLUMN_NAME AS columnName,ORDINAL_POSITION AS position,REFERENCED_TABLE_NAME AS parentTable,REFERENCED_COLUMN_NAME AS parentColumn FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND TABLE_NAME=? ORDER BY CONSTRAINT_NAME,ORDINAL_POSITION',[server.name,table.name]);
  const [foreignKeys]=await pool.execute('SELECT CONSTRAINT_NAME AS name,UPDATE_RULE AS onUpdate,DELETE_RULE AS onDelete FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=? AND TABLE_NAME=?',[server.name,table.name]);
  const [checks]=await pool.execute('SELECT c.CONSTRAINT_NAME AS name,c.CHECK_CLAUSE AS clause,t.ENFORCED AS enforced FROM information_schema.CHECK_CONSTRAINTS c JOIN information_schema.TABLE_CONSTRAINTS t ON t.CONSTRAINT_SCHEMA=c.CONSTRAINT_SCHEMA AND t.CONSTRAINT_NAME=c.CONSTRAINT_NAME WHERE t.TABLE_SCHEMA=? AND t.TABLE_NAME=?',[server.name,table.name]);
  const [indexes]=await pool.execute('SELECT INDEX_NAME AS name,NON_UNIQUE AS nonUnique,SEQ_IN_INDEX AS position,COLUMN_NAME AS columnName,INDEX_TYPE AS type FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? ORDER BY INDEX_NAME,SEQ_IN_INDEX',[server.name,table.name]);
  const [ddl]=await pool.query('SHOW CREATE '+(table.type==='VIEW'?'VIEW ':'TABLE ')+pool.escapeId(table.name));

  let sql=Object.values(ddl[0])[1].replace(/DEFINER=`[^`]+`@`[^`]+`\s*/g,'');
  schema.tables.push({...table,columns,keys,foreignKeys,checks,indexes,sql});
 }
 await mkdir(out,{recursive:true});await writeFile(new URL('schema-metadata.json',out),JSON.stringify(schema,null,2));
 console.log(JSON.stringify({server,tables:tables.map(t=>t.name),columns:schema.tables.reduce((n,t)=>n+t.columns.length,0)}));
}finally{await pool.end()}
