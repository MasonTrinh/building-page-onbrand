import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

// curl copes better than fetch with a line that drops single requests. Returns null when the file cannot be had.
export async function download(url) {
  try {
    const {stdout} = await promisify(execFile)('curl', ['-sfL', '--retry', '3', '--retry-all-errors', '-m', '20', '-A', 'Mozilla/5.0', url], {encoding: 'buffer', maxBuffer: 3e7});
    return stdout.length ? stdout : null;
  } catch (error) {
    console.log(`not downloaded (curl ${error.code}): ${url.slice(0, 100)}`);
    return null;
  }
}
