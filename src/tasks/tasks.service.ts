import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectModel } from '@nestjs/mongoose';
import { Model, AnyBulkWriteOperation } from 'mongoose';
import fetch from 'node-fetch';
import { parser } from 'stream-json';
import { streamArray } from 'stream-json/streamers/StreamArray';
import { pipeline, Writable } from 'stream';
import { promisify } from 'util';
import { Listing, ListingDocument } from '../listing/listing.schema';
import { SOURCES } from '../listing/listing.adapter';

const streamPipeline = promisify(pipeline);

@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);
  constructor(
    @InjectModel(Listing.name) private listingModel: Model<ListingDocument>,
  ) {}

  @Cron('*/3 * * * *')
  async scheduledIngest() {
    for (const s of SOURCES) {
      await this.ingestFromSource(s.name, s.url, s.adapter);
    }
  }

  async ingestFromSource(
    sourceName: string,
    url: string,
    adapter: (raw: unknown) => Listing | null,
  ) {
    this.logger.log(`[${sourceName}] Ingesting from ${url}`);
    if (!url || url.length == 0) {
      this.logger.log(`[${sourceName}] no url`);
      return;
    }
    const res = await fetch(url);
    if (!res.ok)
      throw new Error(`[${sourceName}] fetch failed: ${res.statusText}`);

    const body = res.body as NodeJS.ReadableStream;

    const ops: AnyBulkWriteOperation<ListingDocument>[] = [];
    const BATCH = Number(process.env.INGEST_BATCH_SIZE ?? 500);
    let total = 0,
      upserts = 0,
      skipped = 0;

    type Chunk = { value: any };

    const writable = new Writable({
      objectMode: true,
      write: (chunk: Chunk, _enc, cb) => {
        (async () => {
          const canonical = adapter(chunk.value);
          total++;

          if (!canonical || !canonical.id || !canonical.source) {
            skipped++;
            return cb();
          }

          ops.push({
            updateOne: {
              filter: {
                source: canonical.source,
                id: canonical.id,
              },
              update: { $set: canonical },
              upsert: true,
            },
          });

          if (ops.length >= BATCH) {
            const r = await this.listingModel.bulkWrite(ops, {
              ordered: false,
            });
            upserts += (r.upsertedCount ?? 0) + (r.modifiedCount ?? 0);
            ops.length = 0;
          }
          cb();
        })().catch((e) => cb(e as Error));
      },
    });

    await streamPipeline(body, parser(), streamArray(), writable);

    if (ops.length) {
      const r = await this.listingModel.bulkWrite(ops, { ordered: false });
      upserts += (r.upsertedCount ?? 0) + (r.modifiedCount ?? 0);
    }

    this.logger.log(
      `[${sourceName}] done. total:${total} upserts+mods:${upserts} skipped:${skipped}`,
    );
  }
}
