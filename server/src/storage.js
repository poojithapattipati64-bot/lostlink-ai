import fs from 'node:fs/promises';
import path from 'node:path';

/** Local-disk image storage (dev/demo). Files are served via /api/uploads/:name. */
export class LocalStorage {
  constructor(dir) { this.dir = dir; }
  async save(name, buf) {
    await fs.mkdir(this.dir, { recursive: true });
    await fs.writeFile(path.join(this.dir, name), buf);
    return { url: `/api/uploads/${name}`, path: name };
  }
  async read(name) { return fs.readFile(path.join(this.dir, path.basename(name))); }
}

/** Firebase Storage image storage. Objects stay private; served through the API via signed-in proxying. */
export class FirebaseStorage {
  constructor(bucket) { this.bucket = bucket; }
  async save(name, buf, mime) {
    await this.bucket.file(`items/${name}`).save(buf, { contentType: mime, resumable: false });
    return { url: `/api/uploads/${name}`, path: name };
  }
  async read(name) {
    const [buf] = await this.bucket.file(`items/${path.basename(name)}`).download();
    return buf;
  }
}
