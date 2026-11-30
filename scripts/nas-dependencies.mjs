// Optional local development bridge for SMB shares without directory symlinks.
// Source, Git history and outputs stay in the project. Only npm packages live
// in this machine's cache; this module has no effect unless explicitly loaded.
import {registerHooks,createRequire} from 'node:module';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=process.env.ARS_DEPENDENCY_ROOT||join(homedir(),'.cache','ars-site-intelligence','dependencies');
const cachedParent=pathToFileURL(join(root,'entry.mjs')).href;
const cachedRequire=createRequire(pathToFileURL(join(root,'package.json')));
registerHooks({resolve(specifier,context,nextResolve){
  try{return nextResolve(specifier,context);}
  catch(error){
    if(error.code!=='ERR_MODULE_NOT_FOUND'&&error.code!=='MODULE_NOT_FOUND')throw error;
    if(specifier.startsWith('.')||specifier.startsWith('/')||specifier.includes(':'))throw error;
    try{
      if([...context.conditions].includes('require'))return {url:pathToFileURL(cachedRequire.resolve(specifier)).href,shortCircuit:true};
      return nextResolve(specifier,{...context,parentURL:cachedParent});
    }catch{throw error;}
  }
}});
