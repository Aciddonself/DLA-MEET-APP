import { createHash, createHmac } from "node:crypto";

type S3Config = { endpoint: URL; publicEndpoint: URL; region: string; bucket: string; accessKey: string; secretKey: string; sessionToken?: string };

export function hasS3Settings() {
  return Boolean(process.env.S3_BUCKET || process.env.S3_ENDPOINT || process.env.S3_ACCESS_KEY_ID || process.env.S3_SECRET_ACCESS_KEY);
}

function config(): S3Config {
  const { S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY } = process.env;
  if (!S3_ENDPOINT || !S3_BUCKET || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY) throw new Error("S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY are required");
  const endpoint = new URL(S3_ENDPOINT);
  const publicEndpoint = new URL(process.env.S3_PUBLIC_ENDPOINT || S3_ENDPOINT);
  const region = process.env.S3_REGION || "us-east-1";
  return { endpoint, publicEndpoint, region, bucket: S3_BUCKET, accessKey: S3_ACCESS_KEY_ID, secretKey: S3_SECRET_ACCESS_KEY, sessionToken: process.env.S3_SESSION_TOKEN };
}

function encode(value: string) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

function objectPath(endpoint: URL, bucket: string, key: string) {
  const prefix = endpoint.pathname.replace(/\/+$/, "");
  return `${prefix}/${encode(bucket)}/${key.split("/").map(encode).join("/")}`;
}

function queryString(params: Record<string, string>) {
  return Object.entries(params).map(([key, value]) => [encode(key), encode(value)] as const)
    .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    .map(([key, value]) => `${key}=${value}`).join("&");
}

function hmac(key: string | Buffer, value: string) {
  return createHmac("sha256", key).update(value).digest();
}
function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
function signingKey(secret: string, date: string, region: string) {
  const dateKey = hmac(`AWS4${secret}`, date);
  return hmac(hmac(hmac(dateKey, region), "s3"), "aws4_request");
}

export function presignS3Object(method: "GET" | "PUT", key: string, options: { contentType?: string; fileName?: string; expiresSeconds?: number } = {}) {
  const settings = config();
  const endpoint = settings.publicEndpoint;
  const path = objectPath(endpoint, settings.bucket, key);
  const host = endpoint.host;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const date = amzDate.slice(0, 8);
  const scope = `${date}/${settings.region}/s3/aws4_request`;
  const signedHeaders = options.contentType ? "content-type;host" : "host";
  const params: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${settings.accessKey}/${scope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(options.expiresSeconds || 300),
    "X-Amz-SignedHeaders": signedHeaders,
  };
  if (settings.sessionToken) params["X-Amz-Security-Token"] = settings.sessionToken;
  if (options.fileName) params["response-content-disposition"] = `inline; filename*=UTF-8''${encode(options.fileName)}`;
  const canonicalQuery = queryString(params);
  const canonicalHeaders = options.contentType ? `content-type:${options.contentType.trim()}\nhost:${host}\n` : `host:${host}\n`;
  const canonicalRequest = [method, path, canonicalQuery, canonicalHeaders, signedHeaders, "UNSIGNED-PAYLOAD"].join("\n");
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256(canonicalRequest)].join("\n");
  const signature = createHmac("sha256", signingKey(settings.secretKey, date, settings.region)).update(stringToSign).digest("hex");
  const headers = options.contentType ? { "Content-Type": options.contentType } : undefined;
  return { url: `${endpoint.origin}${path}?${canonicalQuery}&X-Amz-Signature=${signature}`, headers, expiresIn: options.expiresSeconds || 300 };
}

async function signedRequest(method: "HEAD" | "DELETE", key: string) {
  const settings = config();
  const endpoint = settings.endpoint;
  const path = objectPath(endpoint, settings.bucket, key);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const date = amzDate.slice(0, 8);
  const payloadHash = sha256("");
  const headers: Record<string, string> = { "x-amz-content-sha256": payloadHash, "x-amz-date": amzDate };
  if (settings.sessionToken) headers["x-amz-security-token"] = settings.sessionToken;
  const names = Object.keys(headers).sort();
  const canonicalHeaders = `host:${endpoint.host}\n${names.map((name) => `${name}:${headers[name].trim()}\n`).join("")}`;
  const signedHeaders = ["host", ...names].join(";");
  const canonicalRequest = [method, path, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const scope = `${date}/${settings.region}/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256(canonicalRequest)].join("\n");
  const signature = createHmac("sha256", signingKey(settings.secretKey, date, settings.region)).update(stringToSign).digest("hex");
  headers.Authorization = `AWS4-HMAC-SHA256 Credential=${settings.accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  return fetch(`${endpoint.origin}${path}`, { method, headers, cache: "no-store" });
}

export async function headS3Object(key: string) {
  const response = await signedRequest("HEAD", key);
  if (!response.ok) throw new Error(response.status === 404 ? "Uploaded object was not found" : `S3 object check failed (${response.status})`);
  return { size: Number(response.headers.get("content-length") || 0), contentType: response.headers.get("content-type") || "" };
}

export async function deleteS3Object(key: string) {
  const response = await signedRequest("DELETE", key);
  if (!response.ok && response.status !== 404) throw new Error(`S3 object delete failed (${response.status})`);
}
