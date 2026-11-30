import {handleApi, SECURITY,assetSecurity} from './lib/app.mjs';

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) {
      if (!env.DB) return new Response(JSON.stringify({error:'Persistent database binding DB is missing.'}), {status:503,headers:{...SECURITY,'Content-Type':'application/json'}});
      return handleApi(req, env);
    }
    if (!['GET','HEAD'].includes(req.method)) return new Response('Method not allowed', {status:405,headers:SECURITY});
    // Use extensionless asset paths to avoid canonical redirects. The public
    // camera uses the same OCR module; dashboard APIs still require a session.
    if (['/','/camera','/camera/'].includes(url.pathname)) url.pathname = '/camera-test';
    else if (['/dashboard','/dashboard/'].includes(url.pathname)) url.pathname = '/';
    const asset = await env.ASSETS.fetch(new Request(url, req));
    const response = new Response(asset.body, asset);
    for (const [key,value] of Object.entries(assetSecurity(url.pathname))) response.headers.set(key,value);
    return response;
  }
};
