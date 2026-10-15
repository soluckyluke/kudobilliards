const SECRET_KEY = process.env.AUTH_SECRET;
if (!SECRET_KEY) throw new Error('AUTH_SECRET environment variable is not set');
if (process.env.NODE_ENV === 'production' && SECRET_KEY.length < 32) {
   throw new Error('AUTH_SECRET must be at least 32 characters in production');
}

export async function createToken(payload: any) {
   const header = { alg: 'HS256', typ: 'JWT' };
   const encodedHeader = btoa(JSON.stringify(header)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
   const encodedPayload = btoa(JSON.stringify({...payload, exp: Date.now() + 86400 * 1000 * 7})).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
   
   const encoder = new TextEncoder();
   const key = await crypto.subtle.importKey(
        'raw', 
        encoder.encode(SECRET_KEY), 
        { name: 'HMAC', hash: 'SHA-256' }, 
        false, 
        ['sign']
   );

   const signature = await crypto.subtle.sign(
       'HMAC',
       key,
       encoder.encode(`${encodedHeader}.${encodedPayload}`)
   );

   const encodedSignature = btoa(String.fromCharCode(...new Uint8Array(signature))).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
   return `${encodedHeader}.${encodedPayload}.${encodedSignature}`;
}

export async function verifyToken(token: string) {
   if (!token) return null;
   try {
       const [header, payload, signature] = token.split('.');
       if (!header || !payload || !signature) return null;

       const encoder = new TextEncoder();
       const key = await crypto.subtle.importKey(
            'raw', 
            encoder.encode(SECRET_KEY), 
            { name: 'HMAC', hash: 'SHA-256' }, 
            false, 
            ['verify']
       );

       // Restore b64 signature to Uint8Array
       const sigPadding = signature.length % 4 === 0 ? '' : '='.repeat(4 - (signature.length % 4));
       const sigStr = atob((signature + sigPadding).replace(/-/g, '+').replace(/_/g, '/'));
       const sigBytes = new Uint8Array(sigStr.length);
       for (let i = 0; i < sigStr.length; i++) sigBytes[i] = sigStr.charCodeAt(i);

       const isValid = await crypto.subtle.verify(
           'HMAC',
           key,
           sigBytes,
           encoder.encode(`${header}.${payload}`)
       );

       if (!isValid) return null;
       
       const payPadding = payload.length % 4 === 0 ? '' : '='.repeat(4 - (payload.length % 4));
       const decodedPayload = JSON.parse(atob((payload + payPadding).replace(/-/g, '+').replace(/_/g, '/')));
       if (decodedPayload.exp && decodedPayload.exp < Date.now()) return null;
       
       return decodedPayload;
   } catch {
       return null;
   }
}
