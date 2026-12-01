export async function request(path, token, method='GET', body, options={}) {
  const response = await fetch('/api'+path, {signal:options.signal,method, headers:{'Content-Type':'application/json', ...(token?{Authorization:`Bearer ${token}`}:{})}, ...(body?{body:JSON.stringify(body)}:{})});
  if(response.status===204) return {};
  const text=await response.text();
  let result;
  try {result=JSON.parse(text)} catch {
    throw new Error('Cannot reach the API. Start the backend and restart the frontend dev server, then try again.');
  }
  if(!response.ok) throw new Error(result.error || 'Request failed. Please try again.');
  return result;
}
