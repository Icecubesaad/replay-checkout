// Assemble the public Amplify site from the same documents used by the tests.
const fs = require('node:fs');
const path = require('node:path');
const {Script}=require('node:vm');
const root=path.resolve(__dirname,'..');
const files=['index.html','tests/fixtures/storefront.html'];
for (const name of files) {
  const body=fs.readFileSync(path.join(root,name),'utf8');
  if (!body.includes('</html>'))throw Error('Incomplete document '+name);
  for (const match of body.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)){
    new Script(match[1],{filename:name});
  }
  const dest=path.join(root,'public',name);
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.writeFileSync(dest,body);
  console.log(name, Buffer.byteLength(body),'bytes');
}
const extras=fs.readdirSync(path.join(root,'public'),{recursive:true,withFileTypes:true})
.filter(e=>e.isFile()||e.isSymbolicLink())
.map(e=>path.relative(path.join(root,'public'),path.join(e.parentPath||e.path,e.name)).split(path.sep).join('/'))
.filter(file=>!files.includes(file));
if(extras.length)throw Error('Review additional public files before deploying: '+extras.join(', '));
