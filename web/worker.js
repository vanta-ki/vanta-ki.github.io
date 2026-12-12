// VANTA Web: the AI runs in this worker, so the page stays smooth while it thinks.
// The library is pinned to one version (same as in index.html and sw.js).
import { WebWorkerMLCEngineHandler } from 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm';

const handler = new WebWorkerMLCEngineHandler();
self.onmessage = (message) => handler.onmessage(message);
