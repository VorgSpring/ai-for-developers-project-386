import { client } from '@app/shared/sdk';

// The client builds a `Request`, which accepts only absolute URLs outside a browser.
client.setConfig({
  baseUrl: new URL(client.getConfig().baseUrl ?? '/', window.location.origin).href,
});
