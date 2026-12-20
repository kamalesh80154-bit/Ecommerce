import { createApp } from "../backend/backend/src/app.js";

let cachedApp = null;

export default function handler(req, res) {
  if (!cachedApp) {
    cachedApp = createApp();
  }
  return cachedApp(req, res);
}
