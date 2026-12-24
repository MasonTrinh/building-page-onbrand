// Sends the capture traffic through one network interface, without touching the machine's network settings.
// Turn it on with NETWORK_INTERFACE=en1. Bound to 127.0.0.1, so no other device can use it.
import {createServer} from 'node:http';
import {connect} from 'node:net';
import {networkInterfaces} from 'node:os';

export function interfaceAddress(name) {
  const address = (networkInterfaces()[name] || []).find(item => item.family === 'IPv4');
  if (!address) throw new Error(`Network interface ${name} has no IPv4 address`);
  return address.address;
}

export async function startInterfaceProxy(localAddress) {
  const traffic = {bytesReceived: 0};
  const server = createServer((request, response) => response.writeHead(501).end()); // https only
  server.on('connect', (request, client, head) => {
    const [host, port] = request.url.split(':');
    const remote = connect({host, port: Number(port), family: 4, localAddress}, () => {
      client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      remote.write(head);
      remote.pipe(client);
      client.pipe(remote);
    });
    remote.on('data', chunk => { traffic.bytesReceived += chunk.length; });
    remote.on('error', () => client.destroy());
    client.on('error', () => remote.destroy());
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return {url: `http://127.0.0.1:${server.address().port}`, traffic};
}
