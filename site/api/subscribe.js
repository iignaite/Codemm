import { subscribe } from '../lib/subscribe.js';

export default {
  fetch: (request) => subscribe(request, process.env),
};
